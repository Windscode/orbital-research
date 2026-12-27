import { useId } from 'react'
import { arcMin, deg, type SkyData, type Sky, contacts, tan } from './geometry'
import { offset, overlap, aperture, stop, stops, type expose } from './optics'
import { type View, formatTime, pct, uJ, shapes, baseline } from './view'
import { eventNames, eventHints, phaseName } from './Timeline'
import { tones, type Change } from './SkyFigure'

export type WorkbenchProps = {
  v: View
  change: Change
  result: ReturnType<typeof expose>
  times: number[]
  d: SkyData
}
export const modes = [
  ['disk', '日食'],
  ['stop', '光阑'],
  ['shutter', '曝光'],
] as const
export function Options<K extends string>({
  value,
  items,
  name,
  onPick,
}: {
  value: K
  items: ReadonlyArray<readonly [K, string]>
  name: string
  onPick: (key: K) => void
}) {
  return (
    <div role="group" className="le-options" aria-label={name}>
      {items.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onPick(key)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
function Range({
  name,
  min,
  max,
  value,
  unit,
  change,
}: {
  name: string
  min: number
  max: number
  value: number
  unit: string
  change: (n: number) => void
}) {
  return (
    <label className="le-range">
      <span>{name}</span>
      <b>
        {value > 0 && min < 0 ? '+' : ''}
        {value}
        {unit}
      </b>
      <input
        aria-label={name}
        aria-valuetext={String(value) + unit}
        type="range"
        step={1}
        min={min}
        max={max}
        value={value}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
    </label>
  )
}
export function GeometrySettings({
  v,
  change,
  times,
  result,
  d,
}: WorkbenchProps) {
  const second = {
    ...v,
    station: v.station === 'lander' ? ('center' as const) : ('lander' as const),
  }
  const other = contacts(d, second)
  const diff = times[2] - other[2]
  const { sky } = result
  return (
    <>
      <h3>从哪里看这场日食？</h3>
      <Options
        name="观测位置"
        value={v.station}
        items={[
          ['lander', '蓝色幽灵号着陆点'],
          ['center', '月心'],
        ]}
        onPick={(station) => change({ station })}
      />
      <p className="le-note">
        {v.station === 'lander'
          ? '危海 · 18.5623° N　61.8103° E'
          : '月心是对照点。图像方向沿用着陆点的天顶与方位。'}
      </p>
      <dl className="le-numbers">
        <div>
          <dt>全食持续</dt>
          <dd>
            {((times[2] - times[1]) / 60).toFixed(2)} <small>min</small>
          </dd>
        </div>
        <div>
          <dt>
            生光比{v.station === 'lander' ? '月心' : '着陆点'}
            {diff < 0 ? '早' : '晚'}
          </dt>
          <dd>
            {(Math.abs(diff) / 60).toFixed(2)} <small>min</small>
          </dd>
        </div>
      </dl>
      <label className="le-select">
        地球轮廓
        <select
          aria-label="地球轮廓"
          value={v.shape}
          onChange={(e) => change({ shape: e.target.value as View['shape'] })}
        >
          {Object.entries(shapes).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="le-select">
        星历改正
        <select
          aria-label="星历改正"
          value={v.correction}
          onChange={(e) =>
            change({ correction: e.target.value as View['correction'] })
          }
        >
          <option value="CN+S">光时与恒星光行差</option>
          <option value="NONE">同一时刻的几何位置</option>
        </select>
      </label>
      <div className="le-insight">
        <strong>
          {phaseName(sky, times)}　·　{formatTime(v.t)}
        </strong>
        <p>
          日地中心相隔 {(sky.separation / arcMin).toFixed(2)}′，太阳视半径{' '}
          {(sky.alpha / arcMin).toFixed(2)}′。
          {v.station === 'lander'
            ? '朝向 ' +
              sky.sun.az.toFixed(2) +
              '° 方位，太阳中心在地平线上方 ' +
              sky.sun.alt.toFixed(2) +
              '°。'
            : '这一对照位置没有实际地平线。'}
        </p>
      </div>
      <button
        className="le-preset"
        onClick={() => change({ ...baseline, t: 30600, zoom: 'pair' })}
      >
        回到照片说明中的约 08:30 UTC
      </button>
    </>
  )
}

function StopsDiagram({ v }: { v: View }) {
  const id = useId().replaceAll(':', '')
  const shift = v.length * tan(offset(v.x, v.y)),
    thresholds = stops(v.length)
  const slide = Math.min(shift, 4),
    ratio = overlap(shift)
  return (
    <div className="le-stops">
      <svg
        viewBox="0 0 114 70"
        width="114"
        height="70"
        role="img"
        aria-label={
          '光阑中心错开 ' + shift.toFixed(3) + ' 毫米，交叠比例 ' + pct(ratio)
        }
      >
        <defs>
          <clipPath id={'cut' + id}>
            <circle cx="40" cy="35" r={aperture * 13} />
          </clipPath>
        </defs>
        <circle
          cx="40"
          cy="35"
          r={aperture * 13}
          stroke="#89d1ff"
          fill="#0b1521"
        />
        <circle
          cx={40 + slide * 13}
          cy="35"
          r={stop * 13}
          stroke="#71cdb1"
          fill="none"
        />
        <circle
          cx={40 + slide * 13}
          cy="35"
          r={stop * 13}
          clipPath={'url(#cut' + id + ')'}
          fill="#9edecb"
        />
        <path
          d={`M40 35h${slide * 13}m0 -3v6M40 32v6`}
          stroke="#ee8b55"
          strokeWidth="1.3"
        />
      </svg>
      <p>
        <b>偏移 {shift.toFixed(2)} mm</b>
        <br />
        入瞳交叠 {pct(ratio)}
        <br />
        {shift > 4 ? '示意图已截短间距' : '按日心光线计算'}
      </p>
      <p>
        光轴外 {(thresholds[0] / arcMin).toFixed(1)}′ 内入口全开，超过{' '}
        {(thresholds[1] / arcMin).toFixed(1)}′ 截止。
      </p>
    </div>
  )
}
export function StopSettings({ v, change }: WorkbenchProps) {
  return (
    <>
      <h3>太阳露出来，光就能进来吗？</h3>
      <p className="le-note">
        把日心放在原点，向右或向上偏移光轴。图上绿圈内通光，橙色虚圈外截止。两圈为小角近似。
      </p>
      <Range
        name="光轴向右"
        min={-75}
        max={75}
        unit="′"
        value={v.x}
        change={(x) => change({ x })}
      />
      <Range
        name="光轴向上"
        min={-75}
        max={75}
        unit="′"
        value={v.y}
        change={(y) => change({ y })}
      />
      <Range
        name="两孔间距"
        min={75}
        max={450}
        unit=" mm"
        value={v.length}
        change={(length) => change({ length })}
      />
      <StopsDiagram v={v} />
      <div className="le-pair">
        <button onClick={() => change({ x: 0, y: 0, length: 200 })}>
          回到日心
        </button>
        <button
          onClick={() =>
            change({
              ...baseline,
              x: -15,
              y: 4,
              length: 275,
              t: 31620,
              mode: 'stop',
            })
          }
        >
          试一次偏轴
        </button>
      </div>
    </>
  )
}
function ShutterPlot({ result }: { result: WorkbenchProps['result'] }) {
  const { slices } = result
  const max = Math.max(1e-6, ...slices.flatMap((s) => s.power)) * 1.04
  const x = (i: number) => (i * 364) / (slices.length - 1),
    y = (p: number) => 78 - (p / max) * 74
  return (
    <div className="le-shutter-plot">
      <svg
        viewBox="-5 -2 374 87"
        preserveAspectRatio="none"
        role="img"
        aria-label="曝光期间两个通道的入射功率与三次采样位置，横轴为开门到关门的时间"
      >
        <path
          d="M0 0V78H364V0 M182 0V78"
          stroke="#3e5265"
          fill="none"
          strokeDasharray="3 3"
        />
        {[0, 1].map((j) => (
          <g key={j} stroke={j === 0 ? tones.blue : tones.red}>
            <path
              d={
                'M' +
                slices.map(({ power }, i) => x(i) + ' ' + y(power[j])).join('L')
              }
              strokeWidth="1.9"
              vectorEffect="non-scaling-stroke"
              fill="none"
            />
            {[0, (slices.length - 1) / 2, slices.length - 1].map((i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(slices[i].power[j])}
                r="3"
                strokeWidth={1.75}
                fill="#111d2a"
              />
            ))}
          </g>
        ))}
      </svg>
      <div>
        <span>{formatTime(slices[0].t, 1)}</span>
        <span>
          {max > 1e-5 ? '峰值 ' + (max / 1.04).toFixed(3) + ' μW' : '无直射光'}
        </span>
        <span>{formatTime(slices.at(-1)!.t, 1)}</span>
      </div>
    </div>
  )
}
export function ExposureSettings({ v, change, result }: WorkbenchProps) {
  const { three, coarse, energy } = result
  return (
    <>
      <h3>只取三帧，少算了多少光？</h3>
      <p className="le-note">
        把选中时刻放在曝光中点。比较快门开启、中间、关闭三次取样和更密的复合
        Simpson 积分。
      </p>
      <Range
        name="曝光时长"
        min={1}
        max={1200}
        unit=" s"
        value={v.shutter}
        change={(shutter) => change({ shutter })}
      />
      <Options
        name="曝光期间的指向"
        value={v.mount}
        items={[
          ['fixed', '固定指向'],
          ['follow', '跟随太阳'],
        ]}
        onPick={(mount) => change({ mount })}
      />
      <ShutterPlot result={result} />
      <table className="le-results">
        <thead>
          <tr>
            <th>光能 / μJ</th>
            <th>445.5 nm</th>
            <th>669.5 nm</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['3 点', three],
            ['17 点', coarse],
            ['33 点', energy],
            ['3 点 − 33 点', three.map((x, i) => x - energy[i])],
          ].map(([label, values]) => (
            <tr key={String(label)}>
              <th scope="row">{String(label)}</th>
              {(values as number[]).map((p, i) => (
                <td key={i}>{Math.abs(p) < 0.005 ? '≈0' : p.toFixed(2)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <button
        className="le-preset"
        onClick={() =>
          change({ ...baseline, t: 30864, shutter: 1200, mode: 'shutter' })
        }
      >
        重放横跨生光的 20 分钟
      </button>
    </>
  )
}
export function Results({ result }: WorkbenchProps) {
  const { now: r } = result
  return (
    <div className="le-readings">
      <table className="le-results">
        <caption>选中时刻的瞬时读数</caption>
        <thead>
          <tr>
            <th>直接入射</th>
            <th>445.5 nm</th>
            <th>669.5 nm</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">地球遮挡后</th>
            <td>{pct(r.plain[1])}</td>
            <td>{pct(r.plain[2])}</td>
          </tr>
          <tr>
            <th scope="row">再过光阑</th>
            <td>{pct(r.instrument[1])}</td>
            <td>{pct(r.instrument[2])}</td>
          </tr>
          <tr>
            <th scope="row">入射 / μW</th>
            {r.power.map((p, i) => (
              <td key={i}>{p > 0 && p < 0.0005 ? '<0.0005' : p.toFixed(3)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p>
        两列各自以同一日距下、正对太阳且无遮挡的理想入口为
        100%。仪器读数计入斜入射投影和孔径交叠。
      </p>
    </div>
  )
}
export function TimeComparison({ v, times, d }: WorkbenchProps) {
  const rows: [string, View][] = [
    [
      v.station === 'center' ? '移到着陆点' : '移到月心',
      { ...v, station: v.station === 'center' ? 'lander' : 'center' },
    ],
    [
      v.shape === 'wgs84' ? '改用赤道半径球' : '换回椭球',
      { ...v, shape: v.shape === 'wgs84' ? 'sphere' : 'wgs84' },
    ],
    [
      v.correction === 'CN+S' ? '去掉星历改正' : '加入星历改正',
      { ...v, correction: v.correction === 'CN+S' ? 'NONE' : 'CN+S' },
    ],
  ]
  const comp = rows.map(([name, settings]) => ({
    name,
    times: contacts(d, settings),
  }))
  const delta = (x: number) =>
    Math.abs(x) < 0.05
      ? '≈0 s'
      : Math.abs(x) >= 60
        ? (x > 0 ? '+' : '−') + (Math.abs(x) / 60).toFixed(2) + ' min'
        : (x > 0 ? '+' : '−') + Math.abs(x).toFixed(1) + ' s'
  return (
    <div className="le-compare">
      <h3>每次只换一个条件</h3>
      <p>
        基准取当前选择的{v.station === 'lander' ? '着陆点' : '月心'}、
        {shapes[v.shape]}和
        {v.correction === 'NONE' ? '瞬时几何位置' : '改正后视位置'}
        。表中正数表示接触变晚。
      </p>
      <div className="le-changes">
        {times.map((t, i) => (
          <div key={i}>
            <div>
              <b>{eventNames[i]}</b>
              <time>{formatTime(t, 1)}</time>
            </div>
            <p>{eventHints[i]}</p>
            <dl>
              {comp.map((c) => (
                <div key={c.name}>
                  <dt>{c.name}</dt>
                  <dd>{delta(c.times[i] - t)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}
