import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { loadTypeScript } from './load-typescript.mjs'

// Invoke the actual preview handlers, resource hook and effect cleanups offline.
// A native-dialog double records showModal/close; focus itself needs browser QA.
const window = new EventTarget()
const location = { hash: '#/images' }
const history = {
  state: {},
  replaceState(value, _, href) { history.state = value; location.hash = href },
  pushState(value, _, href) { history.replaceState(value, _, href) },
  back() { history.backCalls++ },
  backCalls: 0,
}
const clock = new Set()
const schedule = (fn, delay) => {
  const timer = { fn, delay }
  clock.add(timer)
  return timer
}
class Input {}
const document = { body: { style: { overflow: 'auto' } } }
const dialog = {
  open: false,
  showModal() { assert.equal(this.open, false); this.open = true },
  close() { assert.equal(this.open, true); this.open = false },
}
const jsx = (type, props) => {
  if (props.ref) props.ref.current = type === 'dialog' ? dialog : { scrollTo() {}, focus() {} }
  return { type, props }
}
let state, effects
function useState(initial) {
  const slots = state, i = slots.index++
  if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial
  return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value }]
}
function effect(run, deps) {
  const slots = effects, i = slots.index++, prev = slots[i]
  if (prev && deps.every((v, j) => prev.deps[j] === v)) return
  slots.queue.push(() => {
    prev?.cleanup?.()
    slots[i] = { deps, cleanup: run() }
  })
}
function mount({ type, props }) {
  const slots = [], lifecycle = []
  return {
    render() {
      state = slots
      effects = lifecycle
      state.index = effects.index = 0
      effects.queue = []
      const result = type(props)
      effects.queue.forEach(fn => fn())
      return result
    },
    unmount() { lifecycle.forEach(record => record.cleanup?.()) },
  }
}
function find(element, match) {
  if (Array.isArray(element)) return element.map(child => find(child, match)).find(Boolean)
  if (!element?.props) return
  if (match(element.props, element.type)) return element
  return find(element.props.children, match)
}
const button = (tree, label) => find(tree, p => p['aria-label'] === label)?.props
const photo = id => ({ id, title: id, alt: id, src: '/' + id + '.png', credit: 'credit', kind: '任务实拍', sourceUrl: 'https://example.org/' + id })
const [a, b, c] = ['A', 'B', 'C'].map(photo)
const deps = {
  react: {
    createContext: () => ({ Provider: 'provider' }), useState, useCallback: fn => fn,
    lazy: () => 'lazy', Suspense: 'suspense',
    useRef: value => useState({ current: value })[0], useEffect: effect, useLayoutEffect: effect,
  },
  'react/jsx-runtime': { jsx, jsxs: jsx },
  'lucide-react': {},
  './cachedResource': loadTypeScript('src/cachedResource.ts'),
  './media': { mediaItems: [a, b, c] },
  './AssetDownload': { default: 'download' },
  './LoadBoundary': { default: 'boundary', Recovery: 'recovery' },
  './missionArchive/dates': { exposure: () => null, publication: () => null },
}
const compile = file => {
  const code = ts.transpileModule(readFileSync('src/' + file, 'utf8'), {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS,
    },
  }).outputText
  const exports = {}
  new Function('require', 'exports', 'window', 'location', 'document', 'history',
    'setTimeout', 'clearTimeout', 'HTMLInputElement', code)(
    id => deps[id], exports, window, location, document, history,
    schedule, timer => clock.delete(timer), Input,
  )
  return exports
}

deps['./useOptionalResource'] = compile('useOptionalResource.ts')
const api = deps['./MediaContext'] = compile('MediaContext.tsx')
const details = compile('VisualMedia.tsx')
let offline = true, reads = 0
Object.defineProperty(deps, './VisualMedia', { get() {
  reads++
  if (offline) throw new Error('import unavailable')
  return details
}})
const settle = () => new Promise(resolve => setImmediate(resolve))
const host = mount({ type: api.MediaProvider, props: { children: 'page' } })
const selected = () => host.render().props.children[1]
const show = (item = a, collection = [a, c]) => {
  host.render().props.value(item, collection)
  return mount(selected())
}
function closed(preview) {
  assert(!selected())
  preview.unmount()
  assert(!dialog.open)
  assert.equal(document.body.style.overflow, 'auto')
}
assert(!selected())
assert.equal(reads, 0)
for (const event of ['popstate', 'hashchange', 'pagehide']) {
  const preview = show()
  const pending = preview.render()
  assert(dialog.open && button(pending, '关闭影像详情'))
  assert(find(pending, p => p.role === 'status'))
  assert.equal(document.body.style.overflow, 'hidden')
  window.dispatchEvent(new Event(event))
  closed(preview)
  await settle()
  assert(!selected() && !dialog.open)
}
const unavailable = show()
unavailable.render()
await settle()
const error = unavailable.render()
assert(find(error, (p, type) => type === 'boundary' && p.scope === 'dialog'))
assert(find(error, (p, type) => type === 'recovery' && p.scope === 'dialog'))
button(error, '关闭影像详情').onClick()
closed(unavailable)

