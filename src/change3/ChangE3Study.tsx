import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, Copy, Download, RotateCcw } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { onAddress } from '../research/routes'
import { usePublicData } from '../usePublicData'
import { FieldStudy } from './FieldStudy'
import { LightStudy } from './LightStudy'
import { address, dataPath, decode, readState, tableDigest, type State } from './optics'
import './change3.css'

const table = cachedResource(async () => {
  const response = await fetch(assetUrl(dataPath))
  if (!response.ok) throw Error('LUT ' + response.status)
  const bytes = await response.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    if (
      Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('') !==
      tableDigest
    )
      throw Error('LUT data mismatch')
  }
  return decode(JSON.parse(new TextDecoder().decode(bytes)))
})
const links = [
  ['严韦等 · 指向参数与六处坐标，表 1–4', 'https://doi.org/10.13203/j.whugis20150162'],
  ['Qi 等 · 天体测量与在轨标定，表 4', 'https://doi.org/10.1086/683850'],
  ['Qi 等 · 式 9 的勘误，补上 η 坐标', 'https://doi.org/10.1088/1538-3873/128/964/069201'],
  ['Høg 等 · 第谷二号星表，CDS I/259', 'https://cdsarc.cds.unistra.fr/viz-bin/cat/I/259'],
  [
    'NASA PDS · DE421 星历、月固系与时标',
    'https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/',
  ],
  ['Wang 等 · 光路图、标准星与仪器星等', 'https://arxiv.org/pdf/1412.3870'],
  ['Meng 等 · 杂散光处理、平场与孔径', 'https://arxiv.org/pdf/1505.07951'],
  ['Wang 等 · 前 18 个月的零点变化', 'https://arxiv.org/pdf/1510.01435'],
]
function Evidence() {
  return (
    <section className="ce3-evidence">
      <small>资料与复核　/　LUT</small>
      <h2>哪些数字来自月面？</h2>
      <div className="ce3-source">
        <div>
          <p>
            星位来自一帧带 UTC
            的像面量测。测光来自七颗标准星的多次观测，日期、仪器星等和误差都取自论文。这两批观测各有用途，不能把一帧的指向或曝光时间套给其他观测。
          </p>
          <p>
            感谢嫦娥三号月基光学望远镜团队和法国斯特拉斯堡天文数据中心的 VizieR
            星表服务。本站根据论文数值重算并绘图。数字保留到足以排查差异的位数，测量精度见原文。
          </p>
          <p>
            <a href="https://nao.cas.cn/news/zh/201504/t20150429_6415210.html">
              国家天文台的数据发布公告
            </a>
            涵盖望远镜二级科学产品。获取和使用条件以
            <a href="https://moon.bao.ac.cn/">探月工程发布平台</a>
            为准。本站未取得这批二级影像，图中的点和位移均由数值计算绘出。
          </p>
          <div className="ce3-files">
            <a download href={assetUrl('/repro/change3_lut.py')}>
              <Download />
              Python 复算脚本
            </a>
            <a download href={assetUrl(dataPath)}>
              <Download />
              复算表 · 6.2 kB
            </a>
          </div>
          <code>SHA-256　{tableDigest}</code>
        </div>
        <div className="ce3-links">
          {links.map(([label, href]) => (
            <a key={href} href={href}>
              {label}
              <ArrowUpRight />
            </a>
          ))}
        </div>
      </div>
      <div className="ce3-next">
        <a href="#/vehicles?model=change-3&part=lut-optics">
          回到嫦娥三号，检查主镜和次镜
          <ArrowUpRight />
        </a>
        <a href="#/project?section=lunar-eclipse">
          同样站在月面，看 2025 年的日食
          <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}

const active = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'change3'
export function ChangE3Study() {
  const { data, error, retry } = usePublicData(table)
  const [state, setState] = useState(() => readState(location.hash))
  const [copy, setCopy] = useState('')
  const url = new URL(address(state), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          setState(readState(location.hash))
          setCopy('')
        }
      }),
    [],
  )
  function change(patch: Partial<State>) {
    const next = { ...state, ...patch }
    if (active()) history.replaceState(history.state, '', address(next, location.hash))
    setCopy('')
    setState(next)
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(url)
      setCopy('copied')
    } catch {
      setCopy('manual')
    }
  }
  return (
    <article className="ce3-study">
      <nav className="ce3-nav" aria-label="月基光学望远镜研究操作">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <span>CHANG’E-3　/　LUT</span>
        <button onClick={() => change(readState(''))}>
          <RotateCcw />
          复位
        </button>
        <button onClick={share}>
          {copy === 'copied' ? (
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
      </nav>
      {copy === 'manual' && (
        <input
          aria-label="手动复制视图地址"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
        />
      )}
      <header>
        <small>嫦娥三号　/　近紫外观测</small>
        <h1>在月面，怎样找准一颗星？</h1>
        <p>
          玉兔号驶离平台后，着陆器上的望远镜开始观测。镜筒固定在舱里，转动一面平镜就能改看另一片天空。用五颗星核对指向，再用七颗标准星检查亮度标尺。
        </p>
      </header>
      <div className="ce3-tabs" role="group" aria-label="月基天文研究">
        <button aria-pressed={state.lab === 'field'} onClick={() => change({ lab: 'field' })}>
          <span>01</span>单帧指向
        </button>
        <button aria-pressed={state.lab === 'light'} onClick={() => change({ lab: 'light' })}>
          <span>02</span>测光与漂移
        </button>
      </div>
      {data ? (
        state.lab === 'field' ? (
          <FieldStudy field={data.field} state={state} change={change} />
        ) : (
          <LightStudy calibration={data.calibration} state={state} change={change} />
        )
      ) : (
        <div className="ce3-wait" role="status">
          {error ? (
            <button onClick={retry}>观测表未能加载或校验失败，重新读取</button>
          ) : (
            '正在核对星表和指向参数…'
          )}
        </div>
      )}
      <Evidence />
    </article>
  )
}
export default ChangE3Study
