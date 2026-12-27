import { useEffect, useState } from 'react'
import { Activity, Map, ArrowRight } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { marsArchive, seisAsset } from '../marsSeisArchive'
import { onAddress } from '../research/routes'
import { CopySelection } from '../research/Exports'
import AssetDownload from '../AssetDownload'
import { usePublicData } from '../usePublicData'
import { readSettings, signalAddress } from './state'
import type { Settings } from './state'
import Inspector, { type Change } from './Inspector'
import LandingStudy from './Landing'
import './insight.css'

function SourceNotes() {
  return (
    <details className="is-evidence">
      <summary>复算地速，核对原始记录</summary>
      <p>
        三通道原件来自{' '}
        <a
          href="https://doi.org/10.18715/SEIS.INSIGHT.XB_2016"
          target="_blank"
          rel="noreferrer"
        >
          InSight Mars SEIS Data Service（2019）
        </a>
        ，许可{' '}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        。事件来自{' '}
        <a href="https://doi.org/10.12686/a21" target="_blank" rel="noreferrer">
          Marsquake Service 目录
        </a>
        。本站使用归档 QuakeML 首选震源解关联的 BHZ 手工拾取，重建的 Z
        分量与当年拾取所用的处理记录有区别。
      </p>
      <p>
        解压原件，在含 s0173a.mseed 和两份 XML 的文件夹中运行脚本。脚本使用
        ObsPy 读取响应、旋转分量，使用 NumPy
        计算频谱和协方差。核对表包含三份原件的摘要、六个频率的复响应及 24
        组时窗统计。
      </p>
      <code>
        python -m pip install obspy==1.5.2 numpy
        <br />
        python insight_motion.py --data . --output response.json
      </code>
      <div className="is-actions">
        <AssetDownload href={seisAsset('s0173a-files.zip')}>
          波形和台站文件 · ZIP
        </AssetDownload>
        <AssetDownload href={assetUrl('/repro/insight_motion.py')}>
          独立复算 · Python
        </AssetDownload>
        <AssetDownload href={assetUrl('/data/insight/response-reference.json')}>
          核对表 · JSON
        </AssetDownload>
        <a
          href="https://docs.fdsn.org/projects/stationxml/en/latest/reference.html"
          target="_blank"
          rel="noreferrer"
        >
          StationXML 定义 ↗
        </a>
      </div>
    </details>
  )
}

function Signal({ state, change }: { state: Settings; change: Change }) {
  const { data, error, retry } = usePublicData(marsArchive)
  if (!data)
    return error ? (
      <p role="alert">
        波形或台站元数据未能读入。<button onClick={retry}>重新读取</button>
      </p>
    ) : (
      <p role="status">正在读入三轴波形和台站响应…</p>
    )
  return (
    <>
      <Inspector archive={data} state={state} change={change} />
      <SourceNotes />
    </>
  )
}
export default function InsightStudy() {
  const [state, setState] = useState(() => readSettings(location.hash))
  useEffect(() => onAddress(() => setState(readSettings(location.hash))), [])
  function change(patch: Partial<Settings>) {
    const draft = { ...state, ...patch }
    const next = readSettings(signalAddress(draft))
    const address = signalAddress(next, location.hash)
    if (address !== location.hash)
      history.replaceState({ ...history.state }, '', address)
    setState(next)
  }
  const site = state.panel === 'site'
  return (
    <article className="is-page">
      <header className="is-intro">
        <div>
          <small>洞察号　/　InSight　·　2019.05.23　·　S0173a</small>
          <h1>{site ? '地震仪放在了哪里？' : '火星地面往哪个方向动？'}</h1>
          <p>
            {site
              ? '在当地坐标中量两点之间的距离，沿关节找回部署相机的位置，再看辐射计朝向哪里。'
              : '洞察号记录了这次火震。把三条倾斜仪器轴的计数换成地速，看看同一段 P 波在两个频带里指向哪里。'}
          </p>
        </div>
        <div className="is-headlinks">
          <a href="#/resources?task=mars-seis">
            看原始计数 <ArrowRight size={14} />
          </a>
          <CopySelection hash={signalAddress(state)} />
        </div>
      </header>
      <nav className="is-tabs" aria-label="洞察号研究">
        <button
          aria-pressed={!site}
          onClick={() => change({ panel: 'signal' })}
        >
          <Activity size={17} />
          火震波形
        </button>
        <button aria-pressed={site} onClick={() => change({ panel: 'site' })}>
          <Map size={16} />
          着陆区测量
        </button>
        <a href={'#/vehicles?model=insight&part=' + (site ? 'ida' : 'seis')}>
          三维装配 <ArrowRight size={14} />
        </a>
      </nav>
      {site ? (
        <LandingStudy state={state} change={change} />
      ) : (
        <Signal state={state} change={change} />
      )}
      <footer>
        <a href="#/resources?task=mars-seis">
          读取台站原件 <ArrowRight size={16} />
        </a>
        <button
          onClick={() => {
            change({ panel: site ? 'signal' : 'site' })
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
        >
          {site ? '回到火震波形' : '量一量地震仪的位置'}{' '}
          <ArrowRight size={16} />
        </button>
      </footer>
    </article>
  )
}
