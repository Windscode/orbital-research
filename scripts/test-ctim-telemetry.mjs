import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { loadTypeScript } from './load-typescript.mjs';

const {
  manifest: m,
  apids,
  getLayout,
  splitPackets,
  readField,
  parseDaily,
  selection,
} = loadTypeScript('src/ctimPackets.ts');
const { taskDirectoryHash } = loadTypeScript('src/toolDirectoryRoute.ts');
const read = (file) => readFile(new URL('../public/data/ctim-telemetry/' + file, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const [bytes, xml, table, photo, license, toolList, taskList] = await Promise.all([
  ...['ctim-2021.ccsds', 'ctim-xtce.xml', 'ctim-l3-daily.txt', 'radiometer.webp', 'LASP-license.txt'].map(
    read,
  ),
  ...['library', 'tool-tasks-v16'].map((file) =>
    readFile(new URL('../research/' + file + '.json', import.meta.url), 'utf8'),
  ),
]);
for (const [name, buffer] of [
  ['ctim-2021.ccsds', bytes],
  ['ctim-xtce.xml', xml],
  ['ctim-l3-daily.txt', table],
])
  assert.equal(hash(buffer), m.sha256[name], name);
assert.equal(photo.toString('ascii', 8, 12), 'WEBP');
assert.match(license.toString(), /Redistribution and use in source and binary forms/);
const kit = await read('ctim-study.zip'),
  packed = [];
for (let pos = 0; kit.readUInt32LE(pos) === 0x04034b50; ) {
  assert.equal(kit.readUInt16LE(pos + 6), 0);
  assert.equal(kit.readUInt16LE(pos + 8), 8);
  const size = kit.readUInt32LE(pos + 18),
    nameEnd = pos + 30 + kit.readUInt16LE(pos + 26);
  const body = nameEnd + kit.readUInt16LE(pos + 28),
    name = kit.toString('ascii', pos + 30, nameEnd);
  assert.deepEqual(inflateRawSync(kit.subarray(body, body + size)), await read(name));
  packed.push(name);
  pos = body + size;
}
assert.deepEqual(packed.sort(), [
  'LASP-license.txt',
  'SOURCES.txt',
  'ctim-2021.ccsds',
  'ctim-l3-daily.txt',
  'ctim-xtce.xml',
  'verify.py',
]);
const packets = splitPackets(bytes),
  days = parseDaily(table.toString('ascii'));
assert.equal(packets.length, 1499);
assert.deepEqual(
  packets.reduce((sum, row) => ((sum[row.apid] = (sum[row.apid] ?? 0) + 1), sum), {}),
  { 1: 104, 20: 6, 32: 104, 33: 1, 34: 1, 39: 1, 41: 1147, 42: 72, 47: 63 },
);
assert.deepEqual(packets[0], { index: 0, start: 0, size: 114, apid: 1, sequence: 4064 });
assert.deepEqual(packets[159], { index: 159, start: 71106, size: 158, apid: 34, sequence: 4 });
assert.deepEqual(Array.from(bytes.subarray(15, 18)), [3, 172, 224]);
assert.deepEqual(
  apids.map((id) => getLayout(id).definedBits),
  [901, 272, 1264],
);

// The digest was generated with the original LASP decoder at the recorded commit.
const calculated = createHash('sha256');
let count = 0;
for (const packet of packets.filter((p) => apids.includes(p.apid))) {
  for (const [name, field] of Object.entries(getLayout(packet.apid).fields)) {
    const [offset, width] = field,
      raw = readField(bytes, packet, field);
    calculated.update(
      [packet.index, packet.start, packet.apid, packet.sequence, name, offset, width, raw].join(',') + '\n',
    );
    count++;
  }
}
assert.equal(count, 2089);
assert.equal(count, m.reference.fieldRows);
assert.equal(calculated.digest('hex'), m.reference.sha256);
assert.equal(readField(bytes, packets[0], getLayout(1).fields.ana_zynq_temp), 7527);
assert.equal(readField(bytes, packets[159], getLayout(34).fields.SHCOARSE), 481168702);
assert.equal(readField(Uint8Array.of(0xff, 0x60), { start: 0 }, [1, 10, true]), -5);
assert.throws(() => splitPackets(bytes.subarray(0, 113)));
assert.throws(() => splitPackets(bytes.subarray(0, 5)));
assert.throws(() => splitPackets(Uint8Array.of(0x10, 0, 0, 0, 0, 0, 0)));
assert.deepEqual(splitPackets(new Uint8Array()), []);

assert.equal(days.length, 515);
assert.equal(days.filter((day) => day.one > 0 && day.earth > 0).length, 225);
assert.equal(days.filter((day) => day.one === 0 && day.earth === 0).length, 290);
assert.ok(days.every((day) => day.provisional === 0));
const notes = table.toString('ascii').split('***END DATA DEFINITIONS***')[0];
assert.match(notes, /Column\s+5: Total Solar Irradiance \(TSI\) at 1-AU, W\/m\^2/);
assert.match(notes, /Column\s+10: Total Solar Irradiance at Earth distance, W\/m\^2/);
const july = days.find((d) => d.date === '2023-07-04');
assert.deepEqual([july.one, july.earth], [1362.3303, 1318.0189]);
assert.ok(days.filter((d) => d.one === 0).every((d) =>
  d.earth === 0 && d.oneUncertainty === 0 && d.earthUncertainty === 0,
));
assert.deepEqual(
  days.find((d) => d.date === '2022-08-05'),
  {
    date: '2022-08-05',
    one: 1362.0576,
    earth: 1323.5311,
    oneUncertainty: 0.2335,
    earthUncertainty: 0.227,
    provisional: 0,
  },
);
assert.throws(() => parseDaily('20220805 1'));
const route = '#/resources?task=telemetry-packets';
const restore = selection(route + '&packet=159&signal=SHCOARSE&sheet=product&day=2022-08-06', packets, days);
assert.equal(restore.field, 'SHCOARSE');
assert.equal(restore.apid, 34);
assert.equal(restore.sheet, 'product');
assert.equal(restore.day.one, 0);
for (const invalid of [
  '-2',
  'not-an-index',
  String(packets.find((p) => !apids.includes(p.apid)).index),
  '100000',
])
  assert.equal(
    selection(route + '&packet=' + invalid + '&signal=invalid', packets, days).field,
    'ana_zynq_temp',
  );
assert.equal(
  taskDirectoryHash(route + '&packet=159&signal=a&day=2022-08-05&sheet=product&q=xtce', 'ground'),
  '#/resources?task=ground&q=xtce',
);
const task = JSON.parse(taskList).find((task) => task.id === 'telemetry-packets');
assert.deepEqual(task.tools, ['space-packet-parser', 'ccsdspy', 'yamcs', 'openmct']);
assert.ok(task.tools.every((id) => JSON.parse(toolList).some((r) => r.id === id)));
console.log(
  'PASS CTIM: pinned originals, 1,499 packet boundaries, 2,089 LASP reference fields, signed and cross-byte readings, 515 daily rows, tool handoff and shareable selections.',
);
