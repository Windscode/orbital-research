// Small editorial figures from the same saved observations as the detailed views.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { inflateSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { loadTypeScript as load } from './load-typescript.mjs'
const raw = (f) => readFileSync('public/data/' + f)
const data = (f) => JSON.parse(raw(f + '.json'))
const write = process.argv.includes('--write')
const out = 'public/images/observations-v28/'
if (write) mkdirSync(out, { recursive: true })
const f = (x) => (+x.toFixed(2)).toString()
function svg(name, title, elements) {
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="500" viewBox="0 0 960 500" font-family="ui-monospace,monospace">
<title>${title}</title>
<rect width="960" height="500" fill="#0b1726"/>
${elements}
</svg>\n`
  saveDrawing(name, doc)
}
function saveDrawing(name, doc) {
  const path = out + name + '.svg'
  assert(!/NaN|Infinity|undefined/.test(doc))
  if (write) writeFileSync(path, doc)
  assert.equal(
    doc,
    readFileSync(path, 'utf8'),
    'Run node scripts/render-fieldnotes.mjs --write',
  )
  console.log(name, Buffer.byteLength(doc))
}
const label = (s, x, y, c = '#b6ccdb', size = 27, anchor = 'start') =>
  `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="${anchor}">${s}</text>`
const L = load('src/eclipse/geometry.ts')
const O = load('src/eclipse/optics.ts')
const input = L.checkSky(data('eclipse/skies'))
function eclipse() {
  const where = { station: 'lander', shape: 'wgs84', correction: 'CN+S' }
  const sky = L.frameAt(input, where, 32100),
    earth = L.ellipse(sky.f)
  const r = 224,
    x = 458,
    y = 201,
    ex = x + earth.x * r,
    ey = y - earth.y * r
  const percent = (O.radiometry(input, sky, 0).plain[0] * 100).toFixed(2)
  const limb = Array.from({ length: 28 }, (_, i) => {
    const rho = 1 - (1 - i / 27) ** 2,
      mu = Math.sqrt((1 - rho * rho) / (1 + (sky.k * rho) ** 2))
    return `<stop offset="${rho.toFixed(6)}" stop-color="#ffd399" stop-opacity="${(mu ** (0.396 * 0.55)).toFixed(5)}"/>`
  }).join('')
  return svg(
    'eclipse',
    '2025-03-14 08:55:00 UTC · 蓝色幽灵号着陆点的部分日面，按 669.5 nm 通道示意',
    `
 <defs>
 <radialGradient id="disk">${limb}</radialGradient>
 <radialGradient id="earth"><stop stop-color="#18283b"/><stop offset=".93" stop-color="#070e17"/><stop offset="1" stop-color="#0e1c28"/></radialGradient>
 <radialGradient id="space"><stop stop-color="#253342"/><stop offset="1" stop-color="#0a1623"/></radialGradient>
 </defs>
 <rect width="960" height="500" fill="url(#space)"/>
 <circle cx="${x}" cy="${y}" r="${r}" fill="url(#disk)"/>
 <ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(earth.rx * r)}" ry="${f(earth.ry * r)}" transform="rotate(${f(-earth.phi / L.deg)} ${f(ex)} ${f(ey)})" fill="url(#earth)" stroke="#537089" stroke-width="2"/>
 <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ffce94" stroke-dasharray="5 8" stroke-opacity=".8" stroke-width="1.6"/>
 <path d="M${x - 11} ${y}h22m-11 -11v22" fill="none" stroke="#95aabe" stroke-width="2"/>
 ${label('08:55 UTC', 54, 68)}${label('669.5 nm', 900, 68, '#ffbe8d', 27, 'end')}
 ${label('AREA', 58, 329, '#c9adb1', 25)}${label(percent + '%', 58, 379, '#ffdebc', 42)}
 <path d="M 224 369 H315 L464 355" stroke="#c19f81" stroke-width="1.6" fill="none"/>`,
  )
}
function kepler() {
  const dataSet = load('src/k2/archive.ts').unpack(
    data('k2/c05'),
    inflateSync(raw('k2/c05.bin')),
  )
  const k = load('src/k2/analysis.ts')
  const lc = 108593,
    j = lc - dataSet.meta.start
  const colors = [
    [7, 20, 36],
    [12, 39, 58],
    [35, 97, 131],
    [92, 177, 204],
    [239, 226, 170],
    [255, 255, 248],
  ]
  function shade(v) {
    const z =
      Math.min(1, Math.max(0, Math.asinh(v / 300) / Math.asinh(500))) * 5
    const i = Math.min(4, Math.floor(z)),
      a = colors[i],
      b = colors[i + 1]
    return (
      'rgb(' +
      a.map((c, l) => Math.round(c + (b[l] - c) * (z - i))).join(',') +
      ')'
    )
  }
  let blocks = ''
  for (const star of [0, 1]) {
    const { sensor, series, mask } = k.photometry(dataSet, star, 'sap'),
      { width: w, height: h, epic } = sensor.meta
    const pos = series[j]
    let frame = '',
      outline = ''
    const x0 = 91 + 423 * star,
      y0 = 401 - h * 30
    mask.forEach((included, t) => {
      const v = sensor.pixels[j * mask.length + t]
      const x = t % w,
        y = h - 1 - Math.floor(t / w)
      if (Number.isFinite(v))
        frame += `<rect x="${30 * x}" y="${30 * y}" width="29" height="29" fill="${shade(v)}"/>`
      if (included) {
        if (x === 0 || !mask[t - 1])
          outline += 'M' + 30 * x + ' ' + 30 * y + 'v30'
        if (x === w - 1 || !mask[t + 1])
          outline += 'M' + 30 * (x + 1) + ' ' + 30 * y + 'v30'
        if (!mask[t + w]) outline += 'M' + 30 * x + ' ' + 30 * y + 'h30'
        if (!mask[t - w]) outline += 'M' + 30 * x + ' ' + 30 * (y + 1) + 'h30'
      }
    })
    const tone = star ? '#77e3ec' : '#ffb36b'
    blocks += label('EPIC ' + epic, x0, 44, tone)
    blocks += `<g transform="translate(${x0} ${y0})">${frame}<path fill="none" stroke="${tone}" stroke-width="4" d="${outline}"/><circle cx="${f((pos.x + 0.5) * 30)}" cy="${f((h - 0.5 - pos.y) * 30)}" r="11" fill="none" stroke="#152545" stroke-width="3"/></g>`
  }
  svg('k2', 'K2 观测 108593 · 两颗星的校准像元、任务孔径和通量中心', blocks)
}
function momag() {
  const kernel = load('src/momag/observations.ts')
  const rows = kernel.decode(data('momag/event')).measurements
  const reading = kernel.series(rows, 'utc', 'empirical')[355]
  const x = (t) => f(375 + (t / 1000 + 120) * 1.22),
    y = (a) => f(336 - (a - 200) * 2.28)
  let chart = '',
    dials = ''
  const cx = 176,
    cy = 232,
    r = 124
  for (let i = 0; i < 360; i += 10) {
    const a = (i * Math.PI) / 180,
      b = r - (i % 30 === 0 ? 16 : 7)
    dials +=
      '<path d="M' +
      f(cx + r * Math.sin(a)) +
      ' ' +
      f(cy - r * Math.cos(a)) +
      'L' +
      f(cx + b * Math.sin(a)) +
      ' ' +
      f(cy - b * Math.cos(a)) +
      '" stroke="#7691a4" stroke-width="2.5"/>'
  }
  for (let a = 200; a <= 320; a += 60) {
    chart +=
      '<path d="M375 ' +
      y(a) +
      'h513" stroke="#526773" stroke-width="1.4" stroke-dasharray="3 6"/>' +
      label(a + '°', 893, +y(a) + 7, '#9cb5c5', 21)
  }
  for (const t of [-120, 0, 120, 240]) {
    chart += label(
      (t > 0 ? '+' : '') + t + 's',
      x(t * 1000),
      380,
      '#9cb5c5',
      22,
      'middle',
    )
  }
  chart +=
    '<path d="M' +
    x(reading.time) +
    ' 55v297" stroke="#a6bfcc" stroke-dasharray="5 4" stroke-width="2"/>'
  for (const [sensor, color, letter] of [
    ['tw', '#ffae6c', 'TW-1'],
    ['mv', '#72dbe8', 'MAVEN'],
  ]) {
    const v = reading[sensor]
    let path = '',
      last
    for (const s of rows.map((r) => r[sensor])) {
      if (s.time < -120000 || s.time > 300000 || s.angle == null) {
        last = null
        continue
      }
      path +=
        (last == null || Math.abs(last - s.angle) > 180 ? 'M' : 'L') +
        x(s.time) +
        ' ' +
        y(s.angle)
      last = s.angle
    }
    chart +=
      '<path d="' +
      path +
      '" stroke="' +
      color +
      '" stroke-width="3.5" fill="none" stroke-linejoin="round"/>'
    chart +=
      '<circle cx="' +
      x(v.time) +
      '" cy="' +
      y(v.angle) +
      '" r="8" stroke="#0a1726" stroke-width="3" fill="' +
      color +
      '"/>'
    dials +=
      '<g transform="translate(' +
      cx +
      ' ' +
      cy +
      ') rotate(' +
      f(v.angle) +
      ')"><path d="M0 0V-85" stroke="' +
      color +
      '" stroke-width="6"/><path d="M0 -112L-10 -80H10Z" fill="' +
      color +
      '"/></g>'
    dials += label(
      letter,
      cx + 43,
      cy + (sensor === 'mv' ? -18 : 40),
      color,
      24,
      'middle',
    )
  }
  svg(
    'momag',
    '火星太阳轨道系中的双星磁场钟角 · 以 2021-12-23 23:07:45 UTC 为零点，MAVEN 取第 356 行，天问一号取 UTC 最近记录',
    '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="' +
      r +
      '" fill="#112638" stroke="#455d72" stroke-width="2"/>' +
      dials +
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="6" fill="#fcf5e7"/>' +
      label('+Z', cx, 96, '#b9ced9', 21, 'middle') +
      label('+Y', 312, 238, '#b9ced9', 21) +
      chart,
  )
}
eclipse()
kepler()
momag()
// An optional home illustration must never be able to unload the app.
// Render exactly the reception demo's terrain once, outside the client bundle.
const profile = load('src/relay/ProfileCover.tsx').default
const markup = renderToStaticMarkup(createElement(profile))
assert.ok(markup.includes('viewBox="0 0 900 430"'))
assert.ok(markup.includes('几何通视。'))
saveDrawing(
  'relay',
  markup.replace(
    '<svg ',
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="430" ',
  ) + '\n',
)
