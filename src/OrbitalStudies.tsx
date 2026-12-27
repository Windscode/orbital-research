import { useMemo, useState, useEffect } from 'react'
import { ArrowDownToLine, ArrowLeftRight } from 'lucide-react'
import OrbitPane, { OrbitNotes } from './OrbitPane'
import { BurnDiagram, CostCurve, DriftChart } from './OrbitStudyCharts'
import { EARTH_RADIUS, orbitElements } from './orbit'
import {
  defaultMission,
  missionState,
  sunSynchronousInclination,
  type MissionOrbit,
} from './orbitMission'
import { Field, Metric, number, save } from './orbitLabUI'
import {
  splitSearch,
  transferPlan,
  transferReport,
  type TransferInput,
} from './orbitTransfer'
import {
  criticalInclination,
  driftReport,
  integrateDrift,
  secularDrift,
  solarDrift,
} from './orbitDrift'

import {
  geo,
  readTransfer,
  transferHash,
  type TransferState,
} from './lab/maneuver'

export function TransferStudy() {
  const [settings, setSettings] = useState(() => readTransfer(location.hash))
  const { task, angle, phase } = settings
  useEffect(() => {
    const sync = () => setSettings(readTransfer(location.hash))
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const update = (data: Partial<TransferState>) => {
    const next = { ...settings, ...data }
    setSettings(next)
    const href = transferHash(
      next,
      new URLSearchParams(location.hash.split('?')[1]),
    )
    if (location.hash !== href) history.replaceState(history.state, '', href)
  }
  const setPhase = (phase: number) => update({ phase })
  const setAngle = (angle: number | null) => update({ angle })
  const { initial, target, plane } = task
  const search = useMemo(() => splitSearch(task), [task])
  const chosen = angle === null ? search.best.angle : Math.min(angle, plane)
  const plan = useMemo(() => transferPlan(task, chosen), [task, chosen])
  const {
    guides,
    config,
    direct,
    descending,
    total,
    strategies,
    first,
    second,
  } = plan
  const elapsed = (guides.coastTime * phase) / 100
  const state = missionState(config, elapsed)
  const change = (
    patch: Partial<TransferInput>,
    split: number | null = angle,
  ) => {
    update({
      task: { ...task, ...patch },
      angle: split === null ? null : Math.min(split, patch.plane ?? plane),
      phase: 0,
    })
  }
  const costs: [string, number][] = [
    ['低轨单独转面', strategies.separateLow],
    ['高轨单独转面', strategies.separateHigh],
    ['转面全在高轨合并', strategies.combinedHigh],
    ['当前分配', total],
  ]
  const maxCost = Math.max(...costs.map(([, v]) => v), 1e-12)
  const label = direct
    ? plane
      ? '等高转面'
      : '同一圆轨道'
    : descending
      ? '降轨转移'
      : '升轨转移'
  return (
    <div className="kepler-bench">
      <header>
        <div>
          <small>霍曼转移 · 速度矢量</small>
          <h2>
            {direct
              ? plane
                ? '同一高度的轨道面变更'
                : '相同圆轨道的速度对照'
              : plane
                ? '两次脉冲怎样分配转面角'
                : descending
                  ? '两次减速，降低轨道'
                  : '两次加速，抬高轨道'}
          </h2>
        </div>
        <div className="kb-tools">
          <button
            onClick={() =>
              change({ initial: 400, target: 800, plane: 0 }, null)
            }
          >
            400 → 800 km
          </button>
          <button onClick={() => change(geo, null)}>LEO → GEO 高度</button>
          <button
            onClick={() =>
              change(
                { initial: target, target: initial },
                angle === null ? null : plane - first.angle,
              )
            }
          >
            <ArrowLeftRight size={15} />
            反向转移
          </button>
          <button
            onClick={() =>
              save(
                transferReport(task, first.angle, phase),
                'orbital-transfer-study.json',
              )
            }
          >
            <ArrowDownToLine size={15} />
            导出变轨 JSON
          </button>
        </div>
      </header>
      <div className="kb-console">
        <OrbitPane
          config={config}
          time={elapsed}
          transfer={guides}
          equator={false}
          vectors={false}
          title={label}
          legend={
            <>
              <span className="kb-mint">初始圆轨道</span>
              <span className="kb-gold">目标圆轨道</span>
              {!direct && <span className="kb-blue">转移弧</span>}
            </>
          }
          extra={
            <p className="kb-detail">
              {direct
                ? '两轨等高，可在共同交线上直接转面。'
                : `转移半长轴 ${number(plan.semiMajorAxis, 1)} km，轨道倾角 ${number(config.inclination, 3)}°。沿交线看可以比较三个轨道面的方向。`}
            </p>
          }
        />
        <aside className="kb-panel">
          <h3>转移条件</h3>
          <Field
            name="初始圆轨道高度"
            value={initial}
            min={200}
            max={target > 36000 ? 36000 : 80000}
            step={10}
            unit="km"
            onChange={(v) => change({ initial: v })}
          />
          <Field
            name="目标圆轨道高度"
            value={target}
            min={200}
            max={initial > 36000 ? 36000 : 80000}
            step={10}
            unit="km"
            onChange={(v) => change({ target: v })}
          />
          <Field
            name="两轨道面夹角 Δi"
            value={plane}
            min={0}
            max={60}
            step={0.1}
            unit="°"
            onChange={(v) => change({ plane: v })}
          />
          {!direct && plane > 0 ? (
            <>
              <Field
                name="首次转面角 δ"
                value={first.angle}
                min={0}
                max={plane}
                step={Math.min(0.01, plane / 100)}
                unit="°"
                onChange={setAngle}
              />
              <div className="kb-tools">
                <button aria-pressed={angle === 0} onClick={() => setAngle(0)}>
                  全部留到末次
                </button>
                <button
                  aria-pressed={angle === plane}
                  onClick={() => setAngle(plane)}
                >
                  全部放在首次
                </button>
                <button
                  aria-pressed={angle === null}
                  onClick={() => setAngle(null)}
                >
                  采用最低值
                </button>
              </div>
              <p className="kb-detail">
                末次转面 {number(second.angle, 3)}°。
                {angle === null
                  ? '当前随高度和夹角重新搜索。'
                  : `比搜索结果多用 ${number(Math.max(0, (total - search.best.total) * 1000), 2)} m/s。`}
              </p>
            </>
          ) : (
            <p className="kb-detail">
              {direct
                ? plane
                  ? '等高转面只需一次脉冲，Δv = 2v sin(Δi/2)。'
                  : '高度和轨道面一致，无需改变轨道。'
                : '两轨共面。增加轨道面夹角后，可分配两次脉冲的转面角。'}
            </p>
          )}
        </aside>
        {!direct && (
          <div className="kb-scrub">
            <button onClick={() => setPhase(0)}>
              01 {descending ? '远' : '近'}地点脉冲
            </button>
            <label>
              <span>
                滑行 {number(elapsed / 60, 1)} /{' '}
                {number(guides.coastTime / 60, 1)} min<b>{Number(phase.toFixed(2))}%</b>
              </span>
              <input
                aria-label="转移弧进度"
                type="range"
                min={0}
                max={100}
                step={0.01}
                value={phase}
                onChange={(e) => setPhase(Number(e.target.value))}
              />
            </label>
            <button onClick={() => setPhase(100)}>
              02 {descending ? '近' : '远'}地点脉冲
            </button>
          </div>
        )}
        <div className="kb-meters">
          <Metric label="总 Δv" value={number(total, 4)} unit="km/s" />
          <Metric
            label="滑行时间"
            value={number(guides.coastTime / 3600, 3)}
            unit="h"
          />
          <Metric
            label="当前高度"
            value={number(state.radius - EARTH_RADIUS, 1)}
            unit="km"
          />
          <Metric
            label={direct ? '机动后速度' : '转移弧速度'}
            value={number(state.speed, 3)}
            unit="km/s"
          />
        </div>
      </div>

      {!direct && plane > 0 && (
        <section className="kb-settings kb-split">
          <div>
            <h3>夹角分配与总 Δv</h3>
            <p>
              橙点是当前分配，绿色菱形标出本次搜索的最低点。拖动下方滑块检查附近的代价变化。
            </p>
            <CostCurve plan={plan} search={search} />
            <input
              aria-label="沿代价曲线调整首次转面角"
              aria-valuetext={number(first.angle, 5) + '°'}
              type="range"
              min={0}
              max={plane}
              step="any"
              value={first.angle}
              onChange={(e) => setAngle(Number(e.target.value))}
            />
            <div className="kb-tools">
              <strong>δ = {number(first.angle, 3)}°</strong>
              <button onClick={() => setAngle(null)}>
                回到最低点 {number(search.best.angle, 3)}°
              </button>
            </div>
          </div>
          <div>
            <h3>同一任务的机动代价</h3>
            <p>
              前两项各追加一次纯转面脉冲。后两项把转面与切向变速合并在同一脉冲中。
            </p>
            <div className="kb-bars">
              {costs.map(([name, cost]) => (
                <div key={name}>
                  <span>
                    {name}
                    <b>{number(cost, 4)} km/s</b>
                  </span>
                  <div>
                    <i style={{ width: `${(100 * cost) / maxCost}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p>
              相对把转面全部并入高轨脉冲，最低点节省{' '}
              <strong>
                {number(
                  Math.max(0, strategies.combinedHigh - search.best.total) *
                    1000,
                )}{' '}
                m/s
              </strong>
              。
            </p>
          </div>
        </section>
      )}
      {total > 0 && (
        <section className="kb-burns">
          <BurnDiagram
            label={
              direct
                ? '交线处直接转面'
                : descending
                  ? '首次 · 远地点减速'
                  : '首次 · 近地点加速'
            }
            burn={first}
          />
          {!direct && (
            <BurnDiagram
              label={descending ? '末次 · 近地点圆化' : '末次 · 远地点圆化'}
              burn={second}
            />
          )}
          <p>
            以每次脉冲前的速度方向为 T，轨道角动量方向为
            N。橙线连接蓝色的机动前速度端点与绿色的机动后速度端点。每张图独立缩放。
          </p>
        </section>
      )}
      <OrbitNotes
        title="搜索范围与脉冲约定"
        sources={[
          [
            '亚利桑那州立大学 · 变速与转面',
            'https://control.asu.edu/Classes/MAE462/462Lecture09.pdf#page=42',
          ],
          [
            'Weber · 分配转面角的算例',
            'https://orbital-mechanics.space/orbital-maneuvers/plane-change-example/',
          ],
        ]}
      >
        固定两条圆轨道，较高轨道放在赤道面。两次瞬时脉冲位于共同交线的相反方向。每次代价取新旧速度矢量之差的模，滑行从首次脉冲后算至末次脉冲前。
        在 0 至 Δi 之间等分 240
        段，再对局部低点做黄金分割搜索。结果仅适用于这组半椭圆转移，未比较三脉冲双椭圆、有限推力或交会相位约束。
      </OrbitNotes>
    </div>
  )
}

type Drift = ReturnType<typeof secularDrift>
const rateText = (value: number | null) =>
  value === null ? '无定义' : number(value, 5)
function DriftCheck({
  config,
  result,
}: {
  config: MissionOrbit
  result: Drift
}) {
  const [coarse, fine] = useMemo(
    () => [integrateDrift(config, 32), integrateDrift(config, 512)],
    [config],
  )
  const residual = (x: number | null, y: number | null) =>
    x === null || y === null
      ? '—'
      : Math.abs(x - y) < 1e-12
        ? '< 10⁻¹²'
        : Math.abs(x - y).toExponential(2)
  const apsidal = result.equatorial ? '近地点经度' : '近地点幅角'
  return (
    <section className="kb-check">
      <div>
        <h3>用一圈摄动加速度复核漂移率</h3>
        <p>
          沿未受扰动的椭圆逐点计算 J₂
          加速度，再求角动量和偏心率矢量的变化。按偏近点角 E 等距取样，以 1 − e
          cos E 加权得到时间平均值。
        </p>
        <p>
          试选高椭圆轨道，观察积分点数增加后绝对差值怎样变化。这里检验一阶平均公式，差值不代表真实卫星的预报误差。
        </p>
      </div>
      <table>
        <caption>漂移率与绝对差值 · °/天</caption>
        <thead>
          <tr>
            <th scope="col">方法</th>
            <th scope="col">升交点赤经</th>
            <th scope="col">{apsidal}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">一阶公式</th>
            <td>{rateText(result.node)}</td>
            <td>{rateText(result.apsidal)}</td>
          </tr>
          {[coarse, fine].map((calc) => (
            <tr key={calc.samples}>
              <th scope="row">{calc.samples} 点积分</th>
              <td>{rateText(calc.node)}</td>
              <td>{rateText(calc.apsidal)}</td>
            </tr>
          ))}
          {[coarse, fine].map((calc) => (
            <tr key={calc.samples}>
              <th scope="row">{calc.samples} 点差值</th>
              <td>{residual(calc.node, result.node)}</td>
              <td>{residual(calc.apsidal, result.apsidal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

const initialJ2: MissionOrbit = {
  ...defaultMission,
  perigee: 700,
  apogee: 700,
  inclination: sunSynchronousInclination(700, 700)!,
  raan: 0,
}

export function PerturbationStudy() {
  const [config, setConfig] = useState(initialJ2)
  const [days, setDays] = useState(30)
  const { perigee, apogee, inclination } = config
  const update = (patch: Partial<MissionOrbit>) =>
    setConfig((c) => ({ ...c, ...patch }))
  const result = useMemo(() => secularDrift(config, days), [config, days])
  const { comparison, node, apsidal, sso, equatorial, circular, separation } =
    result
  const elements = orbitElements(perigee, apogee)
  const apsidalLabel = equatorial ? '近地点经度' : '近地点幅角 ω'
  return (
    <div className="kepler-bench">
      <header>
        <div>
          <small>地球扁率 · 一阶平均</small>
          <h2>轨道面和近地点怎样漂移</h2>
        </div>
        <div className="kb-tools">
          <button onClick={() => setConfig(initialJ2)}>700 km 太阳同步</button>
          <button
            onClick={() =>
              setConfig({
                ...initialJ2,
                perigee: 600,
                apogee: 39700,
                inclination: criticalInclination,
                argPerigee: 270,
              })
            }
          >
            高椭圆 · 临界倾角
          </button>
          <button
            onClick={() =>
              save(driftReport(config, days), 'orbital-j2-study.json')
            }
          >
            <ArrowDownToLine size={15} />
            导出 J₂ JSON
          </button>
        </div>
      </header>
      <div className="kb-console">
        <OrbitPane
          config={config}
          comparison={comparison}
          time={0}
          vectors={false}
          title="轨道形状对照"
          legend={
            <>
              <span className="kb-blue">初始轨道</span>
              <span className="kb-gold">第 {days} 天</span>
              {!circular && <b>两点标示各自近地点</b>}
            </>
          }
          extra={
            <p className="kb-detail">
              {equatorial
                ? '赤道轨道没有独立升交点。'
                : `升交点累计漂移 ${number(node! * days, 2)}°，轨道法向实际相差 ${number(separation, 2)}°。`}
              {circular
                ? '圆轨道上没有独立近地点。'
                : `${apsidalLabel}累计变化 ${number(apsidal! * days, 2)}°。`}
            </p>
          }
        />
        <aside className="kb-panel">
          <header>
            <h3>轨道条件</h3>
            <button
              aria-pressed={!circular}
              onClick={() =>
                update(
                  circular
                    ? { apogee: perigee + 1000, argPerigee: 270 }
                    : { apogee: perigee, argPerigee: 0 },
                )
              }
            >
              {circular ? '改用椭圆轨道' : '按近地点高度圆化'}
            </button>
          </header>
          <Field
            name={circular ? '圆轨道高度' : '近地点高度'}
            value={perigee}
            min={200}
            max={36000}
            step={10}
            unit="km"
            onChange={(v) =>
              update({ perigee: v, apogee: circular ? v : Math.max(apogee, v) })
            }
          />
          {!circular && (
            <Field
              name="远地点高度"
              value={apogee}
              min={perigee}
              max={80000}
              step={10}
              unit="km"
              onChange={(v) => update({ apogee: v })}
            />
          )}
          <Field
            name="轨道倾角"
            value={inclination}
            min={0}
            max={180}
            step={0.1}
            unit="°"
            onChange={(v) => update({ inclination: v })}
          />
          <div className="kb-tools">
            <button onClick={() => update({ inclination: 51.6 })}>
              顺行 51.6°
            </button>
            <button onClick={() => update({ inclination: 90 })}>
              极轨 90°
            </button>
            <button
              onClick={() => update({ inclination: criticalInclination })}
            >
              临界倾角
            </button>
            {sso !== null && (
              <button onClick={() => update({ inclination: sso })}>
                一阶太阳同步角
              </button>
            )}
          </div>
          <p className="kb-detail">
            {sso === null
              ? '这组高度的一阶节点漂移不足以达到太阳同步。'
              : `一阶太阳同步倾角为 ${number(sso, 5)}°。`}
            {node !== null &&
              ` 当前与目标差 ${number(node - solarDrift, 5)}°/天。`}
          </p>
          <Field
            name="漂移时间"
            value={days}
            min={1}
            max={180}
            unit="天"
            onChange={setDays}
          />
        </aside>
        <div className="kb-meters">
          <Metric
            label="升交点赤经漂移 Ω̇"
            value={rateText(node)}
            unit={node === null ? '' : '°/天'}
          />
          <Metric
            label={apsidalLabel + ' 漂移率'}
            value={rateText(apsidal)}
            unit={apsidal === null ? '' : '°/天'}
          />
          <Metric label="轨道法向夹角" value={number(separation, 3)} unit="°" />
          <Metric
            label="当前轨道周期"
            value={number(elements.period / 60, 2)}
            unit="min"
          />
        </div>
      </div>

      <section className="kb-drift">
        <div>
          <h3>累计转角与法向夹角</h3>
          <p>
            升交点和近地点的累计变化保留完整圈数。绿色虚线表示两个时刻的角动量方向夹角，上限为
            180°。
          </p>
          <p>
            {equatorial
              ? circular
                ? '赤道圆轨道的形状和轨道面保持不变，本图只能比较法向夹角。'
                : '没有可辨认的升交点，改用从惯性系正 X 轴向正 Y 轴量取的近地点经度。'
              : '先选 700 km 太阳同步预设，再改成顺行 51.6°。缓慢拖动时长，可以看到节点绕过一圈时，法向夹角重新降到零。'}
          </p>
          <Field
            name="累计曲线时长"
            value={days}
            min={1}
            max={180}
            unit="天"
            onChange={setDays}
          />
        </div>
        <div>
          <DriftChart result={result} inclination={inclination} days={days} />
        </div>
      </section>
      {(!circular || !equatorial) && (
        <DriftCheck config={config} result={result} />
      )}
      <OrbitNotes
        title="一阶平均的适用范围"
        sources={[
          [
            'MIT · J₂ 长期摄动',
            'https://ocw.mit.edu/courses/12-540-principles-of-the-global-positioning-system-spring-2012/2e7e22888dd18714ed32cbd3a592c520_MIT12_540S12_lec5.pdf#page=14',
          ],
          [
            'ESA GODOT · 节点漂移',
            'https://godot.io.esa.int/docs/tutorials2/fundamentals/astro/05-perturbations-and-geometry-utilities.html',
          ],
          [
            'ESA GODOT · 摄动加速度与根数变化',
            'https://godot.io.esa.int/docs/tutorials2/fundamentals/astro/07-gauss-equations-vectors-and-element-rates.html',
          ],
        ]}
      >
        保持半长轴、偏心率和倾角固定，只累积一阶长期项。三维图比较轨道几何，不给出指定日期的卫星位置。
        太阳同步目标取 360° / 365.2422
        天，只匹配平均节点漂移。未计太阳星历、地方时、短周期项、阻力和第三体。
      </OrbitNotes>
    </div>
  )
}
