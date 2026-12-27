// VICAR image files for the Cassini WAC sample. All offsets are zero-based
// byte offsets into the complete IMG file, with one-based detector coordinates.
export const product = 'W1866600688_1'
export const imageFiles = { dn: product + '.IMG', iof: product + '_CALIB.IMG' }
export type VicarLayout = {
  label: number
  record: number
  headers: number
  prefix: number
  rows: number
  cols: number
  encoding: 'BYTE' | 'RIEEE' | 'IEEE'
}

// Shown before downloading the two files. Tests and the optional in-page
// check both verify these values against the attached VICAR labels.
export const layouts: Record<keyof typeof imageFiles, VicarLayout> = {
  dn: { label: 3144, record: 1048, headers: 1, prefix: 24, rows: 1024, cols: 1024, encoding: 'BYTE' },
  iof: { label: 4096, record: 4096, headers: 1, prefix: 0, rows: 1024, cols: 1024, encoding: 'RIEEE' },
}

const size = (g: VicarLayout) => g.encoding === 'BYTE' ? 1 : 4
export function pixelOffset(g: VicarLayout, row: number, col: number) {
  if (!Number.isInteger(row) || row < 1 || row > g.rows ||
      !Number.isInteger(col) || col < 1 || col > g.cols) throw new RangeError('Pixel outside frame')
  return g.label + (g.headers + row - 1) * g.record + g.prefix + (col - 1) * size(g)
}

// Deliberately limited to uncompressed, single-band BSQ rasters. Read only
// system labels so a later PROPERTY or processing task cannot override them.
export function openVicar(bytes: Uint8Array) {
  const ascii = new TextDecoder('ascii')
  const label = Number(/^LBLSIZE\s*=\s*(\d+)/.exec(ascii.decode(bytes.subarray(0, 48)))?.[1])
  if (!Number.isSafeInteger(label) || label < 32 || label > Math.min(bytes.length, 65536))
    throw new Error('Invalid VICAR label length')
  const head = ascii.decode(bytes.subarray(0, label)).split(/\b(?:PROPERTY|TASK)\s*=/)[0]
  const fields = Object.fromEntries(
    Array.from(head.matchAll(/\b([A-Z0-9_]+)\s*=\s*(?:'([^']*)'|(\d+))/g),
      ([, k, s, n]) => [k, s ?? n]),
  )
  if (fields.TYPE !== 'IMAGE' || fields.ORG !== 'BSQ' || fields.NB !== '1' ||
      fields.COMPRESS !== 'NONE' || fields.EOL !== '0') throw new Error('Unsupported VICAR layout')
  const encoding = fields.FORMAT === 'BYTE' ? 'BYTE'
    : fields.FORMAT === 'REAL' ? fields.REALFMT : ''
  if (encoding !== 'BYTE' && encoding !== 'IEEE' && encoding !== 'RIEEE')
    throw new Error('Unsupported VICAR encoding')
  const layout: VicarLayout = {
    label, record: Number(fields.RECSIZE), headers: Number(fields.NLB),
    prefix: Number(fields.NBB), rows: Number(fields.NL), cols: Number(fields.NS), encoding,
  }
  const { record, headers, prefix, rows, cols } = layout
  if (![record, headers, prefix, rows, cols].every(Number.isSafeInteger) ||
      rows < 1 || cols < 1 || record !== prefix + cols * size(layout) ||
      label + (rows + headers) * record !== bytes.length)
    throw new Error('Inconsistent VICAR dimensions')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  function pixel(row: number, col: number) {
    const offset = pixelOffset(layout, row, col)
    const value = encoding === 'BYTE' ? view.getUint8(offset) : view.getFloat32(offset, encoding === 'RIEEE')
    const hex = Array.from(bytes.subarray(offset, offset + size(layout)),
      n => n.toString(16).padStart(2, '0').toUpperCase()).join(' ')
    return { offset, value, hex }
  }
  return { layout, pixel }
}

export function sampleImage(key: keyof typeof imageFiles, bytes: Uint8Array) {
  const file = openVicar(bytes)
  const expected = layouts[key]
  for (const k of Object.keys(expected) as (keyof VicarLayout)[])
    if (file.layout[k] !== expected[k]) throw new Error('Unexpected image layout')
  return file
}
