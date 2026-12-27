import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Copy, Check, RotateCcw } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { onAddress } from '../research/routes'
import { type Product } from './archive'
import { readNils, nilsAddress, type View } from './view'
import { product } from './source'
import { compare } from './solver'
import { Matrix, Profiles, Totals } from './Spectra'
import { Evidence, Flux, Provenance } from './Checks'
import { PaperStudy } from './PaperStudy'
import './nils.css'

function Analysis({
  p,
  v,
  change,
}: {
  p: Product
  v: View
  change: (delta: Partial<View>) => void
}) {
  const row = p.data[v.e]
  const result = useMemo(() => compare(row, p.a.intervalCutoff), [p, row])
  const common = { p, v, row, result, change }
  return (
    <>
      <div className="ns-plate">
        <div className="ns-control">
          <div className="ns-tabs">
            {(
              [
                [25, 8, '论文图 6'],
                [46, 1, '8.5 eV 强峰'],
                [39, 63, '溢出道'],
              ] as [number, number, string][]
            ).map(([e, m, name]) => (
              <button
                key={e}
                aria-pressed={v.e === e}
                onClick={() => change({ e, m, noH: false, linear: false })}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="ns-tabs ns-switch">
            <button aria-pressed={!v.linear} onClick={() => change({ linear: false })}>
              对数
            </button>
            <button aria-pressed={v.linear} onClick={() => change({ linear: true })}>
              线性
            </button>
          </div>
        </div>
        <div className="ns-panels">
          <Matrix {...common} />
          <Profiles {...common} />
        </div>
        <div className="ns-live">
          <span>
            {v.noH ? '不含 H⁻' : '完整拟合'}　
            <b>H⁻ {v.noH ? '0' : result.full.theta[1].toFixed(2)} 次</b>
          </span>
          <button
            aria-label={v.noH ? '恢复 H⁻ 重新拟合（质量谱）' : '移除 H⁻ 再拟合（质量谱）'}
            aria-pressed={v.noH}
            onClick={() => change({ noH: !v.noH })}
          >
            {v.noH ? '恢复 H⁻ 重新拟合' : '移除 H⁻ 再拟合'}
          </button>
        </div>
      </div>
      <div className="ns-split">
        <Totals {...common} />
        <Evidence {...common} />
      </div>
      <PaperStudy {...common} />
      <Flux {...common} />
      <Provenance p={p} />
    </>
  )
}
const active = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'nils'
export default function NilsObservatory() {
  const { data, error, retry } = usePublicData(product)
  const [v, set] = useState(() => readNils(location.hash)),
    [copied, show] = useState('')
  const link = new URL(nilsAddress(v), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          set(readNils(location.hash))
          show('')
        }
      }),
    [],
  )
  function change(d: Partial<View>) {
    const next = { ...v, ...d }
    if (active()) history.replaceState(history.state, '', nilsAddress(next, location.hash))
    show('')
    set(next)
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
    <article className="ns-page">
      <nav aria-label="NILS 专题" className="ns-nav">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <span>CHANG'E-6　/　NILS</span>
        <button onClick={() => change(readNils(''))}>
          <RotateCcw />
          复位
        </button>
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
      </nav>
      {copied === 'text' && (
        <input
          className="ns-copy"
          aria-label="手动复制视图地址"
          value={link}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="ns-title">
        <div>
          <small>嫦娥六号　/　月表负离子分析仪</small>
          <h1>哪一段信号来自氢负离子？</h1>
          <p>
            电子和负离子都能触发飞行时间测量。选定一档能量，再让模型只用另外三种信号解释同一行计数。看看哪些质量道留下了缺口。
          </p>
        </div>
        <div aria-hidden="true">
          <span>月球背面</span>
          <small>2024.06.02–03 UTC</small>
        </div>
      </header>
      {data ? (
        <Analysis p={data} v={v} change={change} />
      ) : (
        <div className="ns-load" role="status">
          {error ? (
            <>
              计数或标定文件未载入。<button onClick={retry}>重新读取</button>
            </>
          ) : (
            '读取计数矩阵与仪器响应…'
          )}
        </div>
      )}
    </article>
  )
}
