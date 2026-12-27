/** An axial, closed-system transfer. The only event measurement here is an
 * approximate total of 250 kg. All masses and stations are hypothetical. */
export const eventMass = 250
export const lengths = { ship: 10.6, target: 10.41 }
export const fields = {
  donor: {
    label: '天舟初始质量',
    min: 9500,
    max: 13000,
    step: 100,
    unit: 'kg',
    initial: 12000,
  },
  receiver: {
    label: '天宫初始质量',
    min: 7000,
    max: 9500,
    step: 100,
    unit: 'kg',
    initial: 8000,
  },
  out: {
    label: '供方贮箱距接口',
    min: 5.5,
    max: 9.5,
    step: 0.1,
    unit: 'm',
    initial: 8,
  },
  into: {
    label: '受方贮箱距接口',
    min: 5.5,
    max: 9.5,
    step: 0.1,
    unit: 'm',
    initial: 8,
  },
  moved: {
    label: '已转移质量',
    min: 0,
    max: eventMass,
    step: 1,
    unit: 'kg',
    initial: eventMass,
  },
}
export type Field = keyof typeof fields
export type Settings = Record<Field, number> & { frame: 'dock' | 'free' }
export const keys = Object.keys(fields) as Field[]
export const initial: Settings = {
  donor: fields.donor.initial,
  receiver: fields.receiver.initial,
  out: fields.out.initial,
  into: fields.into.initial,
  moved: fields.moved.initial,
  frame: 'dock',
}

export function loadTransfer(hash: string): Settings {
  const p = new URLSearchParams(hash.split('?')[1])
  const state = { ...initial }
  for (const key of keys) {
    const s = p.get(key)
    if (!s || !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) continue
    const n = Number(s)
    const { min, max, step } = fields[key]
    if (Number.isFinite(n) && n >= min && n <= max)
      state[key] = +(min + Math.round((n - min) / step) * step).toFixed(1)
  }
  state.frame = p.get('frame') === 'free' ? 'free' : 'dock'
  return state
}

export function transferHash(state: Settings, hash: string) {
  const p = new URLSearchParams(hash.split('?')[1])
  p.set('experiment', 'refuel')
  for (const key of [...keys, 'frame'] as const) {
    if (state[key] === initial[key]) p.delete(key)
    else p.set(key, String(state[key]))
  }
  return '#/lab?' + p.toString()
}

export function calculate(s: Settings, q = s.moved) {
  const { donor, receiver, out, into } = s
  for (const key of keys) {
    const n = key === 'moved' ? q : s[key]
    if (!Number.isFinite(n) || n < fields[key].min || n > fields[key].max)
      throw new RangeError(key)
  }
  const mass = donor + receiver
  const span = out + into
  // Initial body centres are assumed to be at mid-length, inclusive of fuel.
  const start = (-donor * lengths.ship + receiver * lengths.target) / (2 * mass)
  const moment = q * span
  const shift = moment / mass
  const center = start + shift
  // Parallel-axis theorem for transverse inertia. Work in changes so that
  // unknown intrinsic inertias of the rest of both spacecraft cancel.
  const aboutDock = q * (into - out) * span
  const deltaI = moment * (into - out - 2 * start - shift)
  const peak = (mass * ((into - out) / 2 - start)) / span
  const floating = s.frame === 'free'
  return {
    mass,
    span,
    start,
    moment,
    shift,
    center,
    aboutDock,
    deltaI,
    peak,
    donor: donor - q,
    receiver: receiver + q,
    dockX: floating ? -shift : 0,
    centerX: floating ? start : center,
    donorCenter: ((-donor * lengths.ship) / 2 + q * out) / (donor - q),
    receiverCenter:
      ((receiver * lengths.target) / 2 + q * into) / (receiver + q),
  }
}

export function transferSeries(s: Settings) {
  return Array.from({ length: eventMass + 1 }, (_, q) => ({
    q,
    ...calculate(s, q),
  }))
}

export function transferCsv(s: Settings) {
  const rows = [
    [
      'transfer_kg',
      'donor_kg',
      'receiver_kg',
      'mass_kg',
      'x_donor_tank_m',
      'x_receiver_tank_m',
      'x_donor_com_m',
      'x_receiver_com_m',
      'x0_m',
      'x_com_body_m',
      'dx_com_body_m',
      'dx_interface_free_m',
      'delta_moment_kg_m',
      'delta_I_dock_kg_m2',
      'delta_I_com_kg_m2',
      'selected_row',
      'model',
      'event_reference',
    ],
    ...transferSeries(s).map((p) => [
      p.q,
      p.donor,
      p.receiver,
      p.mass,
      -s.out,
      s.into,
      p.donorCenter,
      p.receiverCenter,
      p.start,
      p.center,
      p.shift,
      -p.shift,
      p.moment,
      p.aboutDock,
      p.deltaI,
      Number(p.q === s.moved),
      'axial_midpoints_synthetic',
      'https://www.cmse.gov.cn/ztbd/xwzt/kjsysfxrw/rwdt/201709/t20170916_39731.html',
    ]),
  ]
  return (
    rows
      .map((row) =>
        row
          .map((n) => (typeof n === 'number' ? Number(n.toFixed(10)) : n))
          .join(','),
      )
      .join('\r\n') + '\r\n'
  )
}
