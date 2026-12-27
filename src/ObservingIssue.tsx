import { lazy, Suspense, useEffect, useState } from 'react'
import { Disc3, Aperture, Sun } from 'lucide-react'
const Saturn = lazy(() => import('./RingEdition'))
const OlderEdition = lazy(() => import('./BennuEdition'))
function current() {
  const p = new URLSearchParams(location.hash.split('?')[1])
  return p.has('exposure') ? 'bennu' : p.get('edition') || 'saturn'
}
export default function ObservingIssue() {
  const [id, choose] = useState(current)
  useEffect(() => {
    const sync = () => choose(current())
    addEventListener('hashchange', sync)
    addEventListener('popstate', sync)
    return () => {
      removeEventListener('hashchange', sync)
      removeEventListener('popstate', sync)
    }
  }, [])
  const edition = id === 'bennu' || id === 'soho' ? id : 'saturn'
  return (
    <>
      <nav className="issue-shelf" aria-label="观测专题选刊">
        <a href="#/home">← 研究首页</a><span>观测选刊</span>
        {[
          { id: 'saturn', label: '土星环', Icon: Disc3 },
          { id: 'bennu', label: '贝努取样', Icon: Aperture },
          { id: 'soho', label: '太阳日冕', Icon: Sun },
        ].map(({ id, label, Icon }) => (
          <a
            href={'#/home?edition=' + id}
            key={id}
            aria-current={edition === id ? 'page' : undefined}
          >
            <Icon size={15} />
            {label}
          </a>
        ))}
      </nav>
      <Suspense
        fallback={
          <div className="issue-loading" role="status">
            正在打开观测图版…
          </div>
        }
      >
        {edition === 'saturn' ? <Saturn /> : <OlderEdition />}
      </Suspense>
    </>
  )
}
