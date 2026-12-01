import { useEffect, useMemo, useState } from 'react'
import { assetUrl } from './assetUrl'
import AssetDownload from './AssetDownload'
import {
  apids,
  getLayout,
  manifest,
  parseDaily,
  readField,
  selection,
  splitPackets,
} from './ctimPackets'
import type { Daily, Packet } from './ctimPackets'
import './ctim-telemetry.css'

const path = (file: string) => assetUrl('/data/ctim-telemetry/' + file)
const formats: Record<string, string> = {
  PKT_APID: '应用过程标识',
  SEQ_CTR: '包序列计数',
  PKT_LEN: '数据段长度编码',
  SHCOARSE: '粗时钟计数',
  SHFINE: '细时钟计数',
  ana_zynq_temp: 'Zynq 温度通道',
  ana_proc_temp: '处理器温度通道',
  sw_major_version: '软件主版本',
  sw_minor_version: '软件次版本',
  sw_ccd_frame_id: '帧标识',
  img_state: '图像状态字',
  img_currprocType: '处理类型码',
  img_biasStatus_0: '偏置状态 0',
  img_biasStatus_15: '偏置状态 15',
  packet_checksum: '包内校验字',
  img_frame_id_bin2d: '图像帧号',
  img_expose_actual_bin2d: '实际曝光计数',
  img_ccd_temp_bin2d: '探测器温度通道',
  img_rad_temp_bin2d: '辐射器温度通道',
}
const packetNames: Record<number, string> = {
  1: '平台监测',
  32: '图像处理状态',
  34: '帧元数据',
}
const hex = (value: number) => value.toString(16).padStart(2, '0').toUpperCase()
type Archive = { bytes: Uint8Array; packets: Packet[]; days: Daily[] }

