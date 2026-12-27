import { useState } from 'react'
import { ArrowDownToLine, ArrowUpRight } from 'lucide-react'
import {
  Switch,
  Slider,
  Plate,
  blue,
  orange,
  grid,
  paper,
  muted,
} from '../lessonFigures/Controls'
import {
  correctedOdm,
  previousOdm,
  trajectoryKeys,
  simulationPlatform,
  traceSchedule,
  clockCsv,
  type DisplayRate,
  type Reading,
} from './checks'
import '../lessonFigures/figures.css'
import './standards.css'

export function MessageCheck() {
  const [tracks, putTracks] = useState(2),
    [covs, putCovs] = useState(1)
  const required = trajectoryKeys(tracks, covs)
  const wording = (v: boolean | null) =>
    v === null ? '无此数据块' : v ? '必须给出' : '未触发必填'
  return (
    <Plate
      source="OCM　/　CCSDS 502.0-B-3 · 2026.09 勘误 1"
      title="轨迹编号 TRAJ_ID 什么时候必须写？"
      link={[
        '#/intelligence?view=sources&source=ccsds-publications',
        '查两版文控记录',
      ]}
      caption="这里数一份 OCM 中的时序块。OEM 的分段和采样行使用另一套规则。"
    >
      <div className="st-ocm">
        <div>
          <b>轨迹时序块</b>
          <Switch
            label="轨迹时序块数量"
            choices={[
              ['1', '1 块'],
              ['2', '2 块'],
            ]}
            value={String(tracks)}
            set={(s) => putTracks(Number(s))}
          />
        </div>
        <div>
          <b>协方差时序块</b>
          <Switch
            label="协方差时序块数量"
            choices={[
              ['0', '无'],
              ['1', '1 块'],
              ['2', '2 块'],
            ]}
            value={String(covs)}
            set={(s) => putCovs(Number(s))}
          />
        </div>
      </div>
      <div className="st-verdict" role="status">
        <div>
          <small>表 6-4　轨迹块</small>
          <strong data-required={required.state}>
            {wording(required.state)}
          </strong>
        </div>
        <div>
          <small>表 6-6　协方差块</small>
          <strong data-required={required.covariance}>
            {wording(required.covariance)}
          </strong>
        </div>
      </div>
      <div className="st-copy">
        {tracks === 1 && covs > 1
          ? '一条轨迹配多组协方差。表 6-6 要求协方差块写出所指轨迹。为让接收方能找到目标，建议轨迹块也显式给出对应编号。'
          : required.state
            ? '多条轨迹和协方差同时出现。给每条轨迹单独编号，在各协方差块中填入对应的轨迹编号。即使各轨迹的 TRAJ_BASIS 相同，条件也成立。'
            : covs === 0
              ? '没有协方差时序块，表 6-4 的条件未触发。项目交接约定仍可另行要求编号。'
              : '只有一条轨迹和一组协方差，两表的数量条件均未触发。仍需核对历元、坐标系和单位。'}
      </div>
      <details className="st-sources">
        <summary>核对 PDF 中的原表</summary>
        <p>
          两份文件都是 2023 年 4 月的第 3 版。先核对文控页，再按 PDF
          页码查表。这里只判断编号这一项。
        </p>
        <a href={previousOdm + '#page=61'} target="_blank" rel="noreferrer">
          旧文件 · 第 61 页，表 6-4 列为 O <ArrowUpRight size={14} />
        </a>
        <a href={correctedOdm + '#page=61'} target="_blank" rel="noreferrer">
          勘误版 · 第 61 页，表 6-4 条件 <ArrowUpRight size={14} />
        </a>
        <a href={correctedOdm + '#page=78'} target="_blank" rel="noreferrer">
          勘误版 · 第 78 页，表 6-6 条件 <ArrowUpRight size={14} />
        </a>
      </details>
    </Plate>
  )
}

const ms = (t?: number) =>
  t === undefined ? '—' : Number(t.toFixed(3)) + ' ms'
