import { Network } from 'lucide-react'
export default function LessonNav({ id }: { id: string }) {
  const example =
    id === 'orbit-determination' ? '五条测距差' : id === 'cfd-verification' ? '网格收敛算例' : ''
  function jump(e: React.MouseEvent<HTMLButtonElement>, selector: string) {
    const el = e.currentTarget.closest('.reader-content')?.querySelector<HTMLElement>(selector)
    if (!el) return
    el.tabIndex = -1
    el.focus({ preventScroll: true })
    el.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  return (
    <nav className="lesson-locator" aria-label="笔记快捷导航">
      <button onClick={(e) => jump(e, '#reader-methods')}>正文</button>
      {example && <button onClick={(e) => jump(e, '.method-note')}>{example}</button>}
      <button onClick={(e) => jump(e, '.sources')}>引用资料</button>
      <a className="reader-graph-jump" href={'#/knowledge?view=graph&node=' + id}>
        <Network size={14} />
        定位概念
      </a>
    </nav>
  )
}
