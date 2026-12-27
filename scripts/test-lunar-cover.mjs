import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build } from 'vite'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'
import orbit from '../public/data/lro/orbit.json' with { type: 'json' }
import check from '../public/data/lro/control.json' with { type: 'json' }

const { observation, passage, clockText, defaultTime, elapsed } =
  loadTypeScript('src/lunar/geometry.ts')
const { replayAddress, replayTime, afterCrossing, bookmarkSecond } =
  loadTypeScript('src/lunar/replay.ts')
const nominal = passage(orbit)
assert.equal(elapsed(nominal.delay), '7 分 36 秒')
assert.ok(Math.abs(nominal.delay - 455.7035) < 0.001)
for (const hash of ['', '#/home', '#/', '#']) {
  assert.equal(replayAddress(hash, defaultTime), undefined)
  assert.equal(replayAddress(hash, 6321.2), '#/home?t=6321.2')
  assert.equal(replayTime(hash, orbit), defaultTime)
}
for (const hash of [
  '#/lab?experiment=lro',
  '#/home?model=lro',
  '#/home?edition=1',
  '#/home?exposure=12',
  '#/home?read=lesson%2Flunar-limb',
  '#/project',
  '#/research',
  '#/vehicles?model=lro',
]) {
  assert.equal(replayAddress(hash, 6321.2), undefined)
}
assert.equal(
  replayAddress('#/home?x=1&t=50&t=13', 6321.17817),
  '#/home?x=1&t=6321.178',
)
for (const [raw, expected] of [
  ['', defaultTime],
  ['%20', defaultTime],
  ['NaN', defaultTime],
  ['9999', 7200],
  ['-1', 0],
  ['1.5', 1.5],
]) {
  assert.equal(replayTime('#/home?t=' + raw, orbit), expected)
}
for (let tenths = -50; tenths <= 50; tenths++) {
  const offset = tenths / 10
  const events = passage(orbit, offset)
  for (const body of ['sun', 'earth']) {
    for (const direction of ['ingress', 'egress']) {
      const root = events[body][direction]
      const t = afterCrossing(root)
      assert.ok(t >= root && t - root < 0.10001)
      assert.equal(
        observation(orbit, t, offset)[body + 'Angle'] >= 0,
        direction === 'egress',
      )
      assert.equal(
        observation(orbit, t - 0.1, offset)[body + 'Angle'] >= 0,
        direction === 'ingress',
      )
      assert.ok(Math.abs(bookmarkSecond(root) - root) <= 0.00050001)
    }
  }
}

const { output } = await build({
  configFile: false,
  logLevel: 'silent',
  esbuild: { jsx: 'automatic' },
  base: '/orbital-research/',
  build: {
    ssr: 'src/lunar/LunarCover.tsx',
    write: false,
    rollupOptions: { output: { format: 'cjs', inlineDynamicImports: true } },
  },
})
const exports = {}
new Function(
  'exports',
  'require',
  output.find((o) => o.type === 'chunk' && o.isEntry).code,
)(exports, createRequire(import.meta.url))
const prior = globalThis.location
let count = 0
try {
  for (const [stamp, sun, earth] of [
    [0, true, true],
    [2310, true, true],
    [3871.3, true, true],
    [3871.4, false, true],
    [3961, false, true],
    [3961.1, false, false],
    [6321.1, false, false],
    [6321.2, true, false],
    [6776.8, true, false],
    [6776.9, true, true],
    [7200, true, true],
  ]) {
    globalThis.location = { hash: replayAddress('#/home', stamp) ?? '#/home' }
    const html = renderToStaticMarkup(createElement(exports.default))
    const clock = clockText(orbit, stamp, 1)
    assert.ok(html.includes('href="#/lab?experiment=lro&amp;t=' + stamp + '"'))
    assert.ok(html.includes('aria-valuetext="' + clock + ' UTC"'))
    assert.ok(html.includes('aria-label="跳至日心再现 02:15:21.2 UTC"'))
    assert.ok(html.includes('aria-label="跳至地心再现 02:22:56.9 UTC"'))
    assert.equal(
      (html.match(/aria-pressed="true"/g) ?? []).length,
      [6321.2, 6776.9].includes(stamp) ? 1 : 0,
    )
    assert.equal((html.match(/class="pass-occultation /g) ?? []).length, 2)
    assert.ok(html.includes('7 分 36 秒'))
    for (const [name, v] of [
      ['日心', sun],
      ['地心', earth],
    ]) {
      const status = html.split(name + '通视</dt>')[1].split('</dd>')[0]
      assert.ok(status.endsWith(v ? '可见' : '遮挡'), name + ' ' + clock)
    }
    assert.match(html, /data:image\/webp;base64,/)
    count++
  }
} finally {
  globalThis.location = prior
}
const meta = await sharp('src/lunar/globe-first.webp').metadata()
assert.equal(meta.width, 104)
assert.equal(meta.height, 104)
assert.equal(meta.hasAlpha, true)
assert.ok(
  check.reference.sun.full[1] < nominal.sun.egress &&
    nominal.sun.egress < check.reference.sun.any[1],
)
console.log('PASS lunar cover', {
  renders: count,
  contacts: 404,
  delay: nominal.delay,
  previousTenth: 'opposite state',
  sharePrecision: '1 ms',
})
