type EventRow = [time: number, x: number, y: number, pi: number, grade: number];
type GoodInterval = [start: number, stop: number];
type CurveRow = [time: number, halfWidth: number, duration: number, fraction: number,
  raw: number, background: number, net: number, errorNet: number, corrected: number, errorCorrected: number];

export type SwiftObservation = {
  format: string;
  eventHeader: {
    OBS_ID: string; TSTART: number; TSTOP: number; ONTIME: number; EXPOSURE: number;
    TRIGTIME: number; DEADC: number; TIMEDEL: number; TIMESYS: string;
  };
  curveTimeZero: number;
  sourceSky: [number, number];
  curveColumns: string[];
  eventColumns: string[];
  events: EventRow[];
  gti: GoodInterval[];
  curve: CurveRow[];
};

export function readSwiftObservation(value: unknown): SwiftObservation {
  const data = value as SwiftObservation;
  const h = data?.eventHeader;
  const validRows = (rows: unknown, n: number, fields: number) => Array.isArray(rows) && rows.length === n
    && rows.every(row => Array.isArray(row) && row.length === fields && row.every(Number.isFinite));
  if (data?.format !== 'swift-xrt-050315-v1' || h?.OBS_ID !== '00111063000'
    || data.eventColumns?.join() !== 'TIME,X,Y,PI,GRADE'
    || data.curveColumns?.join() !== 'TIME,XAX_E,TIMEDEL,FRACEXP,RATERAW,RATEBKG,RATENET,ERRORNET,RATECOR,ERRORCOR'
    || !validRows(data.events, 7330, 5) || !validRows(data.gti, 514, 2) || !validRows(data.curve, 105, 10)
    || !Array.isArray(data.sourceSky) || data.sourceSky.length !== 2 || !data.sourceSky.every(Number.isFinite)
    || ![h.TSTART,h.TSTOP,h.ONTIME,h.EXPOSURE,h.TRIGTIME,h.DEADC].every(Number.isFinite)
    || !(h.TSTOP > h.TSTART && h.ONTIME > 0 && h.EXPOSURE > 0) || data.curveTimeZero !== h.TRIGTIME) {
    throw new Error('Swift 观测记录版本或数据表不符合本案例');
  }
  return data;
}

export function halfHourWindows(data: SwiftObservation) {
  const {TSTART, TSTOP} = data.eventHeader;
  return Array.from({length: Math.ceil((TSTOP - TSTART) / 1800)}, (_, i) => {
    const start = TSTART + i * 1800;
    const stop = Math.min(start + 1800, TSTOP);
    const ontime = data.gti.reduce((total, [a, b]) => total + Math.max(0, Math.min(b, stop) - Math.max(a, start)), 0);
    return {start, stop, ontime};
  });
}

export const bands = [
  {label: '全部通道', low: 0, high: 1023}, {label: 'PI 30–149', low: 30, high: 149},
  {label: 'PI 150–1000', low: 150, high: 1000},
] as const;

export const mapSize = 125;
// One cell covers 8 × 8 sky pixels. Keep the same count scale in every view.
export const countColors = [
  [0, 12, 28, 33], [1, 57, 101, 105], [2, 100, 153, 142],
  [4, 169, 199, 154], [8, 232, 197, 120], [16, 252, 228, 171],
] as const;

export function fieldMap(data: SwiftObservation, start: number, stop: number, band: typeof bands[number]) {
  const cells = new Uint16Array(mapSize * mapSize);
  const indices: number[] = [];
  let plotted = 0;
  for (const [i, [time, x, y, pi]] of data.events.entries()) {
    if (time < start || time >= stop || pi < band.low || pi > band.high) continue;
    indices.push(i);
    // The X/Y columns use -1 for NULL. Such rows still contribute to the event count.
    if (x < 1 || x > 1000 || y < 1 || y > 1000) continue;
    const column = Math.floor((x - 1) / 8), row = mapSize - 1 - Math.floor((y - 1) / 8);
    cells[row * mapSize + column]++;
    plotted++;
  }
  return {cells, indices, count: indices.length, plotted};
}
