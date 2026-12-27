import manifest from '../research/ctim-telemetry-v21.json'

export { manifest }
export const apids = [1, 32, 34] as const
export type Apid = (typeof apids)[number]
export type Packet = {
  index: number
  start: number
  size: number
  apid: number
  sequence: number
}
export type Daily = {
  date: string
  one: number
  earth: number
  oneUncertainty: number
  earthUncertainty: number
  provisional: number
}
export type Field = [number, number, boolean]

export function getLayout(apid: Apid) {
  const layout = manifest.layouts[apid]
  return {
    definedBits: layout.definedBits,
    fields: layout.fields as unknown as Record<string, Field>,
  }
}
export function splitPackets(bytes: Uint8Array) {
  const packets: Packet[] = []
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let start = 0
  while (start < bytes.length) {
    if (bytes.length - start < 6) throw new Error('主头不完整')
    const id = data.getUint16(start),
      size = data.getUint16(start + 4) + 7
    if (id >>> 12 !== 0 || start + size > bytes.length)
      throw new Error('遥测包边界与文件不符')
    packets.push({
      index: packets.length,
      start,
      size,
      apid: id & 2047,
      sequence: data.getUint16(start + 2) & 16383,
    })
    start += size
  }
  return packets
}
export function readField(
  bytes: Uint8Array,
  packet: { start: number; size?: number },
  [offset, width, signed]: Field,
) {
  // Reading a missing Uint8Array element and shifting silently yields zero.
  // Enforce both the backing-view limit and this packet's own boundary.
  const { start, size = bytes.length - start } = packet
  if (
    ![start, size, offset, width].every(Number.isSafeInteger) ||
    start < 0 || size < 1 || start + size > bytes.length ||
    offset < 0 || width < 1 || width > 53 || offset + width > size * 8
  )
    throw new RangeError('遥测字段越过包边界或超出整数精度')
  let value = 0
  for (let j = offset; j < offset + width; j++)
    value = value * 2 + ((bytes[start + Math.floor(j / 8)] >> (7 - (j % 8))) & 1)
  return signed && value >= 2 ** (width - 1) ? value - 2 ** width : value
}
export function parseDaily(text: string): Daily[] {
  return text
    .split(/\r?\n/)
    .filter((row) => /^\s*\d/.test(row))
    .map((row) => {
      const cols = row.trim().split(/\s+/),
        s = cols[0].slice(0, 8)
      if (
        cols.length !== 15 ||
        !/^\d{8}\.500$/.test(cols[0]) ||
        cols.some((v) => !Number.isFinite(Number(v)))
      )
        throw new Error('日产品列数或编码不符')
      const date = s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6)
      const noon = Date.parse(date + 'T12:00:00Z')
      if (!Number.isFinite(noon) || new Date(noon).toISOString().slice(0, 10) !== date ||
          noon / 86400000 + 2440587.5 !== +cols[1] ||
          ![0, 1].includes(+cols[14]) || [4, 8, 9, 13].some(i => +cols[i] < 0) ||
          (+cols[4] === 0) !== (+cols[9] === 0))
        throw new Error('日产品日期、辐照度或标志不符')
      return {
        date,
        one: +cols[4],
        oneUncertainty: +cols[8],
        earth: +cols[9],
        earthUncertainty: +cols[13],
        provisional: +cols[14],
      }
    })
}

/** These constraints apply to the two CTIM snapshots, not to generic CCSDS packets. */
export function readTelemetry(bytes: Uint8Array, daily: string) {
  const packets = splitPackets(bytes), days = parseDaily(daily)
  if (packets.length !== 1499 || packets[0].apid !== 1 ||
      apids.some(id => !packets.some(p => p.apid === id)))
    throw new Error('CTIM 数据流不完整')
  for (const { apid, start, size } of packets) {
    if (!apids.some(id => id === apid)) continue
    const layout = getLayout(apid as Apid)
    if (!(bytes[start] & 8) || bytes[start + 2] >>> 6 !== 3 || size * 8 < layout.definedBits)
      throw new Error('CTIM 包头或包长与 XTCE 容器不符')
  }
  const start = Date.parse('2022-07-07')
  if (days.length !== 515 || !days.some(d => d.one > 0 && d.earth > 0) ||
      days.some((d, i) => Date.parse(d.date) !== start + i * 86400000))
    throw new Error('CTIM 日产品覆盖不完整')
  return { bytes, packets, days }
}

export function selection(hash: string, packets: Packet[], days: Daily[]) {
  const p = new URLSearchParams(hash.split('?')[1])
  const request = p.get('packet'),
    index = request !== null && /^\d+$/.test(request) ? Number(request) : 0
  const packet =
    packets[index] && apids.some((a) => a === packets[index].apid)
      ? packets[index]
      : packets[0]
  const apid = packet.apid as Apid,
    fields = getLayout(apid).fields,
    requested = p.get('signal') ?? ''
  const field = Object.hasOwn(fields, requested)
    ? requested
    : { 1: 'ana_zynq_temp', 32: 'img_state', 34: 'img_frame_id_bin2d' }[apid]
  return {
    packet,
    apid,
    field,
    day:
      days.find((d) => d.date === p.get('day')) ?? days.find((d) => d.one > 0)!,
    sheet: p.get('sheet') === 'product' ? 'product' : 'packet',
  }
}
