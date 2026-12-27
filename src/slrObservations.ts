// Pad identifiers follow the ILRS station headers in the three archived sessions.
export const stations = [
  { id: 'greenbelt', name: '格林贝尔特', english: 'Greenbelt', code: 'GODL', region: '美国 · 马里兰州', normalId: '1186330', pad: '7105', defaultPoint: 8 },
  { id: 'tsukuba', name: '筑波', english: 'Tsukuba', code: 'TKBL', region: '日本 · 茨城县', normalId: '1186399', pad: '7306', defaultPoint: 4 },
  { id: 'simosato', name: '下里', english: 'Simosato', code: 'SISL', region: '日本 · 和歌山县', normalId: '1186419', pad: '7838', defaultPoint: 3 },
] as const;

export type StationId = typeof stations[number]['id'];
export const archiveDate = '2026-12-01';
export const fullRateArchive = 'https://edc.dgfi.tum.de/en/data/frd2/1169452/';
export const recordSource = (station: typeof stations[number]) => `https://edc.dgfi.tum.de/en/data/npt2/${station.normalId}/`;
export const snapshotFile = (id: StationId | 'simosato-full') => `${id}-20261201.crd`;

type Row = { line: string; lineNumber: number; fields: string[] };
type Observation = { raw: string; lineNumber: number; seconds: number; flightSeconds: number };
export type Shot = Observation;
export type NormalPoint = Observation & { windowSeconds: number; returns: number; rmsPs: number; returnPercent: number };
export type Session = ReturnType<typeof readSession>;
export type Dataset = { normal: Record<StationId, Session>; full: Session };

function numeric(row: Row, index: number) {
  const value = row.fields[index];
  if (!value || !Number.isFinite(Number(value))) throw new Error(`CRD 第 ${row.lineNumber} 行数值缺失`);
  return Number(value);
}

function observation(row: Row): Observation {
  if (numeric(row, 4) !== 2) throw new Error('本次实验需要以地面发射时刻为历元的记录');
  const seconds = numeric(row, 1), flightSeconds = numeric(row, 2);
  if (seconds < 0 || seconds >= 86400 || flightSeconds <= 0) throw new Error(`CRD 第 ${row.lineNumber} 行历元或双程光时超出范围`);
  return { raw: row.line, lineNumber: row.lineNumber, seconds, flightSeconds };
}

export function readSession(text: string) {
  const rows: Row[] = text.split(/\r?\n/).map((line, i) => ({
    line, lineNumber: i + 1, fields: line.trim().split(/\s+/),
  })).filter(row => row.line.trim());
  const of = (tag: string) => rows.filter(row => row.fields[0].toUpperCase() === tag);
  const first = (tag: string) => {
    const found = of(tag)[0];
    if (!found) throw new Error(`CRD 档案缺少 ${tag} 记录`);
    return found;
  };
  const config = first('C0'), station = first('H2'), satellite = first('H3'), header = first('H4');
  const kind = numeric(header, 1);
  if (first('H1').fields[2] !== '2' || satellite.fields[2] !== '7603901' || numeric(header, 20) !== 2 ||
      ![0, 1].includes(kind) || of('H4').length !== 1 || !of('H8').length || !of('H9').length) {
    throw new Error('档案与 LAGEOS-1 双程观测格式不符');
  }
  const points: NormalPoint[] = of('11').map(row => ({
    ...observation(row), windowSeconds: numeric(row, 5), returns: numeric(row, 6),
    rmsPs: numeric(row, 7), returnPercent: numeric(row, 11),
  }));
  const met = of('20').map(row => ({ seconds: numeric(row, 1), hPa: numeric(row, 2), kelvin: numeric(row, 3), humidity: numeric(row, 4) }));
  const shots = of('10').map(observation);
  // These snapshots each cover one UTC day and one H4 session. CRD types
  // 0 and 1 require different records. Never treat a missing row as zero.
  if (kind === 1 ? !points.length || shots.length : !shots.length || points.length) {
    throw new Error('CRD 观测记录缺失或与 H4 类型不符');
  }
  const samples = kind === 1 ? points : shots;
  if (samples.some((s, i) => i > 0 && s.seconds <= samples[i - 1].seconds) ||
      points.some(p => p.windowSeconds <= 0 || !Number.isInteger(p.returns) || p.returns < 1 ||
        p.rmsPs < 0 || p.returnPercent < 0 || p.returnPercent > 100)) {
    throw new Error('CRD 历元顺序或标准点字段异常');
  }
  if (!met.length || met.some(m => m.seconds < 0 || m.seconds >= 86400 || m.hPa <= 0 ||
      m.kelvin <= 0 || m.humidity < 0 || m.humidity > 100)) throw new Error('CRD 气象记录缺失或超出范围');
  const calibration = of('41').map(row => ({
    seconds: numeric(row, 1), delayPs: numeric(row, 7), span: numeric(row, 16), lineNumber: row.lineNumber,
  }));
  return {
    code: station.fields[1], pad: station.fields[2], wavelength: numeric(config, 2),
    primaryNm: numeric(first('C1'), 4), laserHz: numeric(first('C1'), 5),
    detector: first('C2').fields[3], timer: first('C3').fields[5],
    date: header.fields.slice(2, 5).map((n, i) => i ? n.padStart(2, '0') : n).join('-'),
    header: header.line, tropo: numeric(header, 15), centerOfMass: numeric(header, 16),
    stationDelay: numeric(header, 18), passRmsPs: numeric(first('50'), 2),
    points, shots, met, calibration,
  };
}

