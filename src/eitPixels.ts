/** Read the signed 16-bit primary image of the five EIT Level 0.5 products. */
export function readEitPixels(raw: ArrayBuffer) {
  const bytes = new Uint8Array(raw)
  const decoder = new TextDecoder('ascii')
  const header = new Map<string, string>()
  for (let offset = 0; offset + 80 <= bytes.length; offset += 80) {
    const card = decoder.decode(bytes.subarray(offset, offset + 80))
    const key = card.slice(0, 8).trim()
    if (key === 'END') {
      const start = Math.ceil((offset + 80) / 2880) * 2880
      const width = Number(header.get('NAXIS1')),
        height = Number(header.get('NAXIS2'))
      if (
        header.get('BITPIX') !== '16' ||
        header.get('NAXIS') !== '2' ||
        width !== 1024 ||
        height !== 1024 ||
        Number(header.get('BSCALE') ?? 1) !== 1 ||
        Number(header.get('BZERO') ?? 0) !== 0 ||
        start + width * height * 2 > bytes.length
      )
        break
      const data = new DataView(raw, start, width * height * 2)
      return (x: number, y: number) => {
        if (
          !Number.isInteger(x) ||
          !Number.isInteger(y) ||
          x < 1 ||
          x > width ||
          y < 1 ||
          y > height
        )
          return null
        return data.getInt16(((y - 1) * width + x - 1) * 2, false)
      }
    }
    if (card.slice(8, 10) === '= ')
      header.set(key, card.slice(10).split('/')[0].trim())
  }
  throw new Error('文件未通过 EIT 图像尺寸与数据格式检查。')
}
export async function loadEitPixels(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('未能取得此帧文件。')
  let raw = await response.arrayBuffer()
  const bytes = new Uint8Array(raw)
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([raw])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    raw = await new Response(stream).arrayBuffer()
  }
  return readEitPixels(raw)
}
