import { ArrowUpRight, ChevronDown, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { detector, pointing, project } from './geometry'
import { fmt, type Panel } from './Frame'

function Source({ href, label }: { href: string; label: string }) {
  return (
    <a target="_blank" rel="noreferrer" href={href}>
      {label} <ArrowUpRight />
    </a>
  )
}

export function Evidence({ a, v, fit }: Panel) {
  const f = a.frame,
    s = a.manifest.sources
  const pred = project(a.camera, pointing(f, v.sky))
  const obs = detector(a.camera, ...fit.centre)
  const delta = Math.hypot(obs[0] - pred[0], obs[1] - pred[1])
  const chosen = f.checks.find((c) => c.fraction === v.threshold)!
  return (
    <>
      <section className="pl-context" aria-label="盘心与指向">
        <h2>两种盘心相距 {fmt(delta, 2)} 像素</h2>
        <p>
          把
          {v.sky === 'state'
            ? '常规姿态核'
            : v.sky === 'sky'
              ? '星场校正核'
              : '星场校正核叠加光行差'}
          给出的方向投回探测器，盘心在 （{fmt(pred[0])}，{fmt(pred[1])}）。用 {v.threshold}%
          阈值从亮缘反推，盘心在 （{fmt(obs[0])}，{fmt(obs[1])}
          ）。两者的差还受投影、亮缘起伏和选点方法影响，不能全归给指向误差。
        </p>
      </section>
      <details className="pl-evidence">
        <summary>
          原始记录、计算方法与误差来源
          <ChevronDown />
        </summary>
        <div className="pl-methods">
          <section>
            <h3>从飞行数据回到像元</h3>
            <p>
              飞船存储影像时的时钟值构成文件名，曝光中点另读 SPCSCET 和
              SPCSCLK。这帧的中点时钟为 {f.clock}。两幅图均为 1 × 1 采样。图上保留 FITS
              文件的行序，左上像元中心为（0，0），向右、向下为正。
            </p>
            <p>
              仪器报告的曝光比实际短约 0.6
              毫秒。为逐项核对文件中的坐标，这里沿用归档时刻。按手册将中点提前 0.3
              毫秒重算，两帧的中心距各增加约 4.1 米，预测盘心移动均小于 0.002 像素。
            </p>
            <p>
              校准后的数字量 DN 按 1/16 DN 量化，保留负值。首行 34 个像元被机载记录占用，质量码
              32
              表示缺测。常规显示把负数画为黑底，星场视图对低计数作非线性拉伸。它们都不能直接当成反照率。
            </p>
            <Source href={s[f.file].url} label="原始 FITS · 约 10 MB" />
            <Source href={s[f.stem + '.lblx'].url} label="PDS4 产品标签" />
            <Source
              href="https://doi.org/10.26007/gs9b-yd88"
              label="Weaver · LORRI 冥王星数据集"
            />
            <Source
              href="https://pds-smallbodies.astro.umd.edu/holdings/pds4-nh_lorri:pluto_cal-v1.0/overview.pdf#page=11"
              label="曝光时差与质量码 · 第 11–12 页"
            />
          </section>
          <section>
            <h3>亮缘亮度从哪里算起</h3>
            <p>
              以机体姿态和轨迹定位初始盘心。以太阳投影为零，向两侧各扫
              80°。沿每个方向取样，用局部最低值加上明暗落差的 {v.threshold}%
              定位最外侧下降交点。剔除偏离圆周过远的点，重复收窄搜索范围。
            </p>
            <p>
              先校正镜头畸变，再以角半径求实际半径。像素拟合残差表示各点偏离圆周的程度。它不包括仪器、地形和方法带来的系统误差。未量化的
              FITS 按相同方法得到 {fmt(chosen.fullKm, 4)} km，与网页差{' '}
              {fmt(Math.abs(chosen.fullKm - fit.km) * 1000, 2)} m。
            </p>
            <p>
              Nimmo 等汇总多次观测，给出平均半径 1,188.3 ± 1.6
              km（2σ）。图中的球面预测用这个已知半径。亮缘测量仅用它划定初始搜索范围。
            </p>
            <Source href="https://arxiv.org/abs/1603.00821" label="Nimmo 等 · 表 2、表 4" />
            <Source href={s['nh_lorri_v201.ti'].url} label="相机仪器核 · SIP 畸变项" />
          </section>
          <section>
            <h3>星场核能用在哪些曝光</h3>
            <p>
              姿态核记录机体指向。这里的 FITS 世界坐标 WCS
              与常规姿态核一致。独立的星场核仅覆盖特定曝光。7 月 13 日的 75p 没有对应记录，7 月
              12 日的 72p 首帧有。
            </p>
            <p>
              先用常规指向筛出与 Gaia DR3 亮星唯一对应的 9 个光点。网页从每颗星周围 13 × 13
              个像元重算亮度中心，再比较三组投影。对这幅图，星场核采用星表惯性方向时残差最小。没有用实测星位再次旋转或平移。
            </p>
            <p>
              CN 对冥王星中心的光行时迭代求解。CN+S
              还考虑观测者运动引起的恒星光行差。星表方向另按自行和视差修正，不对恒星运行冥王星的光行时解。
            </p>
            <Source
              href="https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ck/ckinfo.txt"
              label="NAIF · 星场核覆盖与限制"
            />
            <Source href="https://doi.org/10.17189/1520109" label="任务 SPICE 档案" />
            <Source
              href="https://irsa.ipac.caltech.edu/Missions/gaia.html"
              label="ESA/Gaia/DPAC · NASA/IPAC IRSA"
            />
          </section>
        </div>
        <div className="pl-files">
          <a href={assetUrl('/repro/pluto_lorri.py')} download>
            <Download />
            独立复算脚本 · Python
          </a>
          <a href={assetUrl('/data/pluto/index.json')} download>
            <Download />
            来源、版本与校验值
          </a>
          <a href={assetUrl('/data/pluto/' + f.frame + '.bin')} download>
            <Download />
            {f.frame} 计数表 · {(f.bytes / 1e6).toFixed(2)} MB
          </a>
        </div>
      </details>
    </>
  )
}
