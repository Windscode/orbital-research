import { useRef, useState } from 'react'
import { ChevronRight, Expand, ScanSearch, X } from 'lucide-react'
import type { ResearchMedia } from '../media'
import { assetUrl } from '../assetUrl'
import ProgressivePlate from '../ProgressivePlate'
import { guideFor } from './guide'
import './guide.css'

export default function GuidedFrame({ item, open }: { item: ResearchMedia; open: () => void }) {
  const [point, setPoint] = useState<number | null>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const guide = guideFor(item.id)
  const active = point !== null ? guide?.[point] : null
  const ratio = item.width && item.height ? item.width / item.height : 16 / 9
  // Resolve the same contain rectangle as the image, including both sets of letterboxes.
  const visible = {
    width: Math.min(100, ratio * 9 / 16 * 100) + '%',
    height: Math.min(100, 16 / 9 / ratio * 100) + '%',
  }
  return <div className="plate-screen" onKeyDown={event => {
    if (event.key === 'Escape' && active) {
      setPoint(null)
      toggle.current?.focus({ preventScroll: true })
    }
  }}>
    <div className="plate-board">
      <button className="plate-image" onClick={open} aria-label={'放大查看：' + item.title}>
        <ProgressivePlate src={item.src} alt={item.alt} fallback="可用放大按钮查看原片"
          preview={item.thumbnail ? assetUrl(item.thumbnail) : undefined}
          srcSet={item.screen ? assetUrl(item.screen) + ' 960w, ' + item.src + ' ' + item.width + 'w' : undefined}
          sizes={item.screen ? '(max-width: 860px) 100vw, (max-width: 1650px) 55vw, 900px' : undefined} />
        <span><Expand size={16}/>放大</span>
      </button>
      {guide && <button className="plate-annotate" ref={toggle} aria-expanded={!!active}
        aria-label={active ? '关闭读图标注' : '打开读图标注'} onClick={() => setPoint(active ? null : 0)}>
        {active ? <X size={17}/> : <><ScanSearch size={16}/>读图标注</>}
      </button>}
      {active && <div className="plate-markers" style={visible} role="group" aria-label="读图提示位置，仅供识别">
        {guide.map(([x, y, label], n) => <button key={label} style={{ left: x + '%', top: y + '%' }}
          aria-pressed={point === n} aria-label={'标注 ' + (n + 1) + '，' + label}
          onClick={() => setPoint(n)}><span>{n + 1}</span></button>)}
      </div>}
    </div>
    {active && point !== null && <div className="plate-annotation">
      <p aria-live="polite" aria-atomic="true">
        <strong>{point + 1} / {guide.length}　{active[2]}</strong>
        {active[3]}
      </p>
      <button onClick={() => setPoint((point + 1) % guide.length)} aria-label="下一个读图标注">
        下一处 <ChevronRight size={16}/>
      </button>
    </div>}
  </div>
}
