export const seisAxes = ['BHU', 'BHV', 'BHW'] as const;
export const eventStart = Date.UTC(2019, 4, 23, 2, 21);
export const eventEnd = eventStart + 8 * 60000;
export type SeisAxis = typeof seisAxes[number];
export type SeisTrace = { counts: number[]; times: number[]; recordCount: number; rate: number };
type TraceSet = Record<SeisAxis, SeisTrace>;

// SEED 2 Steim-2 words store signed differences, with X0 and Xn in the first frame.
// This reader accepts only the representation used in the frozen EarthScope excerpt.
function steim2(view: DataView, start: number, end: number, count: number) {
  const values = [view.getInt32(start + 4)];
  const last = view.getInt32(start + 8);
  let firstDifference = true;
  for (let frame = start; frame + 64 <= end && values.length < count; frame += 64) {
    const control = view.getUint32(frame);
    for (let index = frame === start ? 3 : 1; index < 16 && values.length < count; index++) {
      const code = (control >>> (30 - 2 * index)) & 3;
      if (code === 0) continue;
      const word = view.getUint32(frame + 4 * index);
      const selector = word >>> 30;
      const widths = code === 2 ? [0, 30, 15, 10] : [6, 5, 4, 0];
      const bits = code === 1 ? 8 : widths[selector];
      if (!bits) throw new Error('无效的 Steim-2 压缩字');
      const differences = code === 1 ? 4 : Math.floor(30 / bits);
      for (let n = differences - 1; n >= 0 && values.length < count; n--) {
        if (firstDifference) { firstDifference = false; continue; }
        const difference = ((word >>> (n * bits)) << (32 - bits)) >> (32 - bits);
        values.push((values[values.length - 1] + difference) | 0);
      }
    }
  }
  if (values.length !== count || values[count - 1] !== last) throw new Error('miniSEED 帧的末样值或样本数不符');
  return values;
}

export function readMarsMiniSeed(buffer: ArrayBuffer): TraceSet {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const ascii = (pos: number, length: number) => String.fromCharCode(...bytes.subarray(pos, pos + length)).trim();
  const traces = Object.fromEntries(seisAxes.map(axis => [axis, { counts: [], times: [], recordCount: 0, rate: 20 }])) as unknown as TraceSet;
  for (let pos = 0; pos < bytes.length;) {
    if (pos + 48 > bytes.length) throw new Error('miniSEED 记录头不完整');
    const axis = ascii(pos + 15, 3) as SeisAxis;
    const samples = view.getUint16(pos + 30);
    const dataOffset = view.getUint16(pos + 44);
    if (ascii(pos + 18, 2) !== 'XB' || ascii(pos + 8, 5) !== 'ELYSE' || ascii(pos + 13, 2) !== '02' || !seisAxes.includes(axis)) throw new Error('台站或通道代码不符');
    if (view.getInt16(pos + 32) !== 20 || view.getInt16(pos + 34) !== 1 || !samples || dataOffset < 64) throw new Error('记录的采样率或数据偏移不符');
    let length = 0, microseconds = 0;
    for (let offset = view.getUint16(pos + 46); offset;) {
      if (offset < 48 || offset + 8 > dataOffset || pos + offset + 8 > bytes.length) throw new Error('miniSEED 扩展头不完整');
      const type = view.getUint16(pos + offset);
      if (type === 1000) {
        if (bytes[pos + offset + 4] !== 11 || bytes[pos + offset + 5] !== 1 || bytes[pos + offset + 6] !== 9) throw new Error('未识别此记录的压缩或字序');
        length = 512;
      }
      if (type === 1001) microseconds = view.getInt8(pos + offset + 5);
      const next = view.getUint16(pos + offset + 2);
      if (next && next <= offset) throw new Error('miniSEED 扩展头次序异常');
      offset = next;
    }
    if (!length || pos + length > bytes.length || dataOffset >= length || dataOffset % 64 !== 0) throw new Error('miniSEED 记录长度不符');
    const utc = Date.UTC(view.getUint16(pos + 20), 0, view.getUint16(pos + 22), bytes[pos + 24], bytes[pos + 25], bytes[pos + 26]);
    const correction = bytes[pos + 36] & 2 ? 0 : view.getInt32(pos + 40) / 10;
    const start = utc + view.getUint16(pos + 28) / 10 + microseconds / 1000 + correction;
    const trace = traces[axis];
    const counts = steim2(view, pos + dataOffset, pos + length, samples);
    trace.counts.push(...counts);
    trace.times.push(...counts.map((_, i) => start + i * 1000 / trace.rate));
    trace.recordCount++;
    pos += length;
  }
  for (const axis of seisAxes) {
    const times = traces[axis].times;
    // A missing or overlapping sample would invalidate the moving window below.
    if (!times.length || times.some((time, i) => i > 0 && Math.abs(time - times[i - 1] - 50) >= 25)) throw new Error('三轴记录的时间连续性检查未通过');
    // Dropping a complete first or last record leaves all internal gaps intact.
    // The three 20 Hz streams have distinct, non-zero start offsets.
    const first = times[0], last = times[times.length - 1];
    if (times.length !== (eventEnd - eventStart) / 50 || first < eventStart || first >= eventStart + 50 ||
        last < eventEnd - 50 || last >= eventEnd) throw new Error('波形未覆盖 S0173a 的完整八分钟');
  }
  return traces;
}

export function shortPeriodCounts(counts: number[]) {
  const prefix = [0];
  for (const value of counts) prefix.push(prefix[prefix.length - 1] + value);
  // 101 equal-weight samples span 5.00 s between the first and last time tags at 20 Hz.
  return counts.map((value, i) => i < 50 || i + 50 >= counts.length ? null : value - (prefix[i + 51] - prefix[i - 50]) / 101);
}

export function nearestTime(times: number[], time: number) {
  let left = 0, right = times.length - 1;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (times[mid] < time) left = mid + 1;
    else right = mid;
  }
  return left > 0 && time - times[left - 1] <= times[left] - time ? left - 1 : left;
}

// The study windows intersect each trace. Treat the wall-clock end as exclusive for export.
export function timeWindow(times:number[], start:number, end:number) {
  let lo=nearestTime(times,start), hi=nearestTime(times,end);
  if(times[lo]<start)lo++;
  if(times[hi]>=end)hi--;
  return {lo,hi};
}
