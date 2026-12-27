import { useState, useEffect } from 'react'
import { ArrowLeft, Copy, Check } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { onAddress } from '../research/routes'
import { Board } from './Board'
import { TimingControl, Edge, Calibration, Evidence } from './Checks'
import { readScan, scanAddress, type View } from './view'
import { product } from './source'
import './junocam.css'

function active() {
  return new URLSearchParams(location.hash.split('?')[1]).get('view') === 'junocam'
}
export default function JunoCamObservatory() {
  const [v, set] = useState(() => readScan(location.hash)),
    [copied, show] = useState('')
  const { data: a, error, retry } = usePublicData(product)
  const link = new URL(scanAddress(v), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          set(readScan(location.hash))
          show('')
        }
      }),
    [],
  )
  function change(p: Partial<View>) {
    const next = { ...v, ...p }
    if (active()) history.replaceState(history.state, '', scanAddress(next, location.hash))
    set(next)
    show('')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      show('ok')
    } catch {
      show('text')
    }
  }
  return (
    <article className="jc-page">
      <nav className="jc-nav" aria-label="朱诺号专题">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <small>JUNOCAM　/　PJ 34　·　2021.06.07</small>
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
      {copied === 'text' && (
        <input
          readOnly
          className="jc-copy"
          aria-label="手动复制视图地址"
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="jc-title">
        <div>
          <h1>自旋中，三色怎样对齐？</h1>
          <p>
            朱诺号飞过木卫三时，每分钟自旋近两周。三条滤色带同时朝向不同方向。要看清同一处地表的颜色，需要把不同时刻的读数放回球面。
          </p>
        </div>
        <div className="jc-plate">
          <b>GANYMEDE</b>
          <span>34C00003 · 28 × BGR</span>
        </div>
      </header>
      {a ? (
        <>
          <TimingControl {...{ a, v, change }} />
          <Board {...{ a, v, change }} />
          <Edge {...{ a, v, change }} />
          <Calibration {...{ a, v, change }} />
          <Evidence {...{ a, v, change }} />
        </>
      ) : (
        <div className="jc-loading" role="status">
          {error ? (
            <>
              <p>未能读取或校验木卫三的离线数表。</p>
              <button onClick={retry}>重试</button>
            </>
          ) : (
            <p>读取 28 次观测与相机姿态…</p>
          )}
        </div>
      )}
    </article>
  )
}
