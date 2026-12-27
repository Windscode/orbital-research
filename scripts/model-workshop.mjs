// Exporters and geometry tests run offline and synchronously inspect meshes.
// Preload the exact same, statically named assembly imports as the browser.
import { fileURLToPath } from 'node:url'
import { loadTypeScript } from './load-typescript.mjs'
const source = (file) =>
  loadTypeScript(
    fileURLToPath(new URL('../src/' + file + '.ts', import.meta.url)),
  )
const { assembleVehicle, cameraFrame } = source('modelGeometry')
const { registeredModels, assemblyFor } = source('modelRegistry')
export { cameraFrame, registeredModels }
await Promise.all(registeredModels.map((id) => assemblyFor(id).load()))
export function buildVehicleModel(vehicle) {
  const builder = assemblyFor(vehicle.id).peek()
  if (!builder) throw Error('Missing assembly for ' + vehicle.id)
  return assembleVehicle(vehicle, builder)
}
