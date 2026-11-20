import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const readJson = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const [study, media, vehicles] = await Promise.all([
  readJson('research/viking-camera-v19.json'), readJson('research/media-viking-v19.json'), readJson('research/vehicles.json'),
]);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

async function verifyPds(frame, image) {
  const response = await fetch(image.assetUrl, {signal: AbortSignal.timeout(30000)});
  assert.equal(response.status, 200, image.assetUrl);
  const file = Buffer.from(await response.arrayBuffer());
  assert.equal(sha256(file), frame.sourceSha256, 'Archived EDR changed');
  const header = file.subarray(0, 2650).toString('latin1');
  const values = Object.fromEntries([...header.matchAll(/^[ \t]*([\w^]+)[ \t]*=[ \t]*([^\r\n]+)/gm)].map(([,key,value]) => [key,value.trim().replace(/^"|"$/g, '')]));
  assert.equal(values.INSTRUMENT_NAME, 'CAMERA_2');
  assert.equal(values.PRODUCT_ID, frame.product);
  assert.equal(values.DATA_SET_ID, study.dataSet);
  assert.equal(values.START_TIME, `${study.day}T${frame.startUtc}Z`);
  assert.equal(values.STOP_TIME, `${study.day}T${frame.stopUtc}Z`);
  assert.equal(Number(values.PLANET_DAY_NUMBER), 0);
  assert.equal(Number(values.RECORD_BYTES) * Number(values.FILE_RECORDS), file.length);
  assert.equal(Number(values.LINE_SAMPLES), frame.width);
  assert.equal(Number(values.LINES), frame.height);
  assert.equal(parseFloat(values.START_AZIMUTH), frame.azimuth[0]);
  assert.equal(parseFloat(values.STOP_AZIMUTH), frame.azimuth[1]);
  assert.equal(parseFloat(values.CENTER_ELEVATION), frame.centerElevation);
  assert.equal(parseFloat(values.SAMPLING_PARAMETER_INTERVAL), frame.interval);
  assert.equal(values.FILTER_NAME, frame.filter);
  assert.equal(values.SAMPLE_BIT_MASK, '2#11111100#');
  assert.equal(Number(values.MISSING_SAMPLES), frame.missingColumns.length);
  assert.equal(Number(values.CHECKSUM), frame.checksum);
  const offset = (Number(values['^IMAGE']) - 1) * Number(values.RECORD_BYTES);
  assert.equal(sha256(file.subarray(offset)), frame.pixelSha256, 'EDR IMAGE differs from displayed pixels');
}

for (const frame of study.frames) {
  const image = media.find(item => item.id === frame.mediaId);
  assert.deepEqual(image.vehicleIds, [study.vehicleId]);
  const png = await readFile(new URL('public' + image.src, root));
  const {data, info} = await sharp(png).toColourspace('b-w').raw().toBuffer({resolveWithObject: true});
  assert.equal(info.width, frame.width);
  assert.equal(info.height, frame.height);
  assert.equal(sha256(data), frame.pixelSha256);
  const present = new Uint8Array(info.width);
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    assert.equal(data[i] % 4, 0, 'EDR has only six significant bits');
    sum += data[i];
    if (data[i]) present[i % info.width] = 1;
  }
  assert.equal(sum, frame.checksum);
  assert.deepEqual(Array.from(present, (value,i) => value ? 0 : i + 1).filter(Boolean), frame.missingColumns);
  for (const {name, x, y, dn} of frame.landmarks) assert.equal(data[(y - 1) * info.width + x - 1], dn, `${frame.product} / ${name}`);
  if (process.argv.includes('--upstream')) await verifyPds(frame, image);
}

const oldTemplate = /先固定本条目的任务阶段和构型|依据本页结构分解为|本页年份表示所述型号的重要首次飞行/;
for (const vehicle of vehicles) {
  assert.ok(!oldTemplate.test(JSON.stringify([vehicle.limitations, vehicle.inference])), `${vehicle.id}: generic template returned`);
  assert.ok(vehicle.limitations.length > 0);
}
for (const id of ['sputnik-1','explorer-1','parker-solar-probe','hayabusa2','landsat-1','viking-1-lander']) {
  const vehicle = vehicles.find(entry => entry.id === id);
  assert.ok(vehicle.dataProducts.length > 0 && vehicle.publicData.length >= 6);
}
const viking = vehicles.find(vehicle => vehicle.id === study.vehicleId);
const glb = await readFile(new URL('public/models/viking-1-lander.glb', root));
const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
for (const [part, names, count] of [
  ['cameras', ['scan-camera-fixed-body','scan-camera-moving-head','scan-camera-window','scan-camera-protection-post'], 2],
  ['footpads', ['landing-footpad-dish'], 3],
]) {
  assert.ok(viking.model.parts.some(item => item.id === part));
  assert.ok(viking.model.review.features.some(item => item.partId === part));
  const children = gltf.nodes.find(node => node.name === part).children.map(index => gltf.nodes[index]);
  for (const name of names) assert.equal(children.filter(node => node.name.startsWith(name)).length, count, name);
}
console.log('PASS: Viking source rasters, PDS checksums, missing scans, pixel samples and vehicle evidence.' + (process.argv.includes('--upstream') ? ' Both original PDS files verified online.' : ''));