function ClockRow({ name, row }: { name: string; row: Reading }) {
  return (
    <div>
      <strong>{name}</strong>
      <span>{ms(row.value?.sample)}</span>
      <span>{ms(row.value?.sent)}</span>
      <span>{ms(row.age)}</span>
    </div>
  )
}
export function ScheduleCheck() {
  const [hz, setHz] = useState<DisplayRate>(30),
    [first, setFirst] = useState(true),
    [time, setTime] = useState(100)
  const { reference, gated, steps } = traceSchedule(hz, first)
  const a = reference.reads[time / 50],
    b = gated.reads[time / 50]
  const x = (t: number) => 68 + t * 1.4
  const csv = clockCsv(hz, first)
  return (
    <Plate
      source="离散事件　/　合成时序 · 1 s"
      title="同一毫秒，先发布还是先发令？"
      link={[
        '#/project?section=architecture-study&stage=time',
        '再看延迟和样本年龄',
      ]}
      caption="动力学每 5 ms 更新。传感器每 20 ms 留样，控制器每 50 ms 读取。关闭画面也应能重放物理过程。这里专门构造一条依赖画面刷新的通道作对照。"
    >
      <div className="st-controls">
        <small>同刻顺序</small>
        <Switch
          label="同刻执行顺序"
          value={first ? 'sample' : 'read'}
          set={(v) => setFirst(v === 'sample')}
          choices={[
            ['sample', '先发布'],
            ['read', '先发令'],
          ]}
        />
        <small>画面帧率</small>
        <Switch
          label="画面帧率"
          value={String(hz)}
          set={(v) => setHz(Number(v) as DisplayRate)}
          choices={[
            ['30', '30 Hz'],
            ['60', '60 Hz'],
            ['120', '120 Hz'],
          ]}
        />
      </div>
      <svg
        role="img"
        aria-label={
          '前 200 毫秒。第 ' +
          time +
          ' 毫秒读取，直发样本年龄 ' +
          ms(a.age) +
          '，随帧样本年龄 ' +
          ms(b.age)
        }
        className="lf-diagram st-plot"
        viewBox="0 0 380 189"
      >
        {[0, 50, 100, 150, 200].map((t) => (
          <g key={t}>
            <path
              stroke={grid}
              strokeDasharray="2 3"
              d={'M' + x(t) + ' 30V155'}
            />
            <text textAnchor="middle" fill={muted} x={x(t)} y="17">
              {t}
            </text>
          </g>
        ))}
        {[
          ['采样', 40],
          ['直发', 81],
          ['随帧', 112],
          ['控制', 153],
        ].map(([s, y]) => (
          <g key={s}>
            <path stroke={grid} d={'M62 ' + y + 'H359'} />
            <text x={10} y={Number(y) + 4} fill={paper}>
              {s}
            </text>
          </g>
        ))}
        {gated.events
          .filter((v) => v.sent <= 200)
          .map((s) => (
            <path
              key={s.sample}
              d={'M' + x(s.sample) + ' 40L' + x(s.sent) + ' 112'}
              stroke={s === b.value ? orange : '#426377'}
              strokeWidth={s === b.value ? 1.8 : 1}
              fill="none"
            />
          ))}
        {reference.events
          .filter((v) => v.sent <= 200)
          .map((s) => (
            <g key={s.sent}>
              <circle cx={x(s.sample)} cy={40} fill={muted} r="2.5" />
              <circle
                cx={x(s.sent)}
                cy={81}
                fill={blue}
                r={s === a.value ? 5 : 3}
              />
            </g>
          ))}
        {gated.events
          .filter((v) => v.sent <= 200)
          .map((s) => (
            <circle
              key={s.sent}
              cx={x(s.sent)}
              cy={112}
              fill={orange}
              r={s === b.value ? 5 : 3}
            />
          ))}
        {[
          [a, 81, blue],
          [b, 112, orange],
        ].map(([row, y, color]) => {
          const point = (row as Reading).value
          return point ? (
            <path
              key={String(y)}
              d={'M' + x(point.sent) + ' ' + y + 'L' + x(time) + ' 153'}
              stroke={String(color)}
              strokeWidth="2"
              strokeDasharray="3 2"
              fill="none"
            />
          ) : null
        })}
        {reference.reads.slice(0, 5).map((s) => (
          <rect
            key={s.instant}
            x={x(s.instant) - 4}
            y="149"
            width="8"
            height="8"
            fill={s.instant === time ? paper : '#597285'}
          />
        ))}
        <text x={350} y={181} fill={muted} textAnchor="end">
          仿真时刻 / ms
        </text>
      </svg>
      <Slider
        label="发令时刻"
        value={time}
        min={0}
        max={200}
        step={50}
        set={setTime}
        unit="ms"
      />
      <div className="st-read" role="status">
        <div>
          <span>通道</span>
          <span>采样</span>
          <span>发布</span>
          <span>年龄</span>
        </div>
        <ClockRow name="直发" row={a} />
        <ClockRow name="随帧" row={b} />
      </div>
      <div className="st-copy">
        {!a.value
          ? '启动时没有前一条观测。先发令的控制器需要定义无样本时的处理方式。'
          : a.age !== b.age
            ? '两路读到不同样本。直发通道立即发布，随帧通道只在画面刷新时发布最新的未发样本。'
            : '这次读到了相同样本。换一个发令时刻或帧率，再比较整秒的发布次数。'}
        在 [0, 1 s) 内动力学触发 {steps} 次，控制器读取 {reference.reads.length}{' '}
        次。直发通道发布 {reference.events.length} 次，随帧通道发布{' '}
        {gated.events.length} 次。
      </div>
      <details className="st-sources">
        <summary>检查全部 20 次读取</summary>
        <p>
          图上只显示前 200
          ms。控制器读取当时已经发布的最新样本。同刻先发令时，本刻发布的样本要等下次才能读到。两通道共用测量时刻，跳过的样本不会补发。画面时刻按整秒的有理分数比较，显示时才舍入。
        </p>
        <a
          download={
            'clock-' + hz + 'hz-' + (first ? 'publish' : 'control') + '.csv'
          }
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)}
        >
          <ArrowDownToLine size={15} />
          导出两条通道 · CSV
        </a>
      </details>
    </Plate>
  )
}
export function SimulationCheck() {
  return (
    <>
      <h2>装配模型时需要交接哪些文件？</h2>
      <p>
        Level 1 描述模型和仿真环境。Level 2
        关注怎样实例化模型、设置参数、连接端口并安排调度。给同一组组件换一份启动配置，仍有可能改变读数。下面只改发布时机和先后顺序，观察一份合成时序。
      </p>
      <ScheduleCheck />
      <div className="st-refs">
        {simulationPlatform.map((r, i) => (
          <a key={r.url} href={r.url} target="_blank" rel="noreferrer">
            Level {i + 1} · {r.name} <ArrowUpRight size={14} />
          </a>
        ))}
        <a href="#/intelligence?view=sources&source=ecss">
          核对 ECSS 的版本替代记录 <ArrowUpRight size={14} />
        </a>
      </div>
      <p className="reader-footnote">
        两项标准的公开说明发布于 2025 年 8 月 5
        日。此处演示一种调度选择，未对仿真平台做符合性认证。
      </p>
    </>
  )
}
