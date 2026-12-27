import { inflateSync } from 'node:zlib'
import { loadTypeScript as load } from './load-typescript.mjs'
import { readFileSync } from 'node:fs'
const file = (name) =>
  readFileSync(new URL('../public/data/' + name, import.meta.url))
const read = (x) => JSON.parse(file(x + '.json'))
export function material() {
  const K = load('src/k2/analysis.ts')
  const k2 = load('src/k2/archive.ts').unpack(
    read('k2/c05'),
    inflateSync(file('k2/c05.bin')),
  )
  const H = load('src/hiric/geometry.ts'),
    hi = H.validate(read('hiric/geometry'))
  const S = load('src/slrForecast/analysis.ts').readStudy(
    read('slr-forecast/forecast'),
  ).passes[0]
  const O = load('src/eclipse/optics.ts'),
    R = load('src/eclipse/view.ts'),
    G = load('src/eclipse/geometry.ts')
  const ecl = G.checkSky(read('eclipse/skies'))
  const n = H.observe(hi.epochs[2], H.defaultView),
    parallax = H.settingsAudit(hi)
  const count = {}
  for (const q of k2.stars[0].quality) count[q] = (count[q] ?? 0) + 1
  const audit = K.readerAudit(k2, 0, 'default'),
    full = K.readerAudit(k2, 0, 'none')
  const precision = (v) => Number(v.toFixed(8))
  const figures = {
    bands: ecl.bands.map((b) => [b.centerNm, b.alpha]),
    quality: {
      mask: K.readerMasks.default,
      fire: K.FIRE,
      possible: K.MAYBE,
      dump: K.DUMP,
      counts: Object.entries(count).map(([x, n]) => [Number(x), n]),
    },
    ranges: S.points.map((r) =>
      [r.main.residual, r.alternate.residual].map(precision),
    ),
    motion: hi.epochs.map((e) => {
      const { project, start, end } = H.observe(e, H.defaultView)
      return [
        project(start.spacecraft.ray),
        project(end.spacecraft.ray),
        project(end.mars.ray),
      ].map((v) => v.map(precision))
    }),
  }
  const print = (fmt) => fmt.toFixed(3)
  function checkProse(printed) {
    const { baseline: b } = R
    const energy = O.expose(ecl, { ...b, shutter: 1200 }, 30864)
    const t = (station) =>
      R.formatTime(G.contacts(ecl, { ...b, station })[2], 2)
    printed(
      'finite-sun',
      t('center'),
      t('lander'),
      ...ecl.bands
        .flatMap(({ alpha: p }) => [0.2 ** (1 + p / 2), 1 - 0.8 ** (1 + p / 2)])
        .map(R.pct),
      ...O.expose(ecl, b, b.t).now.plain.map((x) => R.pct(x)),
      energy.three[0].toFixed(2) + ' μJ',
      energy.energy[0].toFixed(2) + ' μJ',
    )
    printed(
      'quality-mask',
      K.readerMasks.default,
      K.FIRE,
      K.DUMP,
      k2.stars[0].quality[108605 - k2.meta.first],
      full.pixel,
      audit.pixel,
      full.curve,
      full.gaps[0],
      full.fire,
      K.season(k2).group.slots.length,
      full.unload,
      K.zoom(k2, 30).roll.length,
    )
    printed(
      'angular-motion',
      print(n.start.parallax),
      Math.round(n.start.transverse),
      print(n.mars.angle),
      print(n.spacecraft.angle),
      print(n.mars.sweep),
      print(n.selected.sweep),
      print(n.drift.lengthDifference / hi.pixelArcsec),
      n.drift.total.toFixed(4),
      n.drift.lengthDifference.toFixed(4),
      print(parallax.time.arcsec),
      print(parallax.light.arcsec),
      n.selected.single.toFixed(2),
    )
    const mid = S.points[2],
      m = mid.main
    printed(
      'range-residual',
      ...[
        m.observed,
        m.observed - m.instant,
        m.instant - m.geometry,
        m.optical,
        m.gravity,
        m.com,
        m.bias,
        m.residual,
        mid.alternate.residual,
        m.residual - mid.alternate.residual,
        ...S.points
          .filter((_, i) => i === 0 || i === 4)
          .flatMap((p) => [p.main.residual, p.alternate.residual]),
      ].map(print),
    )
  }
  return { figures, checkProse }
}
