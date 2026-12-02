export function readSamcamFits(bytes: ArrayBuffer) {
  const decoder = new TextDecoder('ascii')
  const header = new Map<string, string>()
  let offset = 0
  for (let pos = 0; pos + 80 <= bytes.byteLength; pos += 80) {
    const card = decoder.decode(new Uint8Array(bytes, pos, 80))
    const keyword = card.slice(0, 8).trim()
    if (keyword === 'END') {
      offset = Math.ceil((pos + 80) / 2880) * 2880
      break
    }
    if (card[8] === '=') header.set(keyword, card.slice(10).split('/')[0].trim())
  }
  const width = Number(header.get('NAXIS1')),
    height = Number(header.get('NAXIS2'))
  if (
    !offset ||
    Number(header.get('BITPIX')) !== -32 ||
    header.get('NAXIS') !== '2' ||
    width !== 1024 ||
    height !== 1024 ||
    offset + 4 * width * height > bytes.byteLength
  ) {
    throw new Error('文件不符合这份 SamCam 浮点主数组的布局')
  }
  const view = new DataView(bytes, offset, width * height * 4)
  const scale = Number(header.get('BSCALE') ?? 1),
    zero = Number(header.get('BZERO') ?? 0)
  function pixel(col: number, row: number) {
    if (
      !Number.isInteger(col) ||
      !Number.isInteger(row) ||
      col < 1 ||
      col > width ||
      row < 1 ||
      row > height
    )
      throw new Error('像元超出主数组')
    return view.getFloat32(((row - 1) * width + col - 1) * 4, false) * scale + zero
  }
  return { width, height, offset, pixel, exposureMs: Number(header.get('EXPTIME')) }
}
export type SamcamPlane = ReturnType<typeof readSamcamFits>
