import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Copy,
  Check,
  ChevronDown,
  Download,
} from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { usePublicData } from '../usePublicData'
import { onAddress, readView } from '../research/routes'
import { disrBands, type DisrTriplet } from './disr'
import { disrTriplets } from './disrSource'
import { attitude, tiltMark, early } from './disrProjection'
import {
  readDisr,
  disrAddress,
  updateDisr,
  type View,
  type Bindings,
} from './disrView'
import { DisrPhotos, Column, tint } from './DisrPhoto'
import { DisrMap } from './DisrMap'
import {
  PixelGeometry,
  CameraAngles,
  SolutionComparison,
  Calibration,
} from './DisrGeometry'
import './disr.css'

function Notes({ t }: { t: DisrTriplet }) {
  return (
    <details className="di-notes">
      <summary>
        六份原始记录、投影方法与复算文件
        <ChevronDown />
      </summary>
      <div>
        <section>
          <h3>从数字表还原图像</h3>
          <p>
            下降成像与光谱辐射计 DISR 让三个镜头同时照到同一块 CCD
            上的不同区域。点选的数字量 DN
            由机上传来的压缩系数重建，保留了压缩和平场误差。不能直接把它当成辐亮度、颜色或反照率。
          </p>
          <p>
            原表相对看到的场景旋转了 180°。这里翻转两轴，按左上角 (0, 0)
            编号。归档行号和像素列号从 1 开始，像素列不含行号字段。每幅 256
            行，首末两行含坏像素，仅中间 254 行参与投影和分位数计算。
          </p>
          <p>
            两次曝光的高度、方位和时刻都不同。对照时应先看角覆盖，不能将画面明暗变化归因于同一片地表。
          </p>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://spiftp.esac.esa.int/data/SPICE/HUYGENS/misc/documents/DISR_DATA_USERS_GUIDE_3.PDF#page=68"
          >
            数据用户指南 · 第 68 页 <ArrowUpRight />
          </a>
        </section>
        <section>
          <h3>局部球面如何投回镜头</h3>
          <p>
            由 ESA 仪器核的半视场角构造理想针孔视线。以土卫六平均半径 2,574.8 km
            求最近的球面交点。图上以星下点为原点，方位自北顺时针，径向距离取球面弧长。图向右沿舱体
            +Z 的水平投影。
          </p>
          <p>
            反查时，从每个地图格心指回相机，选中覆盖该方向的原像元。全图用最近邻采样，不做混合、去畸变、折射或地形校正。只有径向距离保持不变。模型未定位着陆点，远处即便有几何交点也可能被大气遮蔽。
          </p>
          <p>
            同向标记仅说明两个名义视场的几何关系。镜头的真实配准还需要光学标定、特征匹配和姿态微调。
          </p>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/ik/HUYGENS_DISR_V02.TI"
          >
            ESA 仪器核 <ArrowUpRight />
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/fk/HUYGENS_V02.TF"
          >
            舱体坐标系 <ArrowUpRight />
          </a>
        </section>
        <section>
          <h3>追溯当前曝光 · {t.altitudeKm.toFixed(3)} km</h3>
          {disrBands.map((b) => {
            const f = t.frames[b]
            return (
              <div key={b} className="di-files">
                <strong>
                  {b} #{f.number}
                </strong>
                {[
                  [f.tableUrl, '原表'],
                  [f.labelUrl, '标签'],
                  [f.xmlUrl, 'XML'],
                ].map(([url, n]) => (
                  <a key={n} target="_blank" href={url} rel="noreferrer">
                    {n}
                    <ArrowUpRight />
                  </a>
                ))}
              </div>
            )
          })}
          <p>
            切换页首高度可查另一组。每份二进制文件按 SLI、MRI、HRI
            顺序存放三张数值表，用三个字节存一个小端无符号整数。
          </p>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://spiftp.esac.esa.int/data/SPICE/HUYGENS/misc/documents/DSIR_IMAGING-EKARKOSCHKA.PDF#page=5"
          >
            Karkoschka 等，2007 · 表 1 <ArrowUpRight />
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href={
              'https://atmos.nmsu.edu/data_and_services/atmospheres_data/Huygens/APPENDIX.pdf#page=' +
              early[t.id].page
            }
          >
            姿态附表 · 第 {early[t.id].page} 页 <ArrowUpRight />
          </a>
        </section>
      </div>
      <nav aria-label="惠更斯复算材料">
        {[
          ['/repro/huygens_disr.py', 'Python 复算'],
          ['/data/huygens-disr/index.json', '原始来源与校验码'],
          ['/data/huygens-disr/high.bin', '12.672 km 三帧'],
          ['/data/huygens-disr/near.bin', '5.300 km 三帧'],
        ].map(([url, n]) => (
          <a key={n} href={assetUrl(url)} download>
            <Download />
            {n}
          </a>
        ))}
      </nav>
    </details>
  )
}
function Workbench(props: Bindings) {
  const { t, v } = props
  const p = useMemo(() => attitude(t, v.pose), [t, v.pose])
  const { hit } = tiltMark(t.frames[v.band], p, v.x, v.y)
  return (
    <>
      <div className="di-stage" style={tint(v.band)}>
        <header className="di-ribbon">
          <span>
            <b>DISR</b> {t.startUtc.slice(11, 23)} UTC
          </span>
          <span>曝光 {t.exposureMs} ms</span>
          <span>
            方位 {t.azimuthDeg[0].toFixed(2)}° → {t.azimuthDeg[1].toFixed(2)}°
          </span>
        </header>
        <div className="di-pair">
          <DisrPhotos {...props} p={p} />
          <DisrMap {...props} hit={hit} p={p} />
        </div>
        <PixelGeometry {...props} />
        <div className="di-pair di-instruments">
          <Column {...props} />
          <CameraAngles {...props} />
        </div>
      </div>
      <div className="di-credit">
        <span>ESA / NASA / JPL / University of Arizona · DISR Team</span>
        <a
          target="_blank"
          rel="noreferrer"
          href="https://doi.org/10.17189/rx1a-ek51"
        >
          NASA PDS · Huber, 2024 <ArrowUpRight />
        </a>
      </div>
      <SolutionComparison {...props} />
      <Calibration {...props} />
      <Notes t={t} />
      <footer>
        <a href="#/vehicles?model=huygens&part=disr">
          惠更斯号下降舱 <ArrowUpRight />
        </a>
        <a href="#/research?view=bennu&section=pairs&pair=69&patch=22">
          用纹理匹配贝努照片 <ArrowUpRight />
        </a>
        <a href="#/research?view=rings">
          卡西尼穿环测量 <ArrowUpRight />
        </a>
      </footer>
    </>
  )
}

