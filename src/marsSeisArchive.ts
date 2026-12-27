import { readTransfer } from './insight/channel'
import { assetUrl } from './assetUrl'
import { cachedResource } from './cachedResource'
import { readDownload } from './downloadResponse'
import { eventStart, eventEnd, readMarsMiniSeed, seisAxes } from './marsSeis'

const base = 'https://service.earthscope.org/'
const selection =
  'net=XB&sta=ELYSE&loc=02&cha=BHU,BHV,BHW&starttime=2019-05-23T02:21:00&endtime=2019-05-23T02:29:00'
export const seisFiles = [
  {
    name: 's0173a.mseed',
    label: '三轴波形',
    format: 'miniSEED 2',
    url: base + 'fdsnws/dataselect/1/query?' + selection,
  },
  {
    name: 'elyse.station.xml',
    label: '仪器方向与响应',
    format: 'StationXML',
    url:
      base +
      'fdsnws/station/1/query?' +
      selection +
      '&level=response&format=xml',
  },
  {
    name: 's0173a.quakeml.xml',
    label: '事件与拾取',
    format: 'QuakeML',
    url:
      base +
      'irisws/mars-event/1/query?eventid=mqs2019jzqa&includearrivals=true',
  },
]
export const seisAsset = (file: string) => assetUrl('/data/mars-seis/' + file)

const children = (parent: Element, name: string) =>
  Array.from(parent.children).filter((el) => el.localName === name)
function child(parent: Element, name: string) {
  const first = children(parent, name)[0]
  if (!first) throw new Error('原档缺少 ' + name)
  return first
}
function field(parent: Element, name: string) {
  const value = child(parent, name).textContent?.trim()
  if (!value) throw new Error('原档字段为空 ' + name)
  return value
}
function xml(text: string) {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('归档 XML 无法读取')
  return doc.documentElement
}

export const marsArchive = cachedResource(async () => {
  const [waveform, stationXml, eventXml] = await Promise.all(
    seisFiles.map(async (file) => {
      const url = seisAsset(file.name)
      return readDownload(await fetch(url), url)
    }),
  )
  const traces = readMarsMiniSeed(await waveform.arrayBuffer())
  const inventory = xml(await stationXml.text())
  const network = child(inventory, 'Network')
  const station = child(network, 'Station')
  if (
    network.getAttribute('code') !== 'XB' ||
    station.getAttribute('code') !== 'ELYSE'
  )
    throw new Error('台站元数据不符')
  const channels = seisAxes.map((axis) => {
    const first = traces[axis].times[0],
      last = traces[axis].times.at(-1)!
    const channel = children(station, 'Channel').find(
      (c) =>
        c.getAttribute('code') === axis &&
        c.getAttribute('locationCode') === '02' &&
        Date.parse(c.getAttribute('startDate') + 'Z') <= first &&
        Date.parse(c.getAttribute('endDate') + 'Z') >= last,
    )
    if (!channel) throw new Error('波形不在仪器响应的有效期内')
    const response = child(channel, 'Response'),
      gain = child(response, 'InstrumentSensitivity')
    if (+field(channel, 'SampleRate') !== traces[axis].rate)
      throw new Error('采样率与台站文件不符')
    const azimuth = +field(channel, 'Azimuth'),
      dip = +field(channel, 'Dip')
    const sensitivity = +field(gain, 'Value'),
      frequency = +field(gain, 'Frequency')
    if (
      ![azimuth, dip, sensitivity, frequency].every(Number.isFinite) ||
      azimuth < 0 ||
      azimuth >= 360 ||
      Math.abs(dip) > 90 ||
      sensitivity <= 0 ||
      frequency <= 0
    )
      throw new Error('仪器方向或灵敏度字段不符')
    return {
      axis,
      azimuth,
      dip,
      sensitivity,
      frequency,
      ...readTransfer(response),
      unit: field(child(gain, 'InputUnits'), 'Name'),
      output: field(child(gain, 'OutputUnits'), 'Name'),
      stages: children(response, 'Stage').length,
      start: channel.getAttribute('startDate')!.slice(0, 10),
      end: channel.getAttribute('endDate')!.slice(0, 10),
    }
  })
  const catalog = xml(await eventXml.text())
  const event = child(child(catalog, 'eventParameters'), 'event')
  if (event.getAttribute('publicID') !== 'smi:insight.mqs/mqs2019jzqa')
    throw new Error('事件编号与 S0173a 不符')
  const origin = children(event, 'origin').find(
    (el) => el.getAttribute('publicID') === field(event, 'preferredOriginID'),
  )
  if (!origin) throw new Error('事件目录缺少首选震源解')
  const picks = (['P', 'S'] as const).map((phase) => {
    const arrival = children(origin, 'arrival').find(
      (a) => field(a, 'phase') === phase,
    )
    const pick =
      arrival &&
      children(event, 'pick').find(
        (p) => p.getAttribute('publicID') === field(arrival, 'pickID'),
      )
    if (!pick) throw new Error('首选震源未关联 ' + phase + ' 拾取')
    const time = child(pick, 'time'),
      value = field(time, 'value')
    const waveform = child(pick, 'waveformID'),
      ms = Date.parse(value)
    const minus = +field(time, 'lowerUncertainty'),
      plus = +field(time, 'upperUncertainty')
    const channel = waveform.getAttribute('channelCode'),
      mode = field(pick, 'evaluationMode')
    if (
      waveform.getAttribute('networkCode') !== 'XB' ||
      waveform.getAttribute('stationCode') !== 'ELYSE' ||
      waveform.getAttribute('locationCode') !== '02' ||
      channel !== 'BHZ' ||
      mode !== 'manual' ||
      ![ms, minus, plus].every(Number.isFinite) ||
      minus < 0 ||
      plus < 0 ||
      ms < eventStart + 30000 ||
      ms > eventEnd - 30000
    )
      throw new Error('拾取通道、时间或不确定度不符')
    return { phase, utc: value, ms, minus, plus, channel, mode }
  })
  if (picks[0].ms >= picks[1].ms)
    throw new Error('S0173a 的 P 与 S 波拾取顺序不符')
  return {
    traces,
    channels,
    picks,
    origin: field(child(origin, 'time'), 'value'),
    eventId: field(child(event, 'description'), 'text'),
  }
})
export type SeisArchive = Awaited<ReturnType<typeof marsArchive.load>>