offline = false
const cancelled = show()
const opening = cancelled.render()
const esc = new Event('cancel', { cancelable: true })
opening.props.onCancel(esc)
assert(esc.defaultPrevented)
closed(cancelled)
await settle()
assert(!selected() && !dialog.open)
const preview = show()
const press = (key, flags = {}) => {
  let prevented = false
  preview.render().props.onKeyDown({ key, nativeEvent: {}, preventDefault() { prevented = true }, ...flags })
  return prevented
}
const current = () => find(preview.render(), (p, type) => type === details.ArchiveImage)
assert.equal(current().props.item, a)
assert(!press('ArrowLeft', { altKey: true }))
assert(!press('ArrowRight', { nativeEvent: { isComposing: true } }))
assert.equal(current().props.item, a)
assert(press('ArrowRight'))
assert.equal(current().props.item, c)
assert(press('ArrowRight'))
assert.equal(current().props.item, a)
const view = mount(current())
find(view.render(), (_, type) => type === 'img').props.onError()
const failed = view.render()
assert(find(failed, p => p.role === 'alert'))
assert(find(failed, p => p.href === a.sourceUrl))
assert(button(failed, '放大影像').disabled)
find(failed, p => p.children === '重试载入图像').props.onClick()
const image = find(view.render(), (_, type) => type === 'img')
assert.equal(image.props.src, a.src)
image.props.onLoad()
const retry = view.render()
assert(!find(retry, p => ['alert', 'status'].includes(p.role)))
button(retry, '下一幅影像').onClick()
assert.equal(current().props.item, c)
view.unmount()
assert(!press('k', { ctrlKey: true }))
closed(preview)

const solo = show(b, [b])
const body = solo.render()
assert(!find(body, (p, type) => type === details.ArchiveImage).props.canNavigate)
body.props.onClick({ currentTarget: dialog, target: {} })
assert(selected())
body.props.onClick({ currentTarget: dialog, target: dialog })
closed(solo)
host.unmount()
// A film frame can have another dialog above it. Check actual links and timers,
// including the small window after pushState and before the next React commit.
const { inlineTarget } = loadTypeScript('src/inlineTarget.ts')
const { modelAddress } = loadTypeScript('src/modelAddress.ts')
const { researchHash } = loadTypeScript('src/reading.ts')
const film = JSON.parse(readFileSync('research/bennu-contact-v24.json', 'utf8'))
Object.assign(deps, {
  '../research/bennu-contact-v24.json': { default: film },
  '../research/cover-bootstrap.json': { default: JSON.parse(readFileSync('research/cover-bootstrap.json', 'utf8')) },
  './assetUrl': { assetUrl: value => value },
  './bennuData': loadTypeScript('src/bennuData.ts'),
  './ObservatoryCover': { default: 'cover' },
})
const room = deps['./BennuDarkroom'] = compile('BennuDarkroom.tsx')
const edition = compile('BennuEdition.tsx')
location.hash = '#/home?edition=bennu'
const issue = mount({ type: edition.default, props: {} })
const filmWindow = () => find(issue.render(), (_, type) => type === room.default)
const open = find(issue.render(), p => p.href === '#/home?exposure=1')
open.props.onClick({ preventDefault() {} })
const initial = location.hash
assert(history.state.orbitalFilm)
const first = mount(filmWindow())
assert(button(first.render(), '关闭采样放映室'))
await settle()

const arrow = (tree, key, flags = {}) => {
  let prevented = false
  tree.props.onKeyDown({ key, nativeEvent: {}, preventDefault() { prevented = true }, ...flags })
  return prevented
}
assert(!arrow(first.render(), 'ArrowLeft', { altKey: true }))
assert(!arrow(first.render(), 'ArrowLeft', { target: new Input() }))
assert(arrow(first.render(), 'ArrowRight'))
assert.equal(location.hash, '#/home?exposure=2')
button(first.render(), '播放采样连拍').onClick()
first.render()
assert.equal(clock.size, 1)
const tick = [...clock][0]
assert.equal(tick.delay, 650)
tick.fn()
assert.equal(location.hash, '#/home?exposure=3')
first.unmount()
assert(!clock.size && !dialog.open)
for (const choice of ['model', 'read']) {
  location.hash = initial
  window.dispatchEvent(new Event('popstate'))
  const viewer = mount(filmWindow())
  button(viewer.render(), '播放采样连拍').onClick()
  const link = find(viewer.render(), p => p.href && inlineTarget(p.href)?.type === choice)
  const target = inlineTarget(link.props.href)
  const next = choice === 'model'
    ? modelAddress(initial, target.id, target.part)
    : researchHash('home', target.reader, initial)
  location.hash = next
  assert.equal(clock.size, 1)
  ;[...clock][0].fn()
  assert.equal(location.hash, next)
  assert(!filmWindow())
  viewer.unmount()
  assert(!clock.size && !dialog.open)
  const direct = mount({ type: edition.default, props: {} })
  assert(!find(direct.render(), (_, type) => type === room.default))
  direct.unmount()
}
location.hash = '#/home?edition=bennu&exposure=4'
window.dispatchEvent(new Event('popstate'))
assert.equal(filmWindow().props.initial, 3)
const returned = mount(filmWindow())
const pixels = find(returned.render(), p => p.href?.endsWith('&view=pixels'))
pixels.props.onClick({ preventDefault() {} })
assert.equal(location.hash, '#/home?edition=bennu&exposure=' + (film.sample.frameIndex + 1) + '&view=pixels')
assert(!arrow(returned.render(), 'ArrowRight'))
button(returned.render(), '关闭采样放映室').onClick()
assert.equal(history.backCalls, 1)
returned.unmount()
issue.unmount()
assert(!dialog.open && !clock.size)
assert.equal(document.body.style.overflow, 'auto')
console.log('Media preview: import recovery, dialog cleanup, image retry, filtered navigation and Bennu overlay history passed.')