export default function DisrStudy() {
  const [v, set] = useState(() => readDisr(location.hash))
  const [copied, show] = useState('')
  const { data, error, retry } = usePublicData(disrTriplets[v.pass])
  const t = data?.id === v.pass ? data : null
  const link = new URL(disrAddress(v), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (readView() === 'disr') {
          set(readDisr(location.hash))
          show('')
        }
      }),
    [],
  )
  function change(patch: Partial<View>) {
    const next = t ? updateDisr(t, v, patch) : { ...v, ...patch }
    if (readView() === 'disr')
      history.replaceState(history.state, '', disrAddress(next, location.hash))
    set(next)
    show('')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      show('ok')
    } catch {
      show('link')
    }
  }
  return (
    <article className="di-page">
      <nav className="di-path" aria-label="惠更斯号专题">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <span>Huygens / Titan &nbsp; 2005.01.14</span>
        <button onClick={copy}>
          {copied === 'ok' ? (
            <>
              <Check />
              已复制
            </>
          ) : (
            <>
              <Copy />
              复制当前视图
            </>
          )}
        </button>
      </nav>
      {copied === 'link' && (
        <input
          readOnly
          value={link}
          aria-label="手动复制视图地址"
          onFocus={(e) => e.target.select()}
          className="di-link"
        />
      )}
      <header className="di-title">
        <div>
          <h1>惠更斯号的三扇窗</h1>
          <p>
            在土卫六上空，下降舱的三个镜头同时曝光。哪两幅照片拍到了同一片地面？
          </p>
        </div>
        <nav aria-label="按重建高度选择曝光">
          {(['high', 'near'] as const).map((pass) => (
            <button
              key={pass}
              aria-pressed={v.pass === pass}
              onClick={() => change({ pass })}
            >
              <small>{pass === 'near' ? '11:19:41' : '10:57:16'} UTC</small>
              <b>{pass === 'near' ? '5.300' : '12.672'} km</b>
            </button>
          ))}
        </nav>
      </header>
      {error ? (
        <div className="di-wait" role="alert">
          无法校验这组曝光。<button onClick={retry}>重新读取</button>
        </div>
      ) : t ? (
        <Workbench t={t} v={v} change={change} />
      ) : (
        <p role="status" className="di-wait">
          正在解码同步曝光的三张数字表…
        </p>
      )}
    </article>
  )
}
