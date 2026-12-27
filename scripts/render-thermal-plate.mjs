import { mkdirSync, writeFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const { defaults, observations, receive, invert } = loadTypeScript(
  'src/inference/thermal.ts',
)
const highlight = '#87dfd1'
const x = (v) => Math.round((72 + (660 * (v - 0.1)) / 7.9) * 10) / 10
const y = (p) => Math.round((370 - (255 * (p - 55)) / 60) * 10) / 10
const path = (a) => 'M' + a.map(([g, p]) => x(g) + ',' + y(p)).join('L')
const values = (a) => a.filter((_, i) => i % 3 === 0 || i === a.length - 1)
export function plate() {
  const rows = receive(defaults.site, defaults.q)
  const result = invert(observations(rows, defaults), defaults.q)
  const bands = result.bands
    .map(({ part, gMin, gMax }) => {
      const chosen = values(part)
      const curve = [
        ...chosen.map((f) => [f.g, f.high]),
        ...chosen.map((f) => [f.g, f.low]).reverse(),
      ]
      return (
        '<path fill="#173d4a" d="M' +
        x(gMin) +
        ' 110H' +
        x(gMax) +
        'V370H' +
        x(gMin) +
        'Z"/>' +
        '<path d="' +
        path(curve) +
        'Z" fill="' +
        highlight +
        '" stroke="' +
        highlight +
        '" stroke-width="2"/>' +
        '<text x="' +
        x((gMin + gMax) / 2) +
        '" y="96" fill="' +
        highlight +
        '" font-size="25">' +
        gMin.toFixed(2) +
        ' – ' +
        gMax.toFixed(2) +
        '</text>'
      )
    })
    .join('\n')
  const tracks = [4, 6]
    .map((id) => {
      const r = invert(
        observations(rows, { ...defaults, packets: [id] }),
        defaults.q,
      )
      return (
        '<path d="' +
        path(values(r.fits).map((f) => [f.g, f.power])) +
        '" fill="none" stroke="' +
        (id === 4 ? '#ffb07b' : '#ffffff') +
        '" stroke-width="1.7" ' +
        (id === 4 ? '' : 'stroke-dasharray="7 6"') +
        '/>'
      )
    })
    .join('\n')
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480" role="img" aria-labelledby="t d">',
    '<title id="t">温度遥测的两段可行热导</title>',
    '<desc id="d">合成试验第 4、6 包的 A 端温度。两条线分别通过各次测温的中心值，青色示出两次量化范围的交集。</desc>',
    '<rect width="800" height="480" fill="#112739"/>',
    '<g font-family="system-ui,sans-serif" font-size="21" text-anchor="middle" fill="#d3e4ec">',
    '<text x="72" y="47" text-anchor="start">P / W</text>',
    '<path d="M433 40h34" stroke="#ffb07b" stroke-width="3"/><text x="521" y="47">13 s</text>',
    '<path d="M592 40h34" stroke="#ffffff" stroke-width="3" stroke-dasharray="6 4"/><text x="682" y="47">21 s</text>',
    bands,
    ...[60, 70, 80, 90, 100, 110].map(
      (p) =>
        '<path d="M72 ' +
        y(p) +
        'H732" stroke="#97c2d3" opacity=".27"/><text x="59" y="' +
        (y(p) + 7) +
        '" text-anchor="end">' +
        p +
        '</text>',
    ),
    ...[0.1, 2, 4, 6, 8].map(
      (g) =>
        '<path d="M' +
        x(g) +
        ' 110V370" stroke="#97c2d3" stroke-dasharray="3 6" opacity=".4"/><text y="401" x="' +
        x(g) +
        '">' +
        g +
        '</text>',
    ),
    tracks,
    '<text x="403" y="447" font-size="23">G / (W/K)</text>',
    '</g></svg>',
    '',
  ].join('\n')
}
if (process.argv.includes('--write')) {
  const dir = 'public/images/thermal-inference'
  mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/branches.svg', plate())
}
