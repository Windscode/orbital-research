import { memo } from 'react'
import { Download, ArrowUpRight } from 'lucide-react'
import type { FlightRecord } from './roll'
import type { RadarStudy } from './radar'
import { assetUrl } from '../assetUrl'
import { file, remote } from './traceFormat'

const Evidence = memo(function Evidence({
  f,
  study,
}: {
  f: FlightRecord
  study: RadarStudy
}) {
  const { data } = f,
    r = data.radar
  const frames = ['机身', '+X 太阳翼', '−X 太阳翼', '通信天线']
  return (
    <section className="vlr-width vlr-evidence">
      <div className="vlr-section-title">
        <div>
          <span>03 / 数据与边界</span>
          <h2>怎样复核这次翻滚</h2>
        </div>
        <p>
          记录止于这段轨道。信噪比之差不能单独标定天线增益，雷达的亮纹也不能直接确定地下存在冰层。
        </p>
      </div>
      <details className="vlr-method">
        <summary>四个坐标系如何同步？</summary>
        <div>
          <p>
            每列雷达回波沿用 PDS 几何表给出的 UTC。相邻两列的间隔在 0.137 至
            0.149
            秒之间。回放中显示最近一列，点选具体迹号会将时钟移到它的原始时刻。时间轴两端没有雷达记录。
          </p>
          <p>
            以 J2000 中火星中心到 MRO 的几何位置和速度建立局部坐标。Z 向火心，X
            沿速度在当地水平面的投影，Y 按右手系补齐。把向下方向在机身 Y、Z
            轴的分量送入 atan2，得到这里的滚转角。迎面视图中的 +Z
            是机身相机侧的投影。俯仰或偏航时，投影角与滚转角可以不同。
          </p>
          <p>
            机身、正负 X
            翼和高增益天线分开重建。后三级读出相对机身的旋转，应用在结构核给出的轴心。翼偏角指电池面向外法线与机身
            −Y
            方向的夹角。模型表面、天线杆的安装偏移、材质和补光为示意。通信天线轨迹不等于实际收发记录。
          </p>
          <p>
            用 SPICE 的 GFoclt 和火星椭球求太阳完全被遮挡的时段，UTC{' '}
            {data.shadow.full[0].slice(11, 19)} 至{' '}
            {data.shadow.full[1].slice(11, 19)}
            。采用收敛光时修正，不计局部地形和大气折射。进入全食时刻按秒截取显示。
          </p>
          <div className="vlr-table-wrap">
            <table>
              <caption>
                在 {study.count} 个真实迹时刻与 SPICE
                直接读数比较，单位为度。这里检查同一批输入的插值误差。
              </caption>
              <thead>
                <tr>
                  <th>坐标系</th>
                  <th>每秒一次的最大差</th>
                  <th>网页最大差</th>
                  <th>网页均方根</th>
                </tr>
              </thead>
              <tbody>
                {frames.map((label, i) => (
                  <tr key={i}>
                    <th>{label}</th>
                    <td>{r.maxUniformDeg[i].toExponential(3)}</td>
                    <td>{r.maxRotationDeg[i].toExponential(3)}</td>
                    <td>{r.rmsRotationDeg[i].toExponential(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            压缩前保留 CK 第 3
            类姿态记录的时刻，并加半秒网格。以旋转的角距离控制采样点取舍。存为矢量在前、标量在后的单位四元数，浏览器在相邻点间沿短弧球面插值。另在每个整秒过后
            0.25 秒核对，共 {data.betweenCount} 次，四个坐标系中最大差为{' '}
            {Math.max(...data.maxBetweenDeg).toExponential(3)}
            °。这是有限样点的差值，不能给出连续时刻的上界或真实指向精度。
          </p>
          <p>
            以同一时刻的几何位置转入
            IAU_MARS（pck00010），再与归档足迹表比对。火心纬度、东经和轨道器半径的最大绝对差分别为{' '}
            {r.maxAbs[0].toFixed(7)}°、{r.maxAbs[1].toFixed(7)}° 和{' '}
            {r.maxAbs[2].toFixed(2)}{' '}
            m。文献表与归档末迹的纬度范围也有差异。配对和标注沿用归档值，未用另算星历覆盖。
          </p>
        </div>
      </details>
      <details className="vlr-method">
        <summary>从原始文件到屏幕读数</summary>
        <div>
          <ol>
            {study.method.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <ul>
            {study.limits.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p>
            剖面中 {study.profiles.clipped.toLocaleString('en-US')}{' '}
            个显示样点触及量化范围以外，约占{' '}
            {(
              (100 * study.profiles.clipped) /
              study.profiles.totalSamples
            ).toPrecision(3)}
            %。判读表中的峰值、噪声和七格功率另存。CSV 含 PDS 的 1 起始迹号与 0
            起始延迟行，角度用度，时间用 UTC。
          </p>
          <p>
            本地复算需要 Python 3.11 以上及
            NumPy、Pillow、SpiceyPy。首次下载两组原始产品共约 1.3
            GB。先将下方的脚本和雷达来源清单保存到同一空目录，再分别运行。
          </p>
          <code>
            python sharad_vlr.py --cache originals --output radar --verify
            sources.json --csv
          </code>
          <code>
            python mro_roll.py --cache kernels --shape mro-assembly.json
            --output roll.json
          </code>
        </div>
      </details>
      <div className="vlr-download">
        <a href={assetUrl('/repro/sharad_vlr.py')} download>
          <Download size={15} />
          雷达复算脚本
        </a>
        <a href={file('sources.json')} download>
          <Download size={15} />
          雷达来源清单
        </a>
        <a href={assetUrl('/repro/mro_roll.py')} download>
          <Download size={15} />
          姿态重建脚本
        </a>
        <a href={file('roll.json')} download>
          <Download size={15} />
          四元数与核文件清单
        </a>
      </div>
      <details className="vlr-method">
        <summary>任务产品、论文与处理说明</summary>
        <div className="vlr-links">
          {[
            ...study.sources,
            { url: remote.frame, title: 'JPL NAIF · MRO 坐标系定义 v17' },
            {
              url: 'https://naif.jpl.nasa.gov/pub/naif/MRO/kernels/spk/mro_struct_v11.cmt',
              title: 'JPL NAIF · 结构坐标与质心偏移',
            },
            {
              url: 'https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/ck.html',
              title: 'NAIF · CK 时间标记与插值',
            },
            {
              url: 'https://www.jpl.nasa.gov/news/nasa-mars-orbiter-learns-new-moves-after-nearly-20-years-in-space/',
              title: 'NASA / JPL · 第一次超大角度翻滚',
            },
          ].map((a) => (
            <a key={a.url} href={a.url} target="_blank" rel="noreferrer">
              {a.title}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
      </details>
      <nav className="vlr-related" aria-label="延伸研究">
        <a href="#/vehicles?model=mro&part=sharad">
          看十米天线的安装位置 <ArrowUpRight size={15} />
        </a>
        <a href="#/research?view=data">
          复核 MRO 导航星历 <ArrowUpRight size={15} />
        </a>
        <a href="#/lab?experiment=themis">
          从热红外观察火星台地 <ArrowUpRight size={15} />
        </a>
      </nav>
    </section>
  )
})
export default Evidence
