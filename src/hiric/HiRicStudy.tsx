import { useEffect, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, ChevronDown, Copy, Download, RotateCcw } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { onAddress } from '../research/routes'
import { usePublicData } from '../usePublicData'
import {
  address,
  csv,
  defaultView,
  epochs,
  observe,
  readAddress,
  settingsAudit,
  validate,
  type Geometry,
  type View,
} from './geometry'
import { Baseline, day, fmt, plus, Workbench, type Context } from './Workbench'
import './hiric.css'

const json = '/data/hiric/geometry.json'
const model = '#/vehicles?model=tianwen-1&part=hiric-fpa'
const material = cachedResource<Geometry>(async () => {
  const response = await fetch(assetUrl(json))
  if (!response.ok) throw Error('HiRIC ' + response.status)
  return validate(await response.json())
})
const article = 'https://arxiv.org/html/2603.10350v3'
const cnsa = 'https://www.cnsa.gov.cn/n6758823/n6758838/c10715343/content.html'
const nao = 'https://www.bao.ac.cn/news/gd/202605/t20260519_8205065.html'
const jpl = 'https://ssd.jpl.nasa.gov/horizons/manual.html'
const team = 'https://space.ustc.edu.cn/dreams/tw1_momag/'

function Cite({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

function download({ e, v }: Context) {
  const blob = new Blob([csv(e, v)], { type: 'text/csv;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.download =
    'HiRIC-geometry-2025' + v.epoch + '-' + v.observer + '-t' + v.offset + '-' + v.span + 's.csv'
  a.href = href
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 1500)
}

type Setting = 'time' | 'light' | 'plane'
function Options({ g }: { g: Geometry }) {
  const [test, set] = useState<Setting>('time')
  const a = settingsAudit(g)
  const pair = a[test]
  return (
    <details className="hi-note hi-options">
      <summary>
        Horizons 参数试验 · 什么会看起来像视差？
        <ChevronDown />
      </summary>
      <div>
        <p>
          固定在 2025 年 10 月 3 日 05:47:00 UTC，从火星中心看彗星。每次只改一个条件，独立于上方的试算。
        </p>
        <label>
          更改一项
          <select value={test} onChange={(e) => set(e.target.value as Setting)}>
            <option value="time">把 UTC 数字当作 TDB</option>
            <option value="light">省略单程光行时</option>
            <option value="plane">把黄道分量当作赤道分量</option>
          </select>
        </label>
        <div className="hi-options-measure" aria-live="polite" aria-atomic="true">
          {test !== 'plane' && (
            <svg aria-hidden="true" viewBox="0 0 228 210">
              <rect width="228" height="210" rx="4" fill="#0d2130" />
              <g stroke="#456173" strokeWidth="1" fill="none">
                <circle cx="114" cy="104" r="80" strokeDasharray="3 4" />
                <circle cx="114" cy="104" r="40" strokeDasharray="3 4" />
                <path d="M24 104H204M114 18V190" />
              </g>
              <g fontSize="11" fill="#c1d3dd">
                <text x="109" y="15">
                  北
                </text>
                <text x="7" y="108">
                  东
                </text>
                <text x="10" y="198">
                  外圈 50″
                </text>
                <text x="124" y="14" fill="#ffb372">
                  ● 参数偏差
                </text>
                <text x="124" y="198" fill="#99d7ee">
                  ◆ 轨道器视差
                </text>
              </g>
              {([test, 'spacecraft'] as const).map((id) => {
                const [east, north] = a.vectors[id]
                const x = 114 - 1.6 * east,
                  y = 104 - 1.6 * north
                return (
                  <g key={id} color={id === 'spacecraft' ? '#99d7ee' : '#ffb372'}>
                    <line x1="114" y1="104" x2={x} y2={y} stroke="currentColor" strokeWidth="2" />
                    {id === 'spacecraft' ? (
                      <path d={`M${x} ${y - 6}l6 6 -6 6 -6 -6Z`} fill="currentColor" />
                    ) : (
                      <circle cx={x} cy={y} r="4.4" fill="currentColor" />
                    )}
                  </g>
                )
              })}
              <circle cx="114" cy="104" r="3" fill="white" />
            </svg>
          )}
          <div>
            <h3>
              方向偏差 {test === 'plane' ? fmt(pair.arcsec / 3600, 4) + '°' : fmt(pair.arcsec, 3) + '″'}
            </h3>
            <p>
              {test === 'time' ? (
                <>
                  矢量表默认用 TDB。把同一组钟面数字原样传入，相当于提前 {fmt(a.earlierSeconds, 3)}{' '}
                  秒。这里把火星和彗星一起移到新时刻，重新求光行时。以 UTC 查询本例需指定{' '}
                  <code>TIME_TYPE=UT</code>。
                </>
              ) : test === 'light' ? (
                <>
                  取 <code>VEC_CORR=NONE</code> 的两条同刻位置，直接相减可得几何连线。要与观测者表第 1
                  项比较，应改用彗星早 {fmt(a.delay, 3)} 秒的发光位置，并保留接收时刻的火星位置。
                </>
              ) : (
                <>
                  这次两边都使用同刻几何连线。矢量表虽指定
                  ICRF，参考面仍默认是黄道面。误把黄道分量直接读作赤道分量，偏差远超辅助相机约 0.28°
                  的视场。指定 <code>REF_PLANE=FRAME</code> 可用赤道分量。
                </>
              )}
            </p>
            <p>
              赤经、赤纬依次为
              <br />
              基准　{fmt(pair.correct.ra, 6)}°，{fmt(pair.correct.dec, 6)}°<br />
              误用　{fmt(pair.wrong.ra, 6)}°，{fmt(pair.wrong.dec, 6)}°
            </p>
            {test !== 'plane' && (
              <p>
                图心取火星中心所见方向，东向左、北向上。参数偏差的东、北分量为{' '}
                {plus(a.vectors[test][0], 2)}″、{plus(a.vectors[test][1], 2)}″。天问一号视差为{' '}
                {fmt(a.parallax, 3)}″，分量为 {plus(a.vectors.spacecraft[0], 2)}″、
                {plus(a.vectors.spacecraft[1], 2)}″。
              </p>
            )}
          </div>
        </div>
        <p>
          由同一套 JPL#55 矢量在本地换算。查看{' '}
          <Cite url="https://ssd-api.jpl.nasa.gov/doc/horizons.html">API 参数表</Cite>、
          <Cite url="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/time.html">
            NAIF 时标说明
          </Cite>
          与<a href="#/resources?read=resource%2Fjpl-horizons">Horizons 工具档案</a>。复算脚本的{' '}
          <code>--urls</code> 列出原查询参数。
        </p>
      </div>
    </details>
  )
}

function GroundTruth({ g, ctx }: { g: Geometry; ctx: Context }) {
  const { r, v, e } = ctx
  return (
    <section className="hi-checks">
      <div className="hi-section-title">
        <h2>三次观测能核对到哪一步？</h2>
        <a href={model}>
          看辅助相机所在的焦面 <ArrowUpRight />
        </a>
      </div>
      <div className="hi-facts">
        <div>
          <h3>相机记录了 57 帧</h3>
          <p>
            任鑫等报告，高分辨率相机 HiRIC 的辅助 CMOS 每次以固定指向连续拍摄 30 秒，得到 19
            帧。三次成像都能辨认出彗星。探测器为 512 × 512 像元，标称视场约
            0.28°。这里用辅助相机的角尺度。
          </p>
        </div>
        <div>
          <h3>单帧内能移动多远</h3>
          <p>
            以 {day(e)} 的试算起点为准，若单帧取最长可设的 1.34 秒，天问一号视角预计移动{' '}
            <b>{fmt(r.spacecraft.single, 3)} px</b>。相机每段收到 19
            帧，还需知道各帧实际起止时刻，才能计算各自的拖影。
          </p>
        </div>
        <div>
          <h3>缺少逐帧的标定</h3>
          <p>
            国家航天局发布了 10 月 3
            日的成像与动画。这里未取得三组原始帧、每帧天球坐标解和指向标定，不能定位彗星所在的行列或测量亮度。图上的格网是按天球方向绘制的。
          </p>
        </div>
      </div>
      <h3 className="hi-table-title">固定在表列时刻，比较距离和角度</h3>
      <p>每格上行为论文表 1，下行为 JPL 的火星中心计算。两者观测位置不同。点选日期可在上方切换轨迹。</p>
      <div className="hi-table-wrap">
        <table className="hi-audit">
          <thead>
            <tr>
              <th>2025 · UTC</th>
              <th>
                日距 <small>au</small>
              </th>
              <th>
                观测距离 <small>au</small>
              </th>
              <th>
                相位角 <small>°</small>
              </th>
              <th>
                轨道面角 <small>°</small>
              </th>
            </tr>
          </thead>
          <tbody>
            {g.epochs.map((d, i) => (
              <tr key={d.utcMinute} className={d === e ? 'hi-picked' : ''}>
                <th>
                  <button
                    aria-pressed={d === e}
                    onClick={() => {
                      ctx.change({ epoch: epochs[i], offset: 0, span: 30 })
                      document.getElementById('hi-top')?.focus({ preventScroll: true })
                      document.getElementById('hi-top')?.scrollIntoView({ block: 'start' })
                    }}
                  >
                    {day(d)} <small>{d.utcMinute.slice(11)}</small>
                  </button>
                </th>
                {[d.horizons.sunAU, d.horizons.marsAU, d.horizons.phase, d.horizons.plane].map(
                  (x, j) => (
                    <td key={j}>
                      {fmt(d.paper[j], j < 2 ? 3 : 1)}
                      <small>{fmt(x, j < 2 ? 5 : 3)}</small>
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        负的轨道面角表示从彗星轨道面的南侧观测。国家航天局给出的 10 月 3 日成像距离约 2,896
        万千米。用天问一号在 05:47:00 UTC 的位置计算约{' '}
        <b>{fmt(g.epochs[2].control.spacecraft.distanceKm / 10000, 2)} 万千米</b>
        。两者在公告所给精度内相符。
      </p>
      <p className="hi-arc">
        <b>临时轨道解 JPL#55</b>　拟合资料覆盖 2025-10-03 至 2026-10-16。9 月 30 日、10 月 1
        日的计算向前外推到了这段时间以外。
      </p>
      <Options g={g} />
      <details className="hi-note">
        <summary>
          时间、坐标系和星历解的限制 <ChevronDown />
        </summary>
        <div>
          <p>
            本次查询返回 JPL#55。解算标记为 2026-Oct-21_09:51:09，响应未标注该字段的时区。117 条观测覆盖
            2025 年 10 月 3 日至 2026 年 10 月 16 日。这是为 JWST 计划 13145 提供的临时解，
            {v.epoch === '1003' ? '当前观测与资料弧起始日同日' : '当前观测早于资料弧起始日'}
            。数值保留的小数位只方便复核。
          </p>
          <p>
            太阳和火星分别采用 DE441、mar099。先按接收时刻把轨道器的火星相对位置转换到国际天球参考架
            ICRF，再从彗星在发光时刻的太阳系质心位置中减去观察者在接收时刻的位置。用这段距离除以光速，迭代更新光行时。
          </p>
          <p>
            这里比较只修正光行时的天体测量方向。平均角速度是两条方向之间的球面角距除以间隔。未加入观测者速度引起的光行差、引力偏折、相机畸变和抖动。JPL
            表中的 Sky_motion 采用视位置，含有额外改正。
          </p>
          <p>
            在 {day(e)} 的表列时刻，独立重算的火星中心方向与 Horizons 第 1 项相差{' '}
            {fmt(e.control.marsCheckArcsec, 6)}″，距离差 {plus(e.control.marsCheckKm * 1000, 2)}{' '}
            m。两次计算共用同一套星历，这只能检查计算是否一致。
          </p>
        </div>
      </details>
      <details className="hi-note">
        <summary>
          观测资料与复算出处 <ChevronDown />
        </summary>
        <div>
          <p>
            <Cite url={cnsa}>国家航天局的观测公告</Cite>发表于 2025 年 11 月 6 日。任鑫等的
            <Cite url={'https://doi.org/' + g.paper}>《天体物理杂志快报》论文</Cite>于 2026 年 5 月 14
            日在线发表。观测分钟、几何、探测器参数与帧数见
            <Cite url={article}>作者开放稿第 3 版表 1 与第 II 节</Cite>。另见
            <Cite url={nao}>中国科学院国家天文台的研究说明</Cite>。
          </p>
          <p>
            感谢<Cite url={team}>中国科学技术大学天问一号 MOMAG 团队</Cite>提供
            <Cite url={team + '?magdata=cal&sr=1&year=2025'}>2025 年 1 Hz 科学数据</Cite>。本次取自{' '}
            {e.file} 中以千米表示的 Position_MSO，仅读取质量位 00 的位置。核对
            <Cite url={team + 'latest.php'}>版本记录</Cite>与定标文献
            {g.calibration.map((doi, i) => (
              <span key={doi}>
                {i ? '、' : ' '}
                <Cite url={'https://doi.org/' + doi}>
                  {['Wang 等，2023', 'Zou 等，2023', 'Wang 等，2024'][i]}
                </Cite>
              </span>
            ))}
            。
          </p>
          <p>
            星历来自 NASA/JPL 太阳系动力学组的 <Cite url={jpl}>Horizons</Cite>
            。脚本可在本地重放已保存的几何，也可读取三份 MOMAG 日表与四份星历响应重建。下载的 CSV
            是试算时刻及两种观察位置的计算结果，含区间终点，行号与相机帧号无关。
          </p>
        </div>
      </details>
      <div className="hi-download">
        <button onClick={() => download(ctx)}>
          <Download /> 导出本次试算 CSV
        </button>
        <a download href={assetUrl(json)}>
          轨道与星历 JSON <Download />
        </a>
        <a download href={assetUrl('/repro/hiric.py')}>
          复算脚本 Python <Download />
        </a>
        <a href="#/research?view=momag">
          查看两星磁场观测 <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}

const active = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'hiric'
function Reader({ g }: { g: Geometry }) {
  const [v, set] = useState(() => readAddress(location.hash))
  const [copied, status] = useState<'' | 'ok' | 'select'>('')
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          set(readAddress(location.hash))
          status('')
        }
      }),
    [],
  )
  const change = (patch: Partial<View>) => {
    if (!active()) return
    const next = { ...v, ...patch }
    history.replaceState(history.state, '', address(next, location.hash))
    status('')
    set(next)
  }
  const e = g.epochs[epochs.indexOf(v.epoch)]
  const ctx = { e, v, change, r: observe(e, v) }
  const link = new URL(address(v), location.href).href
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      status('ok')
    } catch {
      status('select')
    }
  }
  return (
    <>
      <header className="hi-header">
        <div>
          <small>天问一号　 /　HiRIC　·　3I/ATLAS</small>
          <h1>彗星在 30 秒内移动多少像元？</h1>
          <p>用天问一号的轨道位置与 JPL 星历，比较火星中心和轨道器上看到的彗星运动。</p>
        </div>
        <div>
          <a href={model}>
            查看相机 <ArrowUpRight />
          </a>
          <button onClick={copy}>
            {copied === 'ok' ? (
              <>
                <Check />
                已复制
              </>
            ) : (
              <>
                <Copy />
                复制视图
              </>
            )}
          </button>
        </div>
      </header>
      {copied === 'select' && (
        <input
          className="hi-link"
          aria-label="本次试算链接"
          readOnly
          value={link}
          onFocus={(ev) => ev.currentTarget.select()}
        />
      )}
      <section className="hi-date" id="hi-top" tabIndex={-1} aria-label="选择论文中的观测时刻">
        <strong>2025　/　UTC</strong>
        <div role="group" aria-label="三次观测">
          {g.epochs.map((d, i) => (
            <button
              key={d.utcMinute}
              aria-pressed={d === e}
              onClick={() => change({ epoch: epochs[i] })}
            >
              {day(d)} <small>{d.utcMinute.slice(11)}</small>
            </button>
          ))}
        </div>
        <button className="hi-reset" onClick={() => change(defaultView)}>
          <RotateCcw />
          复位
        </button>
      </section>
      <Workbench {...ctx} />
      <Baseline {...ctx} />
      <GroundTruth g={g} ctx={ctx} />
    </>
  )
}

export default function HiRicStudy() {
  const { data, error, retry } = usePublicData(material)
  return (
    <article className="hi-page">
      {data ? (
        <Reader g={data} />
      ) : (
        <p className="hi-wait" role="status">
          {error ? (
            <>
              观测数据读取或核验失败。<button onClick={retry}>重试</button>
            </>
          ) : (
            '正在核对天问一号轨道与星历…'
          )}
        </p>
      )}
    </article>
  )
}
