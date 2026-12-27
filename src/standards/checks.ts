import documents from '../../research/document-revisions-v29.json'
const odm = documents.find((r) => r.id === 'ccsds-standards')!
export const correctedOdm = odm.url
export const previousOdm = odm.previous
export const simulationPlatform = [
  {
    name: 'ECSS-E-ST-40-07C Rev.1',
    url: 'https://ecss.nl/standard/ecss-e-st-40-07c-rev-1-simulation-modelling-platform-level-1-5-august-2025/',
  },
  {
    name: 'ECSS-E-ST-40-08C',
    url: 'https://ecss.nl/standard/ecss-e-st-40-08c-simulation-modelling-platform-level-2-5-august-2025/',
  },
]

// September 2026 Corrigendum 1, OCM Tables 6-4 and 6-6. This concerns
// distinct blocks inside ONE message, not the number of rows or OEM segments.
export function trajectoryKeys(trajectories: number, covariances: number) {
  if (
    !Number.isInteger(trajectories) ||
    trajectories < 1 ||
    !Number.isInteger(covariances) ||
    covariances < 0
  )
    throw new RangeError('无效的数据块数量')
  return {
    state: covariances > 0 && trajectories > 1,
    covariance: covariances === 0 ? null : trajectories > 1 || covariances > 1,
  }
}

export type DisplayRate = 30 | 60 | 120
export type Sample = { sample: number; sent: number }
export type Reading = {
  instant: number
  value: Sample | undefined
  age: number | undefined
}
export type Lane = { events: Sample[]; reads: Reading[] }
export function traceSchedule(hz: DisplayRate, sampleFirst: boolean) {
  // The simultaneous deadlines are integers on this grid, including the
  // renderer. Rounding to milliseconds first would change the program order.
  const ticks = 6000,
    perMs = 6
  const physics = ticks / 200,
    measurement = ticks / 50,
    command = ticks / 20,
    frame = ticks / hz
  const reference: Lane = { events: [], reads: [] },
    gated: Lane = { events: [], reads: [] }
  let steps = 0,
    frames = 0,
    latest: Sample | undefined
  function read(lane: Lane, instant: number) {
    const value = lane.events.at(-1)
    lane.reads.push({
      instant,
      value,
      age: value ? instant - value.sample : undefined,
    })
  }
  for (let tick = 0; tick < ticks; tick++) {
    const t = tick / perMs
    if (tick % physics === 0) steps++
    if (!sampleFirst && tick % command === 0) {
      read(reference, t)
      read(gated, t)
    }
    if (tick % measurement === 0) {
      latest = { sample: t, sent: t }
      reference.events.push(latest)
    }
    if (tick % frame === 0) {
      frames++
      if (latest && gated.events.at(-1)?.sample !== latest.sample)
        gated.events.push({ sample: latest.sample, sent: t })
    }
    if (sampleFirst && tick % command === 0) {
      read(reference, t)
      read(gated, t)
    }
  }
  return { reference, gated, steps, frames }
}

export function clockCsv(hz: DisplayRate, sampleFirst: boolean) {
  const { reference, gated } = traceSchedule(hz, sampleFirst)
  const rows = ['hz,priority,channel,control_ms,sample_ms,publish_ms,age_ms']
  for (const [channel, lane] of [
    ['direct', reference],
    ['render', gated],
  ] as const) {
    for (const { instant, value, age } of lane.reads)
      rows.push(
        [
          hz,
          sampleFirst ? 'publication' : 'control',
          channel,
          instant,
          value?.sample,
          value?.sent.toFixed(6),
          age,
        ].join(','),
      )
  }
  return rows.join('\r\n') + '\r\n'
}
