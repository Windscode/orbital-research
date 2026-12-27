import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypeScript } from './load-typescript.mjs'

const html = readFileSync('index.html', 'utf8')
assert.ok(html.indexOf('id="entry-note"') > 0)
assert(html.indexOf('id="entry-note"') < html.indexOf('src="/src/main.tsx"'))
assert.match(
  html,
  /href="https:\/\/github.com\/Windscode\/orbital-research#readme"/,
)
const launch = html.match(/<script>([\s\S]*?)<\/script>/)[1]
let reloads = 0,
  action
const button = {
  hidden: true,
  addEventListener(key, handler) {
    assert.equal(key, 'click')
    action = handler
  },
}
new Function('document', 'location', launch)(
  {
    getElementById(id) {
      assert.equal(id, 'entry-reload')
      return button
    },
  },
  {
    reload() {
      reloads++
    },
  },
)
assert(!button.hidden)
assert.equal(reloads, 0)
action()
assert.equal(reloads, 1)
const { default: Boundary } = loadTypeScript('src/LoadBoundary.tsx')
const failed = Boundary.getDerivedStateFromError(
  new Error('opaque internal message'),
)
const home = readFileSync('src/HomePage.tsx', 'utf8')
assert(!home.includes('ProfileCover'))
assert(home.includes('observations-v28/relay.svg'))
const app = readFileSync('src/App.tsx', 'utf8')
const previous = globalThis.window
try {
  globalThis.window = new EventTarget()
  for (const scope of ['root', 'page', 'dialog', 'menu']) {
    const dismiss = scope === 'dialog' || scope === 'menu'
    if (scope !== 'root') assert(app.includes('scope="' + scope + '"'))
    const props = {
      scope,
      children: 'active view',
      resetKey: scope === 'page' ? 'lab/5' : undefined,
      onClose: dismiss ? () => {} : undefined,
    }
    const b = new Boundary(props)
    b.setState = (s) => Object.assign(b.state, s)
    b.componentDidMount()
    assert.equal(b.render(), props.children)
    b.setState(failed)
    const recovery = renderToStaticMarkup(b.render())
    assert(!recovery.includes('opaque internal message'))
    assert(recovery.includes('重新载入当前地址'))
    assert.equal(recovery.includes('href="#/home"'), !dismiss)
    assert.equal(recovery.includes('关闭'), dismiss)
    assert(recovery.includes('tabindex="-1"'))
    assert.equal(Boundary.getDerivedStateFromProps(props, b.state), null)
    window.dispatchEvent(new Event('hashchange'))
    assert.equal(b.state.failed, scope !== 'root')
    if (scope === 'page') {
      b.setState(
        Boundary.getDerivedStateFromProps(
          { ...props, resetKey: 'lab/6' },
          b.state,
        ),
      )
      assert.equal(b.render(), props.children)
    }
    b.componentWillUnmount()
    b.setState(failed)
    window.dispatchEvent(new Event('hashchange'))
    assert.equal(b.state.failed, true)
  }
} finally {
  if (previous === undefined) delete globalThis.window
  else globalThis.window = previous
}
console.log(
  'PASS initial document and four recovery scopes, manual refresh, contextual close, sticky error on same route and release on navigation.',
)
