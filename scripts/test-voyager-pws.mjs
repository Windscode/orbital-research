import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadTypeScript } from './load-typescript.mjs';

const { parseDensity, strongestBin, densityFiles, electronDensity } =
  loadTypeScript('src/voyagerPlasma.ts');
const base = 'public/data/voyager-pws/';
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const manifest = await json(base + 'sources.json');
for (const { name, bytes, sha256 } of manifest.files) {
  const raw = await readFile(base + name);
  assert.equal(raw.length, bytes, name);
  assert.equal(createHash('sha256').update(raw).digest('hex'), sha256, name);
}
const [one, two] = await Promise.all(
  densityFiles.map(async (stem) =>
    parseDensity(await readFile(base + stem + '.csv', 'utf8')),
  ),
);
assert.equal(one.length, 755);
assert.equal(new Set(one.map((r) => r.utc)).size, 748);
assert.equal(one.filter((r) => r.source === 'epo').length, 155);
assert.equal(one.filter((r) => r.source === 'qtn').length, 600);
assert.equal(one.filter((r) => r.b === null).length, 16);
assert.equal(one.filter((r) => r.radius === null).length, 6);
assert.equal(two.length, 5);
assert.equal(two.at(-1).b, null);
assert.equal(two.at(-1).radius, 140.659);
assert.equal(two[1].frequency, 3110);
assert.equal(two[1].density, 0.087);
assert.equal(electronDensity(3110).toFixed(3), '0.120');
const s = await json(base + 'spectrum.json');
assert.equal(s.epochs.length, 155);
assert.equal(s.receive.length, 155);
assert.equal(s.bins.length, 81);
assert.equal(s.bins[strongestBin(s.bins, s.average, 1800, 3240)], 2394);
assert.equal(s.bins[strongestBin(s.bins, s.average, 2484, 2628)], 2538);
const earlier = one.find((r) => r.utc.startsWith('2013-04-09'));
assert.equal(earlier.density, 0.079879);
assert.equal(earlier.frequency, 2538);
assert.equal(Date.parse(s.epochs[0]) - Date.parse(earlier.utc), 601601);
assert.equal(s.receive[0].slice(0, 19), '2013-04-25T13:05:04');

// Recompute three DFT bins directly from the lossless, real-cadence PCM export.
// This independent path does not use the FFT library or stored mean spectrum.
const wav = await readFile(base + 'captures.wav');
assert.equal(wav.toString('ascii', 36, 40), 'data');
assert.equal(wav.readUInt32LE(24), 28800);
const signalLength = 1584,
  frameStride = 8640;
assert.equal(wav.length - 44, 154 * frameStride + 1600);
const spectrumBins = [2394, 2520, 2538].map((hz) => ({
  index: s.bins.indexOf(hz),
  mean: 0,
  basis: Array.from({ length: signalLength }, (_, j) => {
    const taper = 0.5 * (1 - Math.cos((2 * Math.PI * j) / (signalLength - 1)));
    const angle = (2 * Math.PI * hz * j) / 28800;
    return [taper * Math.cos(angle), taper * Math.sin(angle)];
  }),
}));
for (let n = 0; n < 155; n++) {
  const begin = 44 + n * frameStride;
  assert(wav.subarray(begin, begin + 16).every((c) => c === 128));
  if (n < 154)
    assert(
      wav.subarray(begin + 1600, begin + frameStride).every((c) => c === 128),
    );
  const codes = Array.from(
    wav.subarray(begin + 16, begin + 1600),
    (c) => (c - 128) / 8,
  );
  assert(codes.every((c) => Number.isInteger(c) && Math.abs(c) % 2 === 1));
  const avg = codes.reduce((a, b) => a + b, 0) / signalLength;
  for (const bin of spectrumBins) {
    let real = 0,
      imag = 0;
    codes.forEach((code, i) => {
      real += (code - avg) * bin.basis[i][0];
      imag += (code - avg) * bin.basis[i][1];
    });
    const power = real * real + imag * imag;
    assert(
      Math.abs(power - s.power[n][bin.index]) < 0.00002,
      `DFT mismatch at capture ${n}`,
    );
    bin.mean += power / 155;
  }
}
for (const bin of spectrumBins)
  assert(Math.abs(bin.mean - s.average[bin.index]) < 0.00001);

const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts');
const voyager = (await json('research/vehicles.json')).find(
  (r) => r.id === 'voyager-1',
);
const model = buildVehicleModel(voyager, new THREE.Plane());
const elements = model.meshes.filter(
  (m) => m.userData.partId === 'pws' && m.name === 'pws-electric-element',
);
assert.equal(elements.length, 2);
const axes = elements.map((m) =>
  new THREE.Vector3(0, 1, 0).applyQuaternion(m.quaternion),
);
assert(Math.abs(axes[0].dot(axes[1])) < 1e-12);
const probes = ['inboard', 'outboard'].map((id) =>
  model.meshes.find(
    (m) => m.userData.partId === 'mag' && m.name === 'mag-' + id,
  ),
);
// Ness et al. §5.1 measures both LFM stations from the interface to the
// spacecraft. The inboard station is at approximately 0.57 of the 13 m boom.
const origin = model.meshes.find(m => m.name === 'mag-interface').position;
const [inner, outer] = probes.map(m => m.position.distanceTo(origin));
assert(Math.abs(outer - 13) < 1e-12);
assert(Math.abs(inner / outer - .57) < 1e-12);
for (const element of elements) {
  assert(Math.abs(element.geometry.parameters.height / outer - 10 / 13) < 1e-12);
}
const glb = await readFile('public/models/voyager-1.glb');
const scene = JSON.parse(
  glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'),
);
const names = (id) =>
  scene.nodes
    .find((n) => n.name === id)
    .children.map((i) => scene.nodes[i].name);
assert.equal(
  names('pws').filter((n) => n === 'pws-electric-element').length,
  2,
);
assert(
  names('mag').includes('mag-inboard') && names('mag').includes('mag-outboard'),
);
assert.deepEqual(
  (await json('public/models/voyager-1.json')).review,
  voyager.model.review,
);
model.meshes.forEach((m) => m.geometry.dispose());
model.materials.forEach((m) => m.dispose());
console.log(
  'Voyager PWS: 7 source files, 760 density marks, 155 time-tagged waveforms and antenna geometry verified.',
);
