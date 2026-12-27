import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTypeScript } from './load-typescript.mjs'

export const { modelUnitMetadata } = loadTypeScript(
  fileURLToPath(new URL('../src/modelUnits.ts', import.meta.url)),
)

function inspect(file) {
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(4), 2)
  assert.equal(file.readUInt32LE(8), file.length)
  assert.equal(file.toString('ascii', 16, 20), 'JSON')
  const end = 20 + file.readUInt32LE(12)
  assert.equal(file.toString('ascii', end + 4, end + 8), 'BIN\0')
  assert.equal(end + 8 + file.readUInt32LE(end), file.length)
  const document = JSON.parse(file.toString('utf8', 20, end))
  const roots = document.scenes[document.scene].nodes
  assert.equal(roots.length, 1)
  const meta = document.nodes[roots[0]].extras
  return { document, meta, tail: file.subarray(end) }
}

function putScale(meta, v) {
  assert.equal(meta.vehicleId, v.id)
  assert.equal(meta.physicalScaleKnown, false)
  assert.deepEqual(meta.provenance, [...v.sources, ...v.model.review.sources])
  // One stale generic label predates the SI version of this orbiter.
  // Changes to other dossiers require a regular export.
  if (v.id === 'tianwen-1' && !meta.coordinateScale &&
      meta.disclaimer.startsWith('本模型使用归一化展示单位')) {
    assert.equal(meta.disclaimer, meta.modelMetadata.disclaimer)
    meta.disclaimer = meta.modelMetadata.disclaimer = v.model.disclaimer
  }
  assert.equal(meta.disclaimer, v.model.disclaimer, v.id)
  assert.deepEqual(meta.modelMetadata, v.model, v.id)
  Object.assign(meta, modelUnitMetadata(v))
}

// Do not pass unchanged meshes through an exporter a second time. Copy all
// binary data with its original chunk header. The JSON chunk uses space padding.
export function rewriteModelUnits(file, v) {
  const { document, meta, tail } = inspect(file)
  putScale(meta, v)
  const json = Buffer.from(JSON.stringify(document), 'utf8')
  const n = Math.ceil(json.length / 4) * 4
  const header = Buffer.from(file.subarray(0, 20))
  header.writeUInt32LE(20 + n + tail.length, 8)
  header.writeUInt32LE(n, 12)
  const next = Buffer.concat([header, json, Buffer.alloc(n - json.length, 32), tail])
  const check = inspect(next)
  assert.deepEqual(check.document, document, v.id)
  assert(check.tail.equals(tail), v.id + ' changed binary chunk')
  return next
}

export async function refreshModelUnits(out, batch) {
  const indexFile = join(out, 'index.json')
  const index = JSON.parse(await readFile(indexFile, 'utf8'))
  const edits = []
  // Preflight the entire batch before the first write. This mode has no
  // thumbnail, renderer or manifest-recording side effects.
  for (const v of batch) {
    const entry = index.models.find(m => m.id === v.id)
    assert(entry, v.id)
    assert.deepEqual(entry.sources, v.sources, v.id)
    const glb = join(out, v.id + '.glb'), json = join(out, v.id + '.json')
    const file = await readFile(glb)
    assert.equal(entry.bytes, file.length, v.id)
    const previous = await readFile(json, 'utf8')
    const side = JSON.parse(previous)
    assert.equal(side.vehicleId, v.id)
    assert.equal(side.physicalScaleKnown, false)
    assert.deepEqual(side.review, v.model.review)
    assert.deepEqual(side.parts, v.model.parts)
    const next = rewriteModelUnits(file, v)
    const record = JSON.stringify({ ...side, ...modelUnitMetadata(v) }, null, 2)
    if (file.equals(next) && previous === record) continue
    edits.push([glb, next], [json, record])
    entry.bytes = next.length
  }
  for (const [path, data] of edits) await writeFile(path, data)
  if (edits.length) {
    index.generatedOn = new Date().toISOString().slice(0, 10)
    await writeFile(indexFile, JSON.stringify(index, null, 2))
  }
  console.log('GLB and companion coordinate records updated:', edits.length / 2)
}
