import { Component, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export type RecoveryProps = {
  scope?: 'root' | 'page' | 'dialog' | 'menu'
  onClose?: () => void
}
type Props = RecoveryProps & { resetKey?: string; children: ReactNode }

// Keep the rest of the station, history and draft input mounted if a secondary
// route fails. A rejected React.lazy import stays rejected for this document.
// Do not offer a pretend in-place retry or reload the reader automatically.
export function Recovery({ scope = 'root', onClose }: RecoveryProps) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus()
  }, [])
  const Region = scope === 'root' ? 'main' : 'section'
  const Heading = scope === 'root' ? 'h1' : 'h2'
  const text = {
    root: '研究站暂时无法打开',
    page: '这一页没有载入完成',
    dialog: '这个窗口暂时无法打开',
    menu: '导航目录暂时无法打开',
  }[scope]
  return (
    <Region className={'load-recovery recover-' + scope}>
      <Heading ref={title} tabIndex={-1}>
        {text}
      </Heading>
      <p>
        如果网络中断或网站刚更新，重新载入当前地址可以获取新版文件。尚未保存的输入会丢失。
      </p>
      <div>
        {onClose && (
          <button type="button" onClick={onClose}>
            {scope === 'menu' ? '关闭目录' : '关闭窗口'}
          </button>
        )}
        {!onClose && <a href="#/home">返回首页</a>}
        <button type="button" onClick={() => location.reload()}>
          重新载入当前地址
        </button>
      </div>
    </Region>
  )
}
export default class LoadBoundary extends Component<
  Props,
  { failed: boolean; resetKey?: string }
> {
  state = { failed: false, resetKey: this.props.resetKey }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  static getDerivedStateFromProps(next: Props, prev: { resetKey?: string }) {
    return prev.resetKey === next.resetKey
      ? null
      : { resetKey: next.resetKey, failed: false }
  }
  private onNavigate = () => {
    if (this.state.failed) this.setState({ failed: false })
  }
  componentDidMount() {
    if (!this.props.scope || this.props.scope === 'root')
      window.addEventListener('hashchange', this.onNavigate)
  }
  componentWillUnmount() {
    window.removeEventListener('hashchange', this.onNavigate)
  }
  render() {
    return this.state.failed ? (
      <Recovery scope={this.props.scope} onClose={this.props.onClose} />
    ) : (
      this.props.children
    )
  }
}
