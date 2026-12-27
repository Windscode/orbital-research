import { ArrowDownToLine, ArrowUpRight, Box } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import { fmtKm, type Band, type RingRow } from '../ringSignals'
import { angle, decodeGeometry, sampleAt, timeStamp, type Sample } from './geometry'
import { Projection } from './Projection'
import Diagnostics from './Diagnostics'
import './cassini-geometry.css'

const sources = [
  ['仪器与视场', 'CASSINI/kernels/ik/cas_rss_v03.ti'],
  ['机体坐标系', 'CASSINI/kernels/fk/cas_v43.tf'],
  ['姿态覆盖区间', 'CASSINI/kernels/ck/05122_05127ra.bc.lbl'],
  ['光行时与像差', 'toolkit_docs/C/req/abcorr.html'],
]
const folder = '/data/cassini-rss-geometry/'
const files = [
  ['复算程序 · Python', '/repro/cassini_rss_geometry.py'],
  ['内核清单与校验值', folder + 'profile.json'],
  ['7,129 行几何表', folder + 'samples.bin'],
]
const product = cachedResource(async () => {
  const [meta, rows] = await Promise.all(['profile.json', 'samples.bin'].map(
    file => fetch(assetUrl(folder+file)),
  ))
  if (!meta.ok || !rows.ok) throw Error('Cassini geometry unavailable')
  return decodeGeometry(await meta.json(), await rows.arrayBuffer())
})

function Clock({ sample }: { sample: Sample }) {
  return <ol className="cg-time">
    {[['卡西尼号发射',sample.scet],['穿过环面',sample.ret],['堪培拉接收',sample.ert]].map(
      ([name, us], i) => <li key={name}>
        <span>{i+1}</span>
        <b>{name}</b>
        <time dateTime={`2005-05-03T${timeStamp(Number(us))}Z`}>{timeStamp(Number(us))}</time>
      </li>,
    )}
  </ol>
}

type Props = {
  radius: number
  lo: number
  hi: number
  rows: RingRow[]
  band: Band
  onRadius: (r: number) => void
  onBand: (b: Band) => void
}

export default function CassiniGeometry({ radius, lo, hi, rows, band, onRadius, onBand }: Props) {
  const { data, error, retry } = usePublicData(product)
  if (!data) return <div className="cg-status" role="status">
    {error ? <>观测几何读取或校验失败。<button onClick={retry}>重新读取</button></> : '正在核对发射时刻和飞行姿态…'}
  </div>
  const sample = sampleAt(data, radius)
  const { boresights: axes, extrema } = data.meta
  const light = sample.lightTime
  return <div className="cg-observatory">
    <div className="cg-body">
      <div className="cg-left">
        <div className="cg-source-line"><b>2005-05-03 · UTC</b><span>归档时刻　/　REV 007</span></div>
        <Projection sample={sample} rows={rows}/>
        <Clock sample={sample}/>
        <p>固定在穿环时刻的土星中心，斜看赤道面。环带明暗沿整圈重复一条 X 波段测线，越亮表示衰减越大。飞船图标已放大，箭头指向画外的地球。</p>
      </div>
      <Diagnostics {...{data, sample, band, lo, hi, onBand}} />
      <label className="cg-scrub">
        <span>跟随半径</span>
        <input aria-label="重算穿环几何的归档半径，单位千米"
          type="range" min={lo} max={hi} step={10} value={radius}
          onChange={e => onRadius(Number(e.currentTarget.value))}/>
        <output>{fmtKm(radius)} km</output>
      </label>
    </div>
    <dl className="cg-readings">
      <div><dt>发射到穿环</dt><dd>{sample.ringTime.toFixed(6)} s</dd></div>
      <div><dt>发射到地面站</dt><dd>{light.toFixed(3)} s</dd></div>
      <div><dt>交点半径 · PCK 11</dt><dd>{sample.computedKm.toLocaleString('zh-CN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} km</dd></div>
      <div><dt>与归档半径之差</dt><dd>+{sample.offsetM.toFixed(1)} m</dd></div>
    </dl>
    <div className="cg-story">
      <p>电波从发射到穿环用时不到一秒，抵达地球约需 {Math.floor(light/60)} 分钟。若此刻转用机上的 ISS 窄角相机，它的光轴和对地瞄准方向相差 {angle(sample.aim,axes.NAC.axis).toFixed(3)}°。两套仪器朝向不同。</p>
      <a href="#/vehicles?model=cassini&part=antenna"><Box size={17}/>在模型上找天线和相机</a>
    </div>
    <details className="cg-notes">
      <summary>如何从发射时刻重算交点</summary>
      <div>
        <p>上图三个 UTC 时刻取自 PDS 原表第 12、11、10 列。以第 12 列为起点，先算电波到达时 DSS-43 将在哪里，再求射线与移动的土星赤道面相交的位置。投影和四项读数用 SPICE 的 pck00011.tpc 复算，时间间隔按星历时计。</p>
        <p>求交用 J2000 中的 XCN 传播方向。对地瞄准还要计入飞船运动造成的恒星像差，用 XCN+S 转入机体系 CASSINI_SC_COORD。当前瞄准单位向量为 <code>({sample.aim.map(v => v.toFixed(8)).join(', ')})</code>。</p>
        <p>NAIF 为兼容上行软件，把默认 X 波段设成与 Ka 相同。这里用 −82186（XBAND_TRUE）定义的 X 波束轴和 −82182 的 S 波束轴。夹角只反映几何关系，仪器文件中的视场半角不能直接换算成接收功率。</p>
        <p>基准计算与原表第 1 列相差 +{extrema.offsetM[0].toFixed(1)} 至 +{extrema.offsetM[1].toFixed(1)} 米。切换到“半径差值”里的 Fit 7，只把北极方向换成标签所列的 French 等人 2017 年拟合结果。此时重算半径比原表第 1、2 列之和大 {extrema.fit7MinusPoleCorrectedM[0].toFixed(2)} 至 {extrema.fit7MinusPoleCorrectedM[1].toFixed(2)} 米。两种方案都未套用第 3 列的沿轨计时修正，当前该列为 +{sample.timingM.toFixed(3)} 米。</p>
        <p>星历与极轴取法会影响结果。计算以直线传播近似，未计引力弯曲、等离子体折射或衍射重建。显示的小数位不代表定位精度，剖面径向分辨率仍约 10 km。</p>
        <p>将本页的 X、S 两张原始 TAB 表和复算程序放到同一目录，按程序开头的说明安装依赖。第一次复算需另取 10 个 NAIF 内核，共约 22 MiB。</p>
      </div>
      <div className="cg-links">
        <a href="https://www.sciencedirect.com/science/article/abs/pii/S0019103516307060" target="_blank" rel="noreferrer">极轴拟合论文 <ArrowUpRight size={13}/></a>
        {files.map(([label, path]) => <a key={path} href={assetUrl(path)} download>
          <ArrowDownToLine size={14}/> {label}
        </a>)}
      </div>
      <div className="cg-links">
        {sources.map(([label, path]) => <a key={path} href={'https://naif.jpl.nasa.gov/pub/naif/'+path}
          target="_blank" rel="noreferrer">{label} <ArrowUpRight size={13}/></a>)}
      </div>
    </details>
  </div>
}
