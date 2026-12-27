import { diffraction } from './wave'
self.onmessage = ({ data: { opd, labels, wave, key } }) => {
  try {
    const image = diffraction(opd, labels, wave)
    self.postMessage({ key, image }, { transfer: [image.chip.buffer] })
  } catch {
    self.postMessage({ key, error: true })
  }
}
