import {
  defaultTrial,
  solve,
  type Mode,
  type Trial,
  type Triple,
} from './field'

export const rpwiPage = '#/research?view=rpwi'
export function addressing(trial: Trial) {
  const { mode, truth, bias, hidden, offset, channel } = trial
  return (
    rpwiPage +
    '&mode=' +
    mode +
    '&field=' +
    truth.join(',') +
    '&bias=' +
    bias +
    '&mv=' +
    offset +
    '&free=' +
    hidden.join(',') +
    '&channel=' +
    (channel + 1) +
    (trial.probe === null ? '' : '&lp=' + (trial.probe + 1))
  )
}
export function activeStudy(hash: string) {
  const [path, query] = hash.split('?')
  const q = new URLSearchParams(query)
  return (
    path === '#/research' &&
    q.get('view') === 'rpwi' &&
    !q.has('read') &&
    !q.has('model') &&
    !q.has('topic')
  )
}
export function parse(hash: string): Trial {
  const q = new URLSearchParams(hash.split('?')[1])
  const read = (k: string) => (q.getAll(k).length === 1 ? q.get(k)! : '')
  const sequence = (k: string, scale: number, defaults: number[]) => {
    const a = read(k).split(',')
    return a.length === defaults.length &&
      a.every(
        (s) =>
          /^-?[0-4](?:\.\d{1,2})?$/.test(s) &&
          Math.abs(+s) <= 4 &&
          Number.isInteger(+s * scale),
      )
      ? a.map((s) => Number(s) || 0)
      : defaults
  }
  const mode = read('mode'),
    bias = read('bias'),
    offset = read('mv'),
    probe = read('lp'),
    channel = read('channel')
  return {
    mode: /^[0-3]$/.test(mode) ? (Number(mode) as Mode) : defaultTrial.mode,
    truth: sequence('field', 4, defaultTrial.truth) as Triple,
    bias: bias === 'lp1' || bias === 'channel' ? bias : 'none',
    offset:
      /^-?[0-2](?:\.\d)?$/.test(offset) && Math.abs(+offset) <= 2
        ? Number(offset) || 0
        : defaultTrial.offset,
    hidden: sequence('free', 4, defaultTrial.hidden) as [number, number],
    probe: /^[1-4]$/.test(probe) ? Number(probe) - 1 : null,
    channel: /^[1-3]$/.test(channel) ? Number(channel) - 1 : 0,
  }
}
export function csv(trial: Trial) {
  const a = solve(trial)
  const { mode, truth, bias, offset, hidden } = trial
  const values = (v: number[]) => v.map((x) => Number(x.toFixed(12)))
  const fields = (name: string) =>
    ['x', 'y', 'z'].map((id) => name + '_' + id + '_mV_per_m')
  const header = [
    'source',
    'mode',
    'channel',
    'positive_lp',
    'negative_lp',
    'dx_m',
    'dy_m',
    'dz_m',
    'ideal_mV',
    'injected_at',
    'setting_mV',
    'shift_mV',
    'measured_mV',
    'residual_mV',
    'rank',
    ...fields('truth'),
    ...fields('minimum_norm'),
    ...fields('alternative'),
    'free_1_mV_per_m',
    'free_2_mV_per_m',
  ]
  return (
    [
      header,
      ...a.pairs.map(([i, j], k) => [
        'synthetic_urf_geometry',
        mode,
        k + 1,
        i + 1,
        j + 1,
        ...a.rows[k],
        ...values([a.ideal[k]]),
        bias,
        offset,
        ...values([a.shifts[k], a.measured[k], a.residual[k]]),
        a.rank,
        ...truth,
        ...values(a.field),
        ...values(a.possible),
        a.blind[0] ? hidden[0] : '',
        a.blind[1] ? hidden[1] : '',
      ]),
    ]
      .map((row) => row.join(','))
      .join('\r\n') + '\r\n'
  )
}
