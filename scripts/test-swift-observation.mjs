import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {loadTypeScript} from './load-typescript.mjs';

const dir = new URL('../public/data/swift-grb050315/', import.meta.url);
const {readSwiftObservation, halfHourWindows, fieldMap, bands} = loadTypeScript('src/swiftObservation.ts');
const data = readSwiftObservation(JSON.parse(await readFile(new URL('observation.json', dir), 'utf8')));
const review = JSON.parse(await readFile(new URL('../research/swift-observation-v17.json', import.meta.url)));
const catalog = await readFile(new URL(review.catalogRecord.snapshot, dir));
assert.equal(createHash('sha256').update(catalog).digest('hex'),review.catalogRecord.sha256);
const record = Buffer.from(catalog.toString('utf8').match(/<STREAM encoding="base64">([^<]+)<\/STREAM>/)[1],'base64');
// The selected catalog columns end with the double-precision all-mode exposure.
assert.equal(record.readDoubleBE(record.length-8),review.catalogRecord.xrtExposureSeconds);
const near = (a, b, epsilon = 1e-6) => assert.ok(Math.abs(a-b) < epsilon, `${a} != ${b}`);

// These specific products consist of an empty primary HDU and fixed-width
// binary tables. Read their 80-byte cards and 2880-byte blocks independently
// of Astropy to check that all the published numeric projections are original.
function extension(bytes, wanted) {
  const block = 2880;
  for (let start = 0; start < bytes.length;) {
    let card = start;
    const header = new Map();
    while (card < bytes.length) {
      const text = bytes.toString('ascii', card, card + 80);
      card += 80;
      if (text.slice(0,8).trim() === 'END') break;
      const key = text.slice(0,8).trim();
      if (text.slice(8,10) === '= ') {
        const value = text.slice(10).trim();
        header.set(key, value.startsWith("'") ? value.slice(1,value.indexOf("'",1)).trim() : value.split('/')[0].trim());
      }
    }
    const payload = Math.ceil(card/block)*block;
    const stride = Number(header.get('NAXIS1') || 0), rows = Number(header.get('NAXIS2') || 0);
    if (header.get('EXTNAME') === wanted) return {header, payload, stride, rows};
    start = payload + Math.ceil((stride * rows + Number(header.get('PCOUNT') || 0))/block)*block;
  }
  throw new Error('Missing table ' + wanted);
}
const raw = [];
for (const f of review.files) {
  const packed = await readFile(new URL(f.name, dir)), fits = gunzipSync(packed);
  assert.equal(packed.length, f.compressedBytes);
  assert.equal(fits.length, f.fitsBytes);
  assert.equal(createHash('sha256').update(packed).digest('hex'), f.sha256);
  assert.equal(createHash('sha256').update(fits).digest('hex'), f.fitsSha256);
  raw.push(fits);
}
const ev = extension(raw[0], 'EVENTS'), gti = extension(raw[0], 'GTI'), curve = extension(raw[1], 'RATEBIN');
assert.equal(ev.header.get('OBS_ID'), review.observationId);
assert.equal(ev.stride, 32);
assert.equal(ev.rows, data.events.length);
data.events.forEach((row,i) => {
  const at = ev.payload+i*ev.stride, file = raw[0];
  assert.deepEqual(row, [file.readDoubleBE(at),file.readInt16BE(at+8),file.readInt16BE(at+10),file.readInt32BE(at+24),file.readInt16BE(at+28)]);
});
assert.equal(gti.stride, 16);
assert.equal(gti.rows, data.gti.length);
data.gti.forEach(([a,b], i) => {
  assert.equal(a, raw[0].readDoubleBE(gti.payload+i*gti.stride));
  assert.equal(b, raw[0].readDoubleBE(gti.payload+i*gti.stride+8));
});
assert.equal(curve.rows, data.curve.length);
assert.equal(Number(curve.header.get('TIMEZERO')), data.curveTimeZero);
// Map every displayed RATEBIN name to its native column offset (doubles and floats).
const columns = new Map();
let offset = 0;
for(let i=1;i<=Number(curve.header.get('TFIELDS'));i++){
  const width = {'1D':8, '1E':4}[curve.header.get('TFORM'+i)];
  assert.ok(width);
  columns.set(curve.header.get('TTYPE'+i), {width,offset});
  offset+=width;
}
assert.equal(offset, curve.stride);
data.curve.forEach((row, i) => data.curveColumns.forEach((name, j) => {
  const col = columns.get(name), at = curve.payload+i*curve.stride+col.offset;
  assert.equal(row[j], col.width===8 ? raw[1].readDoubleBE(at) : raw[1].readFloatBE(at));
}));
const csv = (await readFile(new URL('ratebin.csv', dir),'utf8')).trimEnd().split(/\r?\n/);
assert.equal(csv[0], ['FITS_ROW',...data.curveColumns].join(','));
csv.slice(1).forEach((line,i)=>assert.deepEqual(line.split(',').map(Number),[i+1,...data.curve[i]]));
assert.equal(csv.length-1, data.curve.length);

const windows = halfHourWindows(data), {TSTART,TSTOP,ONTIME,EXPOSURE,DEADC} = data.eventHeader;
assert.equal(windows.length,32);
near(windows.reduce((sum,w)=>sum+w.ontime,0),ONTIME);
near(ONTIME*DEADC,EXPOSURE,1e-5); // DEADC is rounded to nine decimals in EVENTS.
near(windows[0].ontime,694.5221);
assert.equal(windows[1].ontime,0);
const full = fieldMap(data,TSTART,TSTOP,bands[0]);
assert.equal(full.count,7330); assert.equal(full.plotted,7327);
assert.equal(full.cells.reduce((sum,n)=>sum+n,0),full.plotted);
assert.equal(windows.reduce((sum,w)=>sum+fieldMap(data,w.start,w.stop,bands[0]).count,0),7330);
assert.equal(fieldMap(data,windows[0].start,windows[0].stop,bands[0]).count,2201);
assert.equal(fieldMap(data,windows[1].start,windows[1].stop,bands[0]).count,0);
assert.equal(fieldMap(data,TSTART,TSTOP,bands[1]).count,4064);
assert.equal(fieldMap(data,TSTART,TSTOP,bands[2]).count,2892);
near(data.curve.at(-1)[2]*data.curve.at(-1)[3],295.50,.1);
console.log('PASS Swift: original gzip/FITS hashes, all 7,330 events, 514 GTIs and 105 rate bins, CSV parity, live exposure, zero-coverage interval, null sky pixels and PI filters.');
