import { useId, useState } from 'react'
import {
  Plate,
  Switch,
  Slider,
  Readings,
  orange,
  blue,
  paper,
  muted,
  grid,
} from './Controls'
import {
  bands,
  transmission,
  masks,
  retention,
  epochs,
  motion,
  biasedRanges,
  type MotionView,
} from './observations'

const pct = (p: number) => (100 * p).toFixed(2) + '%'
const paperBg = '#0e1a28'
export function Solar() {
  const [band, select] = useState('blue'),
    [visible, set] = useState(20)
  const id = useId(),
    p = band === 'uniform' ? 0 : bands[band === 'blue' ? 0 : 1][1],
    f = visible / 100
  const { center, limb } = transmission(f, p)
  const tint =
    band === 'uniform' ? paper : band === 'blue' ? '#ade4ff' : '#ffae81'
  return (
    <Plate
      source="理想圆面  /  临边昏暗"
      title="留下相同面积，光功率差多少？"
      link={[
        '#/project?section=lunar-eclipse' +
          (band === 'blue' ? '' : '&band=' + band),
        '换成地球的投影轮廓',
      ]}
      caption="假设用圆形挡片遮住中央，或让光只通过中央的小孔。左右两图露出的面积始终相等。选均匀圆面，核对两者在不同面积下的结果。"
    >
      <Switch
        label="日面亮度分布"
        choices={[
          ['blue', bands[0][0] + ' nm'],
          ['red', bands[1][0] + ' nm'],
          ['uniform', '均匀圆面'],
        ]}
        value={band}
        set={select}
      />
      <svg
        className="lf-diagram"
        viewBox="0 0 344 159"
        role="img"
        aria-label={
          '只露中心时，透过功率为全盘的 ' +
          pct(center) +
          '，只露外圈时为 ' +
          pct(limb)
        }
      >
        <defs>
          <radialGradient id={id}>
            {Array.from({ length: 49 }, (_, i) => {
              const r = Math.sin((i * Math.PI) / 96)
              return (
                <stop
                  key={i}
                  offset={r}
                  stopOpacity={p === 0 ? 1 : (1 - r * r) ** (p / 2)}
                  stopColor={tint}
                />
              )
            })}
          </radialGradient>
          <clipPath id={id + 'cut'}>
            <circle cx={86} cy={70} r={57 * Math.sqrt(f)} />
          </clipPath>
        </defs>
        {[86, 258].map((x, i) => (
          <g key={x}>
            <circle
              cx={x}
              cy={70}
              r={57}
              fill={'url(#' + id + ')'}
              clipPath={i ? undefined : 'url(#' + id + 'cut)'}
            />
            {i === 1 && (
              <circle cx={x} cy={70} r={57 * Math.sqrt(1 - f)} fill={paperBg} />
            )}
            <circle
              cx={x}
              cy={70}
              r={57}
              stroke={muted}
              strokeDasharray="1 3"
              fill="none"
            />
            <text x={x} y={151} fill={paper} textAnchor="middle">
              {i ? '外圈' : '中心'}
            </text>
          </g>
        ))}
      </svg>
      <Slider
        label="可见面积"
        unit="%"
        min={0}
        max={100}
        value={visible}
        set={set}
      />
      <Readings
        rows={[
          ['中心功率比', pct(center)],
          ['外圈功率比', pct(limb)],
          ['差值（百分点）', Math.max(0, 100 * (center - limb)).toFixed(2)],
        ]}
      />
    </Plate>
  )
}
export function Quality() {
  const [choice, set] = useState('default')
  const mask =
    choice === 'default'
      ? masks.mask
      : choice === 'fire'
        ? masks.fire
        : choice === 'dump'
          ? masks.dump
          : 0
  const rows = retention(mask)
  const labels = ['像元表', '确定喷气', '飞轮卸载', '可能喷气']
  const pass = (1081376 & mask) === 0
  return (
    <Plate
      source="K2  /  C05  /  EPIC 211414081"
      title="哪种筛选会漏掉喷气记录？"
      link={['#/research?view=k2-drift&lc=108605', '查看 LC 108605 的像元']}
      caption="每行右侧为保留数与原始数。37 个卸载窗口同时标有确定喷气，行间不能相加。光变表还少了 6 行，即使关闭筛选也找不回来。"
    >
      <Switch
        label="要剔除的标志"
        value={choice}
        set={set}
        choices={[
          ['default', '默认掩码'],
          ['none', '不筛选'],
          ['fire', '只剔除确定喷气'],
          ['dump', '只剔除卸载'],
        ]}
      />
      <svg
        className="lf-diagram"
        viewBox="0 0 344 151"
        role="img"
        aria-label={rows
          .map(
            ({ kept, total }, i) => labels[i] + '保留 ' + kept + ' / ' + total,
          )
          .join('，')}
      >
        {rows.map(({ kept, total, ratio }, i) => (
          <g key={i} transform={'translate(0 ' + (i * 36 + 16) + ')'}>
            <text x={2} y={5} fill={paper}>
              {labels[i]}
            </text>
            <rect x={78} y={-5} height={10} width={167} rx="1" fill={grid} />
            <rect
              x={78}
              y={-5}
              height={10}
              width={ratio * 167}
              rx="1"
              fill={i === 0 ? paper : blue}
            />
            <text
              x={342}
              y={5}
              fill={kept === 0 ? orange : paper}
              textAnchor="end"
            >
              {kept} / {total}
            </text>
          </g>
        ))}
      </svg>
      <Readings
        rows={[
          ['掩码值', String(mask)],
          ['保留比例', pct(rows[0].ratio)],
          ['LC 108605', pass ? '保留' : '剔除'],
        ]}
      />
    </Plate>
  )
}

