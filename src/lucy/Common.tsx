import { ArrowUpRight, Download } from 'lucide-react'
import type { ReactNode } from 'react'
import { downloadCsv } from './session'
export function DataWait({
  error,
  retry,
  children,
}: {
  error?: boolean
  retry?: () => void
  children: ReactNode
}) {
  return error ? (
    <div className="lu-wait" role="alert">
      读取或校验失败。<button onClick={retry}>重试</button>
    </div>
  ) : (
    <p className="lu-wait" role="status">
      {children}
    </p>
  )
}
export function Export({
  title = '导出 CSV',
  file,
  get,
}: {
  title?: string
  file: string
  get: () => string
}) {
  return (
    <button className="lu-export" onClick={() => downloadCsv(file, get())}>
      <Download />
      {title}
    </button>
  )
}
export function External({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <a target="_blank" rel="noreferrer" href={href}>
      {children}
      <ArrowUpRight />
    </a>
  )
}
export function Metric({
  name,
  value,
  unit,
}: {
  name: string
  value: ReactNode
  unit?: string
}) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        {value}
        {unit && <small>{unit}</small>}
      </dd>
    </div>
  )
}
export function Inspector({ children }: { children: ReactNode }) {
  return <div className="lu-inspector">{children}</div>
}
