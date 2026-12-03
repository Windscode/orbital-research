import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';

const project = new URL('../', import.meta.url);
const getFile = path => readFile(new URL(path, project));
const publicFile = path => getFile('public' + path);
const parseJson = bytes => JSON.parse(bytes.toString('utf8'));
const digest = (bytes, algorithm = 'sha256') => createHash(algorithm).update(bytes).digest('hex');
const study = parseJson(await getFile('research/saturn-rings-v25.json'));
const photos = parseJson(await getFile('research/media-saturn-v25.json'));
const samples = parseJson(await publicFile(study.samples.path));
const pdsMd5 = {
  X: {table: '94401a72c56c5ba5c733c17ae6825be3', labelFile: '1e0a076cb4bb567a0ea3bd0ab9b4673d'},
  S: {table: 'a63225ab0b30b6e4d57e1fc52e08a974', labelFile: '45383eaeda49772e577e770809fbce4c'},
};

function labelValue(label, key) {
  const entry = label.split(/\r?\n/).find(line => line.split('=')[0].trim() === key);
  assert.ok(entry, 'Archive label is missing ' + key);
  return entry.slice(entry.indexOf('=') + 1).trim().split(/\s+/)[0].replaceAll('"', '');
}

const dateAt = seconds =>
  new Date(Date.parse('2005-05-03T00:00:00Z') + Math.floor(seconds * 1000)).toISOString();