function DailyReadout({
  days,
  day,
  onSelect,
}: {
  days: Daily[]
  day: Daily
  onSelect: (day: string) => void
}) {
  const valid = day.one > 0 && day.earth > 0
  const index = days.indexOf(day)
  return (
    <section className="ctim-day">
      <div className="ctim-day-head">
        <div>
          <h4>太阳辐照度日产品</h4>
          <p>2022 年 7 月 7 日至 2023 年 12 月 3 日 · 515 行</p>
        </div>
        <label>
          观测日
          <select value={day.date} onChange={(e) => onSelect(e.target.value)}>
            {days.map((d) => (
              <option key={d.date}>{d.date}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="ctim-day-chart">
        <svg
          viewBox="0 0 515 36"
          preserveAspectRatio="none"
          role="img"
          aria-label="515 个连续日历日中，绿色表示两列辐照度均为正，灰色表示两列均为零"
        >
          <rect width="515" height="36" fill="#c5caca" />
          {days.map((d, i) =>
            d.one > 0 && d.earth > 0 ? (
              <rect
                key={d.date}
                x={i}
                y="0"
                width="1"
                height="36"
                fill="#2a6c67"
              />
            ) : null,
          )}
          <rect x={index} width="1.6" height="36" fill="#db7c20" />
        </svg>
        <small>
          225 天有正辐照度读数　·　290 天两列均为零　·　橙线为所选日
        </small>
      </div>
      <div className="ctim-presets">
        {[
          ['2022-08-05', '首个有效日'],
          ['2022-08-06', '次日记录'],
          ['2023-07-04', '地日距对照'],
        ].map(([v, n]) => (
          <button
            key={v}
            aria-pressed={day.date === v}
            onClick={() => onSelect(v)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="ctim-day-values">
        {[
          [day.one, day.oneUncertainty, '标准距离 1 AU'],
          [day.earth, day.earthUncertainty, '当天真实地日距'],
        ].map(([value, uncertainty, title]) => (
          <div key={title}>
            <span>{title}</span>
            <b>
              {valid ? Number(value).toFixed(4) : '无正值'}{' '}
              <small>{valid ? 'W/m²' : ''}</small>
            </b>
            <small>
              {valid
                ? '总测量不确定度 ±' +
                  Number(uncertainty).toFixed(4) +
                  ' W/m²（1σ）'
                : '原文件保留 0.0000 W/m²'}
            </small>
          </div>
        ))}
      </div>
      <p>
        {valid
          ? '两列来自同一份日平均产品。第 5 列把地日距离归一至 1 AU，适合比较太阳辐射的变化；第 10 列保留实际地日距离，适合比较地球大气顶接收的能量。'
          : '当前两列原值与不确定度均为零。本页将这类行作为无有效辐照度处理，不把零值纳入太阳亮度平均。'}{' '}
        第 15 列 provisional_flag 为 {day.provisional}
        ，描述发布状态。它不能单独说明当天有有效观测。
      </p>
      <details className="ctim-product-info">
        <summary>这份日表的不确定度怎样计算？</summary>
        <p>
          Harber 等发布的 01 版将高频 Level 2 记录作等权平均。第 9 和 14
          列将仪器不确定度与当天太阳信号标准差作平方和开方，反映绝对量值的合成不确定度。版本说明写明尚未施加灵敏度随时间衰减的校正，比较跨年度趋势时应保留这个限制。
        </p>
      </details>
    </section>
  )
}
function Workbench({ data }: { data: Archive }) {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const sync = () => setHash(location.hash)
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  function change(values: Record<string, string>, push = false) {
    const p = new URLSearchParams(location.hash.split('?')[1])
    for (const [key, value] of Object.entries(values))
      if (value) p.set(key, value)
      else p.delete(key)
    const next = '#/resources?' + p.toString()
    if (push) location.hash = next
    else history.replaceState(history.state, '', next)
    setHash(next)
  }
  const { packet, apid, field, day, sheet } = selection(
    hash,
    data.packets,
    data.days,
  )
  const ofType = useMemo(
    () => data.packets.filter((p) => p.apid === apid),
    [data, apid],
  )
  const index = ofType.indexOf(packet),
    layout = getLayout(apid),
    [offset, width, signed] = layout.fields[field]
  const firstByte = Math.floor(offset / 8),
    lastByte = Math.floor((offset + width - 1) / 8),
    value = readField(data.bytes, packet, layout.fields[field])
  function selectPacket(p: Packet) {
    change({ packet: String(p.index), signal: p.apid === apid ? field : '' })
  }
  return (
    <>
      <nav className="ctim-tabs" aria-label="选择 CTIM 记录">
        <button
          aria-pressed={sheet === 'packet'}
          onClick={() => change({ sheet: '' }, true)}
        >
          公开测试包流 <small>2021</small>
        </button>
        <button
          aria-pressed={sheet === 'product'}
          onClick={() => change({ sheet: 'product' }, true)}
        >
          在轨日产品 <small>2022–23</small>
        </button>
      </nav>
      {sheet === 'product' ? (
        <DailyReadout
          day={day}
          days={data.days}
          onSelect={(day) => change({ day })}
        />
      ) : (
        <section className="ctim-decode">
          <p className="ctim-key">
            空间包主头中的 11 位 APID 标识应用过程。这个测试流中，不同 APID 对应
            XTCE 数据字典里的不同布局，字段可从一个字节中间开始。
          </p>
          <div className="ctim-controls">
            <label>
              报文类型
              <select
                value={apid}
                onChange={(e) =>
                  selectPacket(
                    data.packets.find(
                      (row) => row.apid === Number(e.target.value),
                    )!,
                  )
                }
              >
                {apids.map((id) => (
                  <option key={id} value={id}>
                    APID {id} · {packetNames[id]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              读取字段
              <select
                value={field}
                onChange={(e) => change({ signal: e.target.value })}
              >
                {Object.keys(layout.fields).map((name) => (
                  <option key={name} value={name}>
                    {formats[name]} · {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="ctim-packet-nav">
            <button
              disabled={index === 0}
              onClick={() => selectPacket(ofType[index - 1])}
            >
              上一包
            </button>
            <label>
              此类型第 {index + 1} / {ofType.length} 包
              <input
                aria-label="此类型中的报文"
                type="range"
                min="0"
                max={Math.max(0, ofType.length - 1)}
                value={index}
                disabled={ofType.length === 1}
                onChange={(e) => selectPacket(ofType[Number(e.target.value)])}
              />
            </label>
            <button
              disabled={index === ofType.length - 1}
              onClick={() => selectPacket(ofType[index + 1])}
            >
              下一包
            </button>
          </div>
          <div className="ctim-readout">
            <div className="ctim-number">
              <span>{formats[field]}</span>
              <b>{value.toLocaleString('zh-CN')}</b>
              <code>{field}</code>
              <small>
                {signed ? '有符号补码' : '无符号整数'} · {width} bit
              </small>
            </div>
            <div className="ctim-bit-area">
              <h4>
                包内字节 {firstByte}
                {lastByte !== firstByte ? '–' + lastByte : ''}
              </h4>
              <div className="ctim-bits">
                {Array.from(
                  { length: lastByte - firstByte + 1 },
                  (_, i) => firstByte + i,
                ).map((byte) => (
                  <div key={byte}>
                    <small>
                      十进制偏移 {byte}{' '}
                      <b>0x{hex(data.bytes[packet.start + byte])}</b>
                    </small>
                    <div>
                      {Array.from({ length: 8 }, (_, j) => (
                        <i
                          key={j}
                          data-active={
                            byte * 8 + j >= offset &&
                            byte * 8 + j < offset + width
                          }
                        >
                          {(data.bytes[packet.start + byte] >> (7 - j)) & 1}
                        </i>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p>
                高亮为字典指定的位 {offset}–{offset + width - 1}
                。从左向右读最高有效位，首字节与首位偏移均从 0 起算。
              </p>
            </div>
          </div>
          <details className="ctim-hex">
            <summary>
              查看完整 {packet.size} 字节 · 文件偏移{' '}
              {packet.start.toLocaleString('zh-CN')}
            </summary>
            <div>
              {Array.from(
                data.bytes.subarray(packet.start, packet.start + packet.size),
                (b, i) => (
                  <span key={i} data-active={i >= firstByte && i <= lastByte}>
                    {hex(b)}
                  </span>
                ),
              )}
            </div>
          </details>
          <dl className="ctim-meta">
            <div>
              <dt>原流包序号（从 0 起）</dt>
              <dd>{packet.index}</dd>
            </div>
            <div>
              <dt>序列计数</dt>
              <dd>{packet.sequence}</dd>
            </div>
            <div>
              <dt>主头长度码</dt>
              <dd>{packet.size - 7}</dd>
            </div>
            <div>
              <dt>包总长度</dt>
              <dd>{packet.size} 字节</dd>
            </div>
          </dl>
          <a
            className="ctim-csv"
            href={
              'data:text/csv;charset=utf-8,' +
              encodeURIComponent(
                [
                  'stream_index,file_offset,apid,sequence,parameter,bit_start,width,raw',
                  ...ofType.map((p) =>
                    [
                      p.index,
                      p.start,
                      p.apid,
                      p.sequence,
                      field,
                      offset,
                      width,
                      readField(data.bytes, p, layout.fields[field]),
                    ].join(','),
                  ),
                ].join('\n') + '\n',
              )
            }
            download={`ctim-apid${apid}-${field}.csv`}
          >
            导出此通道全部 {ofType.length} 包的原始数（CSV）
          </a>
          <p className="ctim-explain">
            主头占 6 字节，长度码给出数据段字节数减一。XTCE 按 APID
            选择容器，本包继承与自有字段共描述 {layout.definedBits} 位。
            {packet.size * 8 === layout.definedBits
              ? '字典描述的位数恰好覆盖此包。'
              : '包内仍有 ' +
                (packet.size * 8 - layout.definedBits) +
                ' 位未由这些条目说明，保留原字节供核查。'}{' '}
            {field === 'packet_checksum'
              ? '此处只显示包内保存的校验字，字典没有指定校验算法。'
              : field.startsWith('ana_') || field.includes('_temp_')
                ? '字段名称提示温度，但这份字典没有工程单位、零点或转换系数，当前只能报告原始数。'
                : field === 'SHCOARSE' || field === 'SHFINE'
                  ? '两个时钟字段按原始计数读取。换算 UTC 还需要时间起点与时钟相关资料。'
                  : '先按同一 APID 比较序列计数；不同报文类型交错出现，不能用文件行号判断是否丢包。'}
          </p>
        </section>
      )}
    </>
  )
}
export default function CtimTelemetryStudy() {
  const [archive, setArchive] = useState<Archive>(),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    setError(false)
    async function load() {
      const [raw, daily] = await Promise.all(
        ['ctim-2021.ccsds', 'ctim-l3-daily.txt'].map((file) =>
          fetch(path(file), { signal: abort.signal }).then((r) => {
            if (!r.ok) throw Error()
            return r
          }),
        ),
      )
      const [blob, text] = await Promise.all([raw.arrayBuffer(), daily.text()])
      const bytes = new Uint8Array(blob),
        packets = splitPackets(bytes),
        days = parseDaily(text)
      if (
        packets.length !== 1499 ||
        days.length !== 515 ||
        !days.some((d) => d.one > 0 && d.earth > 0)
      )
        throw Error()
      if (!abort.signal.aborted) setArchive({ bytes, packets, days })
    }
    load().catch(() => {
      if (!abort.signal.aborted) setError(true)
    })
    return () => abort.abort()
  }, [attempt])
  return (
    <article className="ctim-study">
      <header className="ctim-heading">
        <div>
          <small>CTIM　/　地面遥测</small>
          <h3>一个温度通道，三个源字节</h3>
          <p>
            LASP
            为解码器留存了一个混合包流，首包的温度通道跨过三个字节。打开对应的位，检查解码值，再对照任务团队实际发布的太阳辐照度。
          </p>
        </div>
        <figure>
          <img
            src={path('radiometer.webp')}
            width="336"
            height="203"
            alt="NIST 制造的 CTIM 辐射计，中心黑色圆形为碳纳米管吸收层"
          />
          <figcaption>
            <a href={manifest.photoSource} target="_blank" rel="noreferrer">
              CTIM 辐射计 · Nathan Tomlin / NIST
            </a>
          </figcaption>
        </figure>
      </header>
      {archive ? (
        <Workbench data={archive} />
      ) : (
        <p role="status">
          {error ? '本地观测资料加载失败。' : '正在读取原始字节与日产品…'}
          {error && (
            <button onClick={() => setAttempt((n) => n + 1)}>重试</button>
          )}
        </p>
      )}
      <div className="ctim-notes">
        <section>
          <h4>从包字段到工程参数</h4>
          <p>
            LASP 的集成测试用这段 1,499 包、9 种 APID
            的记录检查字典解析。文件名标记为 2021 年，字典头写有
            Test。本页展开其中三种布局的 209 包。按同一版字典运行 LASP
            解码器后，2,089 个字段读数逐项吻合。CTIM 在 2022
            年才发射，后来的日平均辐照度另有测量、地面定标和不确定度。两份资料不能逐条拼成同一次观测。
          </p>
          <dl className="ctim-roles">
            <div>
              <dt>LASP Space Packet Parser</dt>
              <dd>
                离线把 CCSDS 主头、容器继承和字段类型读入
                Python。适合研究人员验证哪几位构成一个参数。
              </dd>
            </div>
            <div>
              <dt>Yamcs</dt>
              <dd>
                地面系统用任务数据库维护参数、容器和处理规则。导入字典后仍要核对时间起点、校准关系和单位。
              </dd>
            </div>
            <div>
              <dt>NASA Open MCT</dt>
              <dd>
                给历史数据接入对象标识、时间域和数值元数据，再在时间线中比较已有参数。数据提供者负责把原始包解成读数。
              </dd>
            </div>
          </dl>
          <a href="#/resources?task=telemetry-packets&compare=space-packet-parser,yamcs,openmct&view=compare">
            比较这三种工具的输入、输出和使用条件
          </a>
        </section>
        <aside>
          <h4>原件与复算</h4>
          <p>
            解压研究包后，在其中运行{' '}
            <code>python verify.py --csv decoded.csv</code> 可核对原件
            SHA-256，并导出报文序号、位偏移和原始数。
          </p>
          <AssetDownload className="ctim-kit" href={path('ctim-study.zip')}>
            下载完整研究包（ZIP）
          </AssetDownload>
          {[
            ['ctim-2021.ccsds', '完整测试包流 · 1.32 MB'],
            ['ctim-xtce.xml', '完整 XTCE 字典 · XML'],
            ['ctim-l3-daily.txt', '在轨日产品 · 原始 ASCII 表'],
            ['verify.py', '字段复算 · Python'],
            ['LASP-license.txt', 'LASP 包流与字典 · BSD 3-Clause'],
          ].map(([f, label]) => (
            <AssetDownload key={f} href={path(f)}>
              {label}
            </AssetDownload>
          ))}
          <a href={manifest.packetFile} target="_blank" rel="noreferrer">
            LASP 仓库原件 · CCSDS 字节流
          </a>
          <a href={manifest.dictionaryFile} target="_blank" rel="noreferrer">
            同版原件 · CTIM XTCE XML
          </a>
          <a href={manifest.level3File} target="_blank" rel="noreferrer">
            Harber（2023）· 日平均 TSI，版本 01
          </a>
          <a href={manifest.upstreamTest} target="_blank" rel="noreferrer">
            LASP 原始测试与检查样本
          </a>
          <a href={manifest.level3Page} target="_blank" rel="noreferrer">
            CTIM 科学团队 · 数据与质量说明
          </a>
          <a
            href="https://docs.yamcs.org/yamcs-server-manual/mdb/"
            target="_blank"
            rel="noreferrer"
          >
            Yamcs · 任务数据库
          </a>
          <a
            href="https://github.com/nasa/openmct/blob/master/API.md"
            target="_blank"
            rel="noreferrer"
          >
            NASA Open MCT · 遥测提供者
          </a>
        </aside>
      </div>
    </article>
  )
}