const c = 299792458;
export const rangeKm = (flightSeconds: number) => flightSeconds * c / 2000;
export const rmsMm = (ps: number) => ps * c / 2e9;

export function clockTime(seconds: number, decimals = 0) {
  const scale = 10 ** decimals, rounded = Math.round(seconds * scale);
  const whole = Math.floor(rounded / scale);
  const parts = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60].map(v => String(v).padStart(2, '0'));
  return parts.join(':') + (decimals ? '.' + String(rounded % scale).padStart(decimals, '0') : '');
}

export function closestIndex<T extends {seconds: number}>(rows: T[], seconds: number) {
  return rows.reduce((best, row, i) => Math.abs(row.seconds - seconds) < Math.abs(rows[best].seconds - seconds) ? i : best, 0);
}

export function binShots(point: NormalPoint, shots: Shot[]) {
  const start = Math.floor(point.seconds / point.windowSeconds) * point.windowSeconds;
  return { start, end: start + point.windowSeconds, shots: shots.filter(row => row.seconds >= start && row.seconds < start + point.windowSeconds) };
}

/** Validate this four-file experiment before it enters the shared cache.
 * Counts and correction flags describe these deliveries, not CRD in general. */
export function checkedObservations(data: Dataset) {
  const pointCounts = {greenbelt: 11, tsukuba: 6, simosato: 5};
  for (const station of stations) {
    const session = data.normal[station.id];
    const sessions = station.id === 'simosato' ? [session, data.full] : [session];
    if (session.points.length !== pointCounts[station.id] || sessions.some(s =>
      s.code !== station.code || s.pad !== station.pad || s.date !== archiveDate ||
      s.tropo !== 0 || s.centerOfMass !== 0 || s.stationDelay !== 1)) {
      throw new Error('CRD 站号、日期、标准点数量或改正标志不符');
    }
  }
  const {shots} = data.full;
  const covered = new Set<Shot>();
  for (const p of data.normal.simosato.points) {
    const bin = binShots(p, shots);
    if (p.windowSeconds !== 120 || bin.shots.length !== p.returns || !bin.shots.some(s => s.seconds === p.seconds)) {
      throw new Error('下里标准点与全速率回波未能按窗口和发射历元配对');
    }
    bin.shots.forEach(s => covered.add(s));
  }
  if (shots.length !== 89 || covered.size !== shots.length) throw new Error('下里全速率档案覆盖不完整');
  return data;
}
