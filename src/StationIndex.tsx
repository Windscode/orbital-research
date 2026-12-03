import { useEffect, useRef, useState } from 'react'
import {
  Aperture,
  BookOpen,
  Boxes,
  Compass,
  FlaskConical,
  FolderSearch,
  Home,
  Library,
  Network,
  Orbit,
  Radio,
  Wrench,
  X,
} from 'lucide-react'
import { assetUrl } from './assetUrl'

const destinations = [
  {
    title: '知识图谱',
    href: 'knowledge?view=graph',
    icon: Network,
    photo: '/images/editorial-v23/goldstone-dss14.webp',
    caption: '金石深空通信站 DSS-14 / NASA、JPL-Caltech',
  },
  {
    title: '知识与方法',
    href: 'knowledge',
    icon: BookOpen,
    photo: '/images/editorial-v23/hubble-release.webp',
    caption: 'STS-125 释放哈勃 / NASA',
  },
  {
    title: '工具目录',
    href: 'resources',
    icon: Wrench,
    photo: '/images/instruments/mro-groundtrack.webp',
    caption: 'MRO 星下轨迹 / JPL Horizons、NAIF、USGS',
  },
  {
    title: '情报来源库',
    href: 'intelligence?view=sources',
    icon: Library,
    photo: '/images/editorial-v23/goldstone-dss14.webp',
    caption: '金石综合站 / NASA、JPL-Caltech',
  },
  {
    title: '研究情报',
    href: 'intelligence',
    icon: Radio,
    photo: '/images/editorial-v23/hera-maxwell.webp',
    caption: 'Hera 整星电磁兼容试验 / © ESA、Max Alexander',
  },
  {
    title: '飞行器档案',
    href: 'vehicles',
    icon: Orbit,
    photo: '/images/model-turns-v25/cassini-face.webp',
    caption: '卡西尼组合体 / NASA 原模投影',
  },
  {
    title: '影像图鉴',
    href: 'images',
    icon: Aperture,
    photo: '/images/editorial-v23/hera-didymos.webp',
    caption: 'Hera AFC，2026-11-07 / © ESA',
  },
  {
    title: '轨道实验室',
    href: 'lab',
    icon: FlaskConical,
    photo: '/images/instruments/mro-groundtrack.webp',
    caption: '火星固连坐标系中的轨迹 / 本站依据 JPL 星历绘制',
  },
  {
    title: '研究专题',
    href: 'research',
    icon: FolderSearch,
    photo: '/images/instruments/landsat-delta.webp',
    caption: '珠江口 Landsat 7 ETM+ / USGS 数据、本站合成',
  },
  {
    title: 'AerospaceSimUE',
    href: 'project',
    icon: Boxes,
    photo: '/data/project-swing/specimen.webp',
    caption: '对照试验的摆架与试件 / Gabl 等，University of Edinburgh',
  },
]
export default function StationIndex({
  close,
  returnFocus,
}: {
  close: () => void
  returnFocus: HTMLElement | null
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [page, query] = location.hash.slice(2).split('?')
  const values = new URLSearchParams(query)
  const specific = destinations.findIndex((item) => {
    const [section, parameters] = item.href.split('?')
    return (
      section === page &&
      !!parameters &&
      Array.from(new URLSearchParams(parameters)).every(([k, v]) => values.get(k) === v)
    )
  })
  const initial = specific >= 0 ? specific : destinations.findIndex((item) => item.href === page)
  const [picked, setPicked] = useState(Math.max(0, initial)),
    active = destinations[picked]
  useEffect(() => {
    dialog.current?.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = old
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
    }
  }, [returnFocus])
  return (
    <dialog
      ref={dialog}
      id="station-index"
      className="station-index"
      aria-labelledby="station-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="station-panel">
        <header>
          <div>
            <Compass size={21} />
            <h2 id="station-title">站点索引</h2>
          </div>
          <button aria-label="关闭导航" onClick={close} autoFocus>
            <X size={20} />
          </button>
        </header>
        <div className="station-layout">
          <nav aria-label="站点分区">
            {[
              ['查阅资料', 0, 4],
              ['任务档案', 4, 7],
              ['研究工作', 7, 10],
            ].map(([label, start, end]) => (
              <section key={label}>
                <h3>{label}</h3>
                {destinations.slice(Number(start), Number(end)).map((item, j) => {
                  const idx = Number(start) + j,
                    Icon = item.icon
                  return (
                    <a
                      key={item.href}
                      href={'#/' + item.href}
                      aria-current={initial === idx ? 'page' : undefined}
                      className={picked === idx ? 'station-active' : ''}
                      onPointerEnter={() => setPicked(idx)}
                      onFocus={() => setPicked(idx)}
                      onClick={close}
                    >
                      <Icon size={18} />
                      {item.title}
                    </a>
                  )
                })}
              </section>
            ))}
          </nav>
          <figure>
            <img src={assetUrl(active.photo)} alt={active.caption} />
            <figcaption>
              <b>{active.title}</b>
              <span>{active.caption}</span>
            </figcaption>
          </figure>
        </div>
        <footer>
          <a href="#/home" onClick={close}>
            <Home size={16} /> 研究站首页
          </a>
        </footer>
      </div>
    </dialog>
  )
}
