import { LandingMap } from './LandingMap'
import type { View } from './view'
import { ArrowUpRight, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import type { SkyData } from './geometry'
import type { Change } from './SkyFigure'
import { baseline } from './view'

export const documents = [
  ['站址与星历', '/data/eclipse/skies.json'],
  ['着陆区与像素', '/data/eclipse/landing.json'],
  ['独立检查点', '/data/eclipse/checks.json'],
  ['短时见光检查', '/data/eclipse/contact-exposure.json'],
  ['Horizons 差值', '/data/eclipse/horizons.json'],
  ['Python 复算', '/repro/lunar_eclipse.py'],
]
export function Files() {
  return (
    <div className="le-files">
      {documents.map(([title, url]) => (
        <a key={title} href={assetUrl(url)} download>
          <Download size={15} />
          {title}
        </a>
      ))}
    </div>
  )
}
export function Evidence({
  d,
  v,
  change,
}: {
  d: SkyData
  v: View
  change: Change
}) {
  function jump() {
    change({ ...baseline, t: 30600, zoom: 'pair' })
    const target = document.getElementById('le-bench')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }
  return (
    <section className="le-evidence">
      <LandingMap v={v} change={change}>
        <h4>11 天后，为什么会有一道亮环？</h4>
        <p>
          3 月 14
          日，地球上的观测者看见月全食。从月球危海看去，地球正好从太阳前方经过。
        </p>
        <p>
          <a href="https://fireflyspace.com/news/blue-ghost-mission-1-live-updates/">
            Firefly 的影像说明
          </a>
          把「钻石环」照片记在当地夏令时约凌晨 3:30，换成 UTC 约
          08:30。按本站无大气模型，这时还有约 4 分 24 秒才生光。
        </p>
        <p>
          空气改变了光路，太阳外层也会发光。这里仅计算光球直射，舍去折射、散射、日冕、镜头眩光与曝光响应。照片说明中的约时无法校正接触时刻，也不能用这段差值反演大气厚度。
        </p>
        <div className="le-inline-links">
          <button onClick={jump}>
            检查 08:30 的几何位置 <ArrowUpRight size={15} />
          </button>
          <a href="https://www.nasa.gov/blogs/missions/2025/03/14/nasa-science-data-received-blue-ghost-captures-eclipse-from-moon/">
            NASA 的任务记录 <ArrowUpRight size={15} />
          </a>
        </div>
      </LandingMap>
      <div className="le-methods">
        <header>
          <small>02 / AEROSPACESIMUE</small>
          <h3>怎样把一条视线变成一次曝光</h3>
          <p>
            我在仿真工程里把太阳当作有面积、有亮度分布的光源。一个方向越过地球边缘，还要通过地形和光阑检查才能计入接收功率。曝光则要沿时间累加。
          </p>
          <p>
            这次只读核对了光学实现、上层调用与输入检查。网页以公开输入重写了算例，省去月面地形求交，另做高密度积分与独立对照。没有运行私有工程。两孔的尺寸和仪器指向均为实验设定。
          </p>
          <a href="#/project?section=architecture-study&stage=time">
            回到工程里的时间推进 <ArrowUpRight size={16} />
          </a>
        </header>
        <div>
          <details open>
            <summary>01　星历、坐标与地球轮廓</summary>
            <p>
              固定月面站址，采用{' '}
              <a href="https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/satellites/moon_de440_250416.tf">
                MOON_ME_DE440_ME421
              </a>
              。利用 DE440s 与月球姿态核，按接收时刻用{' '}
              <a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkcpo_c.html">
                SPKCPO
              </a>{' '}
              计算地球和太阳中心。「光时与恒星光行差」使用 CN+S，「几何位置」取
              NONE。
            </p>
            <p>
              日面上方沿测站天顶投影，向右是方位角增大的方向。月心比较沿用同一基底。太阳半径取{' '}
              <a href="https://doi.org/10.3847/0004-6256/152/2/41">
                IAU 标称值
              </a>{' '}
              695,700 km。地球取{' '}
              <a href="https://earth-info.nga.mil/?action=wgs84&dir=wgs84">
                WGS 84
              </a>{' '}
              的赤道半径 6,378.137 km、扁率倒数
              298.257223563。两种球体分别取赤道、极半径。
            </p>
            <p>
              以天球中间极确定椭球短轴，求每条入射线与椭球的交点。数值模型只给中心做星历改正，忽略盘内不同光程、相对论光偏折、瞬时极移、月面局部起伏和相机架高。图上的细线标示几何轮廓。
            </p>
          </details>
          <details>
            <summary>02　可见面积和可见光能</summary>
            <p>
              曲线的虚线按日面正投影面积加权。能量还取决于每个位置有多亮。设视线与太阳中心方向夹角为
              ρ，太阳视半径为 α，则 μ² = 1 − (sin ρ / sin α)²。相对亮度 I / I₀ =
              μᵖ，在日面边缘逐渐减小。
            </p>
            <p>
              指数取{' '}
              <a href="https://www.physics.hmc.edu/faculty/esin/a101/labs/limbdark.pdf#page=3">
                Hestroffer 与 Magnan（1998）表 2
              </a>{' '}
              的 PS
              栏。按邻近波长近似整段的指数，最外缘拟合和光谱线附近有局限。采用{' '}
              <a href="https://lasp.colorado.edu/lisird/data/tsis1_hsrs_binned_fs/">
                TSIS-1 HSRS V2
              </a>{' '}
              的 1 nm 分箱作为 1 au
              参考，每个通道有各自的归一化。色彩只用来区分通道。
            </p>
            <table>
              <thead>
                <tr>
                  <th>中心波长</th>
                  <th>1 au 辐照度¹</th>
                  <th>临边指数</th>
                </tr>
              </thead>
              <tbody>
                {d.bands.map((b) => (
                  <tr key={b.centerNm}>
                    <td>{b.centerNm} nm</td>
                    <td>
                      {b.ssi.toFixed(5)} ± {b.uncertainty.toFixed(5)}
                    </td>
                    <td>
                      {b.alpha.toFixed(3)}
                      <br />
                      {b.referenceNm} nm
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              ¹ 单位为 W m⁻² nm⁻¹，± 后为光谱原表 SSI_UNC
              列。波段用平顶透过率近似，太阳常数谱按日距平方反比缩放。参考谱无法反映当天的活动区和太阳自转。
            </p>
          </details>
          <details>
            <summary>03　光阑、余弦投影和积分权重</summary>
            <p>
              入孔、后孔半径为 1.2 mm、2.2 mm，间距 L 可调。光线与光轴夹角为
              θ，两孔投影错开 L tan θ。只取圆形交集，再乘 cos
              θ。视图上的圈是小角提示，计算逐条使用真实夹角。
            </p>
            <p>
              固定指向让光轴相对月面不动。跟随太阳则保持光轴相对日心的横纵偏移。显示的光能截至入口处，假设理想透过。要得到像元计数还需滤镜曲线、量子效率、增益和饱和阈值。
            </p>
            <p>
              把时长 Δt 分为 n 个等长子区间，从开门到关门读取 n + 1 次功率。
              辛普森权重依次为 1、4、2、4、…、2、4、1，总和乘 Δt /
              (3n)。上方「曝光 CSV」 已将秒数乘入权重。将各路功率与
              weight_three_s、weight_17_s 或 weight_s 逐行相乘后求和，可复核
              3、17、33 点结果。
            </p>
            <p>
              分段积分用未经取整的接触时刻切开曝光。全食段的直射功率恒为零，其余每段用
              20
              个高斯节点求积，靠近两端取样更密。切开时保持原有指向，不会重新瞄准。
              「分段积分 CSV」列出分段边界、各节点的功率和权重
              weight_s。全食段用中点代表，
              这行的权重等于整段秒数。两份表的采样时刻不同。
            </p>
            <p>
              见光时长只看日面有没有露出，光阑仍可能挡住全部光线。功率图合并两组采样，
              空心圈标出三点法在图内的位置。若见光时长不足四个等距步长，就单独放大这一段。
              图上的最高值取自采样点。
            </p>
          </details>
          <details>
            <summary>04　怎样独立复算</summary>
            <p>
              浏览器在五分钟星历表上取相邻六点插值，计算太阳各圆环可见弧段，按
              32 点高斯公式分段积分。Python
              另将地球椭球缩为单位球求切线，在日面正投影上分条带积分，时间上在接触点分开求积。
              页面显示的偏差是两种数值方法的差别，分段结果也有求积误差。
            </p>
            <p>
              使用{' '}
              <a href="https://ssd-api.jpl.nasa.gov/doc/horizons.html">
                JPL Horizons
              </a>{' '}
              的 DE441 与 LT+S 复查同站址 23 个时刻，日地中心角距最大差约
              0.0011″。两条路线使用同一系列星历，吻合只能约束计算差异。结果保留小数以便对读。
            </p>
            <code>
              python lunar_eclipse.py --out rebuilt --horizons --landing
            </code>
            <p>
              首次运行需下载四个核与光谱。复算着陆区还会读取两份 PDS4 标签和两幅
              LROC 发布图。依赖、散列、查询字段与比对条件均在脚本内。
            </p>
            <code>python lunar_eclipse.py --out rebuilt --contact-checks</code>
            <p>
              第二条命令从缓存离线复核八组曝光，涵盖食既、生光、全暗及只有末段见光的情况。
            </p>
            <a href="https://github.com/Windscode/orbital-research/blob/main/docs/LUNAR_ECLIPSE_V28.md">
              查看原料表与数值检查 <ArrowUpRight size={14} />
            </a>
          </details>
          <Files />
        </div>
      </div>
    </section>
  )
}