export function Motion() {
  const [date, set] = useState('1003'),
    [view, setView] = useState<MotionView>('native')
  const {
    points: [a, b, c, d],
    tick,
    scale,
    parallax,
    lengthDifference,
    delta,
  } = motion(epochs.indexOf(date), view)
  const arc = (n: number, digits = 4) => n.toFixed(digits) + '″'
  const detail = view === 'detail'
  const legend =
    view === 'native'
      ? '两处各自的起点和终点'
      : detail
        ? '起点对齐后的两个终点'
        : '起点对齐的两段位移'
  return (
    <Plate
      source="天问一号  /  3I/ATLAS  /  2025"
      title="把 30 秒内的位移放在同一张天图上"
      link={[
        '#/research?view=hiric' + (date === '1003' ? '' : '&epoch=' + date),
        '核对观测时刻和相机尺度',
      ]}
      caption="北向上，东向左。蓝色虚线为火星中心的视运动，实线为轨道器所见。空心圆标起点。将两段起点重合再看终点间距，就能量出位移向量之差。各视图比例尺不同。"
    >
      <Switch
        label="观测日期"
        choices={[
          ['0930', '9 月 30 日'],
          ['1001', '10 月 1 日'],
          ['1003', '10 月 3 日'],
        ]}
        value={date}
        set={set}
      />
      <Switch
        label="位移对照"
        choices={[
          ['native', '原始位置'],
          ['aligned', '起点对齐'],
          ['detail', '终点放大'],
        ]}
        value={view}
        set={(v) => setView(v as MotionView)}
      />
      <svg
        viewBox="0 0 344 204"
        className="lf-diagram"
        role="img"
        aria-label={
          legend +
          '，初始视差 ' +
          arc(parallax, 3) +
          '，位移向量之差的模 ' +
          arc(delta)
        }
      >
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            stroke={grid}
            strokeWidth=".45"
            d={
              'M' +
              (28 + i * 32) +
              ' 5v155' +
              (i < 5 ? 'M6 ' + (20 + i * 32) + 'h332' : '')
            }
          />
        ))}
        {detail ? (
          <path d={'M' + b + 'L' + d} stroke={paper} strokeDasharray="3 3" />
        ) : (
          <g fill={paperBg}>
            <path
              d={'M' + a + 'L' + b}
              stroke={blue}
              strokeWidth={6}
              strokeDasharray="6 4"
            />
            <path d={'M' + c + 'L' + d} stroke={orange} strokeWidth={2.25} />
            <circle cx={a[0]} cy={a[1]} r={6.6} stroke={blue} strokeWidth="2" />
            <circle cx={c[0]} cy={c[1]} r={4} stroke={orange} strokeWidth="2" />
          </g>
        )}
        <rect x={b[0] - 5} y={b[1] - 5} width={10} height={10} fill={blue} />
        <circle cx={d[0]} cy={d[1]} r={3.75} fill={orange} stroke={paperBg} />
        <g transform="translate(0 185)">
          <rect x={8} y={-5} width={10} height={10} fill={blue} />
          <text x={24} y={5} fill={blue}>
            火星中心
          </text>
          <circle cx={116} cy={0} r={4} fill={orange} />
          <text x={126} y={5} fill={orange}>
            轨道器
          </text>
          <path
            d={'M224 -4v8m0 -4h' + tick * scale + 'v-4v8'}
            stroke={paper}
            strokeWidth={1.5}
            fill="none"
          />
          <text x={337} y={5} fill={paper} textAnchor="end">
            {+tick.toPrecision(1)}″
          </text>
        </g>
      </svg>
      <Readings
        rows={[
          ['起点间距', arc(parallax, 3)],
          ['长度之差', arc(lengthDifference)],
          ['向量差的模', arc(delta)],
        ]}
      />
    </Plate>
  )
}
function signed(n: number) {
  return (n > 0 ? '+' : '') + n.toFixed(3).replace('-', '−') + ' m'
}
export function RangeBias() {
  const [offset, set] = useState(0),
    [point, select] = useState('3')
  const ranges = biasedRanges(offset),
    index = Number(point) - 1
  const { hts, sgf, difference } = ranges[index]
  const y = (v: number) => 139 - 16 * v
  return (
    <Plate
      source="下里站  /  LAGEOS-1  /  2026.12.01"
      title="换一套预报，还是给观测加一个偏差？"
      link={[
        '#/research?view=slr-forecast&station=simosato&point=' + point,
        '查看第 ' + point + ' 点的测距改正',
      ]}
      caption="每对标记共用一个标准点，纵轴是单程观测减计算值。试给五次观测同加一个假设偏差。两个结果会一起移动，点对间距仍由预报和各自的计算改正决定。差值用未取整到毫米的数值相减。"
    >
      <Switch
        label="下里站标准点"
        choices={ranges.map((_, i) => [String(i + 1), '点 ' + (i + 1)])}
        value={point}
        set={select}
      />
      <svg
        className="lf-diagram"
        viewBox="0 0 344 195"
        role="img"
        aria-label={
          '第 ' +
          point +
          ' 点，HTS ' +
          signed(hts) +
          '，SGF ' +
          signed(sgf) +
          '，两者相差 ' +
          signed(difference)
        }
      >
        <text x={5} y={14} fill={muted}>
          m
        </text>
        {[-1, 0, 2, 4, 6].map((t) => (
          <g key={t}>
            <text x={24} y={y(t) + 4} textAnchor="end" fill={muted}>
              {t}
            </text>
            <path
              d={'M32 ' + y(t) + 'H340'}
              stroke={t === 0 ? muted : grid}
              strokeDasharray={t === 0 ? '3 3' : undefined}
            />
          </g>
        ))}
        {ranges.map(({ hts, sgf }, i) => (
          <g
            key={i}
            transform={'translate(' + (64 + 60 * i) + ' 0)'}
            opacity={i === index ? 1 : 0.68}
          >
            {i === index && (
              <rect
                width={40}
                x={-20}
                y={12}
                height={177}
                rx={4}
                fill={paper}
                opacity=".08"
              />
            )}
            <path
              d={'M0 ' + y(hts) + 'V' + y(sgf)}
              stroke={i === index ? paper : muted}
              strokeWidth={i === index ? 2 : 1}
            />
            <circle cy={y(hts)} r={i === index ? 6 : 4} fill={orange} />
            <rect x={-4.5} y={y(sgf) - 4.5} width={9} height={9} fill={blue} />
            <text
              textAnchor="middle"
              y={182}
              fill={i === index ? paper : muted}
            >
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <Slider
        label="同加偏差"
        min={-1000}
        max={1000}
        unit="mm"
        step={10}
        value={offset}
        set={set}
      />
      <Readings
        rows={[
          ['● HTS', signed(hts)],
          ['■ SGF', signed(sgf)],
          ['HTS − SGF', signed(difference)],
        ]}
      />
    </Plate>
  )
}
