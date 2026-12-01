import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadTypeScript} from './load-typescript.mjs';

const {
  readSession, clockTime, rangeKm, rmsMm, closestIndex, binShots, snapshotFile,
} = loadTypeScript('src/slrObservations.ts');
const expected = [
  ['greenbelt', 'b04ae1354208083381279c07deb557069c4a5fc655f12098d1b45d56a1c934b8', 'GODL', 11, 929],
  ['tsukuba', 'e0a2bcceffb3055a1be621b4f7a8aac054de41d6e925b34a729d8e857d90764b', 'TKBL', 6, 12751],
  ['simosato', 'a522f9bd12bc17d49fd951ed6c33780bec1dff2d4db575bebe6da985101d2154', 'SISL', 5, 89],
  ['simosato-full', '34caf303609c8c2e672231192e7670706d9ed0fd4c7d3d9c857c3974458d94b9', 'SISL', 0, 0],
];
const records = new Map();
for (const [name, sha, code, pointCount, returnCount] of expected) {
  const file = readFileSync('public/data/lageos-slr/' + snapshotFile(name));
  assert.equal(createHash('sha256').update(file).digest('hex'), sha, name);
  const parsed = readSession(file.toString('ascii'));
  records.set(name, parsed);
  assert.equal(parsed.code, code);
  assert.equal(parsed.date, '2026-12-01');
  assert.equal(parsed.wavelength, 532);
  assert.equal(parsed.stationDelay, 1);
  assert.equal(parsed.centerOfMass, 0);
  assert.equal(parsed.tropo, 0);
  assert.equal(parsed.points.length, pointCount);
  assert.equal(parsed.points.reduce((n, p) => n + p.returns, 0), returnCount);
  for (const p of [...parsed.points, ...parsed.shots]) {
    assert.equal(file.toString('ascii').split('\n')[p.lineNumber-1], p.raw);
    assert.ok(p.flightSeconds > 0 && p.flightSeconds < .1);
  }
}
const godl = records.get('greenbelt'), tkbl = records.get('tsukuba'), sisl = records.get('simosato');
assert.equal(godl.laserHz, 5);
assert.equal(tkbl.laserHz, 1000);
assert.deepEqual(godl.calibration.map(r => r.span),[1,2]);
assert.equal((godl.calibration[1].delayPs - godl.calibration[0].delayPs).toFixed(1), '-15.3');
assert.equal((tkbl.calibration[1].delayPs - tkbl.calibration[0].delayPs).toFixed(1), '1.0');
assert.equal(clockTime(godl.points[7].seconds, 3), '08:41:08.000');
assert.equal(clockTime(3599.9999, 3), '01:00:00.000');
assert.ok(Math.abs(rangeKm(godl.points[7].flightSeconds) - 7288.0710819786) < 1e-8);
assert.ok(Math.abs(rmsMm(98) - 14.689830442) < 1e-9);
assert.equal(godl.points[7].rmsPs, 98);
assert.ok(tkbl.points.every((p,i) => i === 0 || p.flightSeconds < tkbl.points[i-1].flightSeconds));
const shots = records.get('simosato-full').shots;
assert.equal(shots.length, 89);
const offsets = [99,1,-151,-2,248];
const reconstructed = sisl.points.flatMap((p,i) => {
  const bin = binShots(p,shots);
  assert.equal(bin.shots.length, p.returns);
  assert.equal(bin.end-bin.start, 120);
  assert.equal(bin.start % 120, 0);
  assert.equal(bin.shots.length, [2,4,18,29,36][i]);
  const same = bin.shots[closestIndex(bin.shots, p.seconds)];
  assert.equal(same.seconds, p.seconds);
  assert.equal(Math.round((same.flightSeconds-p.flightSeconds)*1e12), offsets[i]);
  return bin.shots;
});
assert.deepEqual(reconstructed, shots);
const selected = sisl.points[2], nearest = tkbl.points[closestIndex(tkbl.points, selected.seconds)];
assert.equal((selected.seconds-nearest.seconds).toFixed(6), '3.746212');
assert.equal(rangeKm(selected.flightSeconds-nearest.flightSeconds).toFixed(6), '321.195985');
assert.throws(() => readSession('h1 CRD 2 2026 12 1 9\nH9'), /CRD/);
console.log('Validated 3 LAGEOS-1 station arcs, 22 normal points, 89 full-rate returns, two-station time offsets and all 4 snapshot hashes.');