const median = numbers => {
  const sorted = numbers.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

for (const file of study.downloads) {
  const data = await publicFile(file.path);
  assert.equal(data.length, file.bytes, file.name);
  assert.equal(digest(data), file.sha256, file.name);
}
assert.deepEqual(study.bands.map(band => band.label), ['X', 'S']);
assert.deepEqual(study.bands.map(band => band.wavelengthCm), [3.5574, 13.044]);
const native = {};
for (const band of study.bands) {
  for (const key of ['table', 'labelFile']) {
    const product = band[key];
    assert.equal(product.md5, pdsMd5[band.label][key]);
    assert.equal(digest(await publicFile(product.path), 'md5'), product.md5, product.name);
    assert.equal(new URL(product.sourceUrl).pathname.split('/').at(-1), product.name);
  }
  const label = (await publicFile(band.labelFile.path)).toString('ascii');
  assert.equal(labelValue(label, 'DATA_SET_ID'), study.datasetId);
  assert.equal(labelValue(label, 'RING_PROFILE_DIRECTION'), 'EGRESS');
  assert.equal(labelValue(label, 'DSN_STATION_NUMBER'), '43');
  assert.equal(labelValue(label, 'BAND_NAME'), band.label);
  assert.equal(Number(labelValue(label, 'WAVELENGTH')), band.wavelengthCm);
  assert.equal(Number(labelValue(label, 'RADIAL_RESOLUTION')), 10);
  assert.equal(Number(labelValue(label, 'RADIAL_SAMPLING_INTERVAL')), 2.5);
  assert.equal(Number(labelValue(label, 'LOWEST_DETECTABLE_OPACITY')), band.minDetectableTau);
  assert.equal(Number(labelValue(label, 'HIGHEST_DETECTABLE_OPACITY')), band.maxDetectableTau);
  const bytes = await publicFile(band.table.path);
  assert.equal(bytes.length, Number(labelValue(label, 'RECORD_BYTES')) * band.nativeRows);
  const records = bytes.toString('ascii').trimEnd().split('\r\n');
  assert.equal(records.length, Number(labelValue(label, 'FILE_RECORDS')));
  assert.equal(records.length, band.nativeRows);
  const byRadius = new Map();
  const thresholds = [];
  const baseline = [];
  for (let index = 0; index < records.length; index++) {
    const row = records[index].split(',').map(field => {
      assert.ok(field.trim().length > 0);
      return Number(field);
    });
    assert.equal(row.length, 13);
    assert.ok(row.every(Number.isFinite));
    const [radius, , , , , power, tau, , threshold, earth, ring, transmit, elevation] = row;
    assert.equal(radius, band.minKm + 2.5 * index);
    assert.ok(power > 0 && threshold > 0);
    assert.ok(transmit < ring && ring < earth && elevation < 0);
    const fromPower = -Math.log(power) * Math.sin(Math.abs(elevation) * Math.PI / 180);
    assert.ok(Math.abs(tau - fromPower) < 8e-7, 'Power/depth mismatch at ' + radius);
    byRadius.set(radius, row);
    thresholds.push(threshold);
    if (radius >= study.baseline.minKm && radius <= study.baseline.maxKm) baseline.push(tau);
  }
  assert.equal([...byRadius.keys()].at(-1), band.maxKm);
  assert.deepEqual([Math.min(...thresholds), Math.max(...thresholds)], band.thresholdRange);
  assert.equal(baseline.length, study.baseline.nativeRowsPerBand);
  const middle = median(baseline);
  assert.equal(study.baseline[band.id].median, middle);
  assert.equal(study.baseline[band.id].mad, median(baseline.map(n => Math.abs(n - middle))));
  native[band.label] = byRadius;
}

assert.deepEqual(samples.columns, ['radiusKm', 'tauX', 'tauS', 'powerX', 'powerS', 'thresholdX', 'thresholdS']);
assert.deepEqual(samples.columns, study.samples.columns);
assert.equal(samples.rows.length, 7129);
assert.equal(samples.rows.length, study.samples.rows);
assert.equal(samples.rows[0][0], samples.minKm);
assert.equal(samples.rows.at(-1)[0], samples.maxKm);
assert.equal(samples.stepKm, 10);
const sampled = new Map();
for (const [index, sample] of samples.rows.entries()) {
  const radius = sample[0];
  assert.equal(radius, samples.minKm + samples.stepKm * index);
  const x = native.X.get(radius);
  const s = native.S.get(radius);
  assert.deepEqual(x.slice(1, 5), s.slice(1, 5));
  assert.deepEqual(x.slice(9, 13), s.slice(9, 13));
  assert.deepEqual(sample, [radius, x[6], s[6], x[5], s[5], x[8], s[8]]);
  sampled.set(radius, sample);
}

for (const landmark of study.landmarks) {
  assert.ok(sampled.has(landmark.radiusKm));
  for (const band of study.bands) {
    const row = native[band.label].get(landmark.radiusKm);
    assert.deepEqual(landmark[band.id], {
      tau: row[6], power: row[5], threshold: row[8], belowNoiseFloor: row[6] >= row[8],
    });
    assert.equal(landmark.spacecraftTimeUtc, dateAt(row[11]));
    assert.equal(landmark.ringTimeUtc, dateAt(row[10]));
    assert.equal(landmark.earthTimeUtc, dateAt(row[9]));
  }
}
const bRing = sampled.get(107000);
assert.ok(bRing[1] > bRing[5] && bRing[2] > bRing[6]);
const gap = sampled.get(120000);
assert.ok(gap[1] < 0 && gap[2] < 0 && gap[3] > 1 && gap[4] > 1);
assert.deepEqual(sampled.get(125000).slice(1, 5), [0.7856057, 0.8230048, 0.1402111, 0.1276923]);

assert.equal(photos.length, 5);
assert.deepEqual(new Set(photos.map(photo => photo.id)), new Set(Object.values(study.media)));
for (const photo of photos) {
  for (const variant of [photo, ...(photo.compact ? [photo.compact] : [])]) {
    const bytes = await publicFile(variant.src);
    const image = await sharp(bytes).metadata();
    assert.equal(image.format, 'webp');
    assert.deepEqual([image.width, image.height], [variant.width, variant.height]);
    assert.equal(digest(bytes), variant.sha256);
  }
  assert.equal(new URL(photo.sourceUrl).hostname, 'science.nasa.gov');
  assert.ok(new URL(photo.assetUrl).hostname.endsWith('.nasa.gov'));
  assert.match(photo.originalSha256, /^[0-9a-f]{64}$/);
  assert.ok(photo.vehicleIds.includes('cassini'));
}
console.log('PASS: 57,407 native Cassini RSS records, 7,129 paired samples, six landmarks and five archival images.');
