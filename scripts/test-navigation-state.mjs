// No browser, production build or real storage. Exercise the handlers in the
// published components, including the two possible event orders on Back.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'
import { loadTypeScript } from './load-typescript.mjs'

const read = file => readFileSync('src/' + file, 'utf8')
const noop = () => {}
const compile = code => ts.transpileModule(code, {
  fileName: 'probe.tsx',
  compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  },
}).outputText
function extract(source, test, env) {
  const tree = ts.createSourceFile('probe.tsx', source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  function find(node) { return test(node) ? node : ts.forEachChild(node, find) }
  const target = find(tree)
  assert(target)
  const js = compile('const handler = ' + target.getText(tree))
  return new Function('exports', ...Object.keys(env), js + '\nreturn handler')({}, ...Object.values(env))
}
const app = read('App.tsx')
const window = new EventTarget()
const location = { hash: '#/resources' }
const document = { body: { style: { overflow: 'auto' } }, querySelector: () => null }

// Locally pushed filters never update App.currentHash. Back to the initial
// hash should close the foreground but still avoid a redundant reader remount.
for (const first of ['#/resources', '#/research']) {
  let menu, search
  const change = extract(app, n => ts.isArrowFunction(n) && ts.isVariableDeclaration(n.parent)
    && n.parent.name.getText() === 'change', {
    location, currentHash: { current: first }, pendingReaderClose: { current: false },
    setSearchOpen: v => { search = v }, setMenuOpen: v => { menu = v },
    setLocationVersion: () => assert.fail('duplicate location update'),
  })
  for (const event of ['popstate', 'hashchange']) {
    location.hash = first + (first === '#/resources' ? '?q=vicar' : '?guide=pixels')
    search = menu = true
    location.hash = first
    change(new Event(event))
    assert(!search && !menu)
  }
}

const dialog = {
  showModal() { assert(!this.open); this.open = true },
  close() { assert(this.open); this.open = false },
}
const jsx = (type, props) => {
  if (type === 'dialog') props.ref.current = dialog
  return { type, props }
}
function find(element, test) {
  if (Array.isArray(element)) return element.map(child => find(child, test)).find(Boolean)
  if (!element?.props) return
  if (test(element.props)) return element.props
  return find(element.props.children, test)
}
function controls() {
  const slots = [], effects = []
  let i = 0, j = 0
  const state = initial => {
    const k = i++
    if (!(k in slots)) slots[k] = initial instanceof Function ? initial() : initial
    return [slots[k], v => { slots[k] = v instanceof Function ? v(slots[k]) : v }]
  }
  const effect = (run, deps) => {
    const k = j++, old = effects[k]
    if (old && deps.every((v, n) => v === old.deps[n])) return
    old?.cleanup?.()
    effects[k] = { deps, cleanup: run() }
  }
  return {
    hooks: { useState: state, useRef: current => state({ current })[0], useLayoutEffect: effect, useEffect: effect },
    render(fn, props) { i = j = 0; return fn(props) },
    unmount() { effects.forEach(e => e.cleanup?.()) },
  }
}

// The pending state is an actual modal with a usable close button. Native
// focus behavior is checked separately in a browser; here verify its lifecycle.
for (const exit of ['escape', 'close', 'backdrop']) {
  let dismissed = false, restored = false
  const test = controls()
  const pending = []
  const shell = extract(app, n => ts.isFunctionDeclaration(n) && n.name?.text === 'StationMenu', {
    require: () => ({ jsx, jsxs: jsx }), document,
    useRef: test.hooks.useRef, useLayoutEffect: run => pending.push(run),
    StationIndex: 'lazy', LoadBoundary: 'boundary', Suspense: 'suspense', Compass: 'icon', X: 'icon',
  })
  const node = shell({
    trigger: { isConnected: true, focus: args => { restored = args.preventScroll } },
    close: () => { dismissed = true },
  })
  const cleanup = pending[0]()
  assert(dialog.open && document.body.style.overflow === 'hidden')
  assert(find(node, p => p.fallback?.props.role === 'status'))
  node.props.onClick({ target: {}, currentTarget: dialog })
  assert(!dismissed)
  if (exit === 'escape') {
    const event = new Event('cancel', { cancelable: true })
    node.props.onCancel(event)
    assert(event.defaultPrevented)
  } else if (exit === 'close') find(node, p => p['aria-label'] === '关闭导航').onClick()
  else node.props.onClick({ target: dialog, currentTarget: dialog })
  assert(dismissed)
  cleanup()
  assert(!dialog.open && restored && document.body.style.overflow === 'auto')
}

const { editTrialHash } = loadTypeScript('src/field/benchAddress.ts')
for (const route of ['hashchange', 'back', 'inline', 'cleared', 'blocked']) {
  const test = controls()
  const deps = { react: test.hooks, 'react/jsx-runtime': { jsx, jsxs: jsx }, './assetUrl': { assetUrl: x => x } }
  const storage = new Map()
  const store = {
    getItem: k => storage.get(k), removeItem: k => storage.delete(k),
    setItem(k, value) {
      if (route === 'blocked') throw new Error('Storage disabled')
      storage.set(k, value)
    },
  }
  const api = {}
  new Function('exports', 'require', 'sessionStorage', 'window', 'location', compile(read('ReadingConnections.tsx')))(
    api, id => deps[id] ?? {}, store, window, location,
  )
  const capture = { current: null }
  const render = (page, title) => test.render(api.default, { page, href: location.hash, title, capture })
  location.hash = '#/resources?bench=jpl-vicar'
  render('resources', 'VICAR')
  const latest = location.hash = editTrialHash(location.hash, { mode: 'dn', col: 511 })
  if (route === 'inline') capture.current()
  const oldURL = 'https://example.test/research/' + latest
  location.hash = route === 'inline' ? latest + '&read=resource%2Fjpl-vicar' : '#/images'
  const next = () => render(route === 'inline' ? 'resources' : 'images', 'next')
  if (route === 'inline') render('resources', '') // pending article has no title yet
  if (route === 'back') {
    window.dispatchEvent(new Event('popstate'))
    next()
  }
  if (route !== 'inline') window.dispatchEvent(Object.assign(new Event('hashchange'), { oldURL }))
  next()
  find(next(), p => Array.isArray(p.children) && p.children.includes('本次阅读')).onClick()
  const row = () => find(next(), p => p.href?.startsWith('#/resources?bench='))
  assert.equal(row()?.href, latest)
  if (route === 'cleared') {
    find(next(), p => p.children === '清空足迹').onClick()
    capture.current()
    assert(!row() && !storage.size)
  } else if (route !== 'blocked') {
    const log = JSON.parse(storage.get('orbital-tab-reading'))
    assert.equal(log.length, 2)
    assert.equal(log[1].href, latest)
  }
  find(next(), p => Array.isArray(p.children) && p.children.includes('相关案卷')).onClick()
  location.hash = '#/constructor'
  assert.doesNotThrow(() => render('constructor', 'missing'))
  test.unmount()
  assert.equal(capture.current, null)
}

// A guarded handler must return before touching its chart, camera or state.
// Real Shift+arrows still take the dedicated radargram's ten-trace step.
const { canUseNavigationKey } = loadTypeScript('src/navigationKeys.ts')
const tested = new Set()
for (const file of readdirSync('src', { recursive: true }).filter(f => f.endsWith('.tsx'))) {
  const source = read(file)
  if (!source.includes('canUseNavigationKey(')) continue
  const moves = []
  const handler = extract(source, n => (ts.isArrowFunction(n) || ts.isFunctionDeclaration(n))
    && n.parameters.length > 0 && /^(e|event)$/.test(n.parameters[0].name.getText())
    && n.getText().includes('canUseNavigationKey('),
    { canUseNavigationKey, move: (...args) => moves.push(args) })
  for (const flags of [
    { altKey: true }, { ctrlKey: true }, { metaKey: true }, { defaultPrevented: true },
    { isComposing: true }, { keyCode: 229 },
  ]) {
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', '+', 'c', 'v']) {
      const event = { key, ...flags, preventDefault: () => assert.fail(file + ': ' + key) }
      handler(event)
      handler({ ...event, nativeEvent: event })
    }
  }
  assert.deepEqual(moves, [])
  if (file.endsWith('Radargram.tsx')) {
    for (const shiftKey of [false, true]) handler({ key: 'ArrowLeft', shiftKey, preventDefault: noop })
    assert.deepEqual(moves, [[-1, 0], [-10, 0]])
  }
  tested.add(file.replaceAll('\\', '/'))
}
for (const file of ['AgencyViewport', 'CabinView', 'AtlasChart', 'ConceptSky', 'MissionTurntable',
  'InstrumentGallery', 'SoftwareMeshBench', 'orbitLabUI', 'roper/Radargram', 'slrForecast/PassChart'])
  assert(tested.has(file + '.tsx'), file)
console.log('Navigation: pending menu, foreground Back, per-tab history and ' + tested.size + ' keyboard handlers passed.')
