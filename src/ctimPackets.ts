import manifest from '../research/ctim-telemetry-v21.json'

export { manifest }
export const apids = [1, 32, 34] as const
export type Apid = (typeof apids)[number]
export type Packet = {
  index: number
  start: number
  size: number
  apid: number
  sequence: number
}
export type Daily = {
  date: string
  one: number
  earth: number
  oneUncertainty: number
  earthUncertainty: number
  provisional: number
}
export type Field = [number, number, boolean]

export function getLayout(apid: Apid) {
  const layout = manifest.layouts[apid]
  return {
    definedBits: layout.definedBits,
    fields: layout.fields as unknown as Record<string, Field>,
  }
}
export function splitPackets(bytes: Uint8Array) {
  const packets: Packet[] = []
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let start = 0
  while (start < bytes.length) {
    if (bytes.length - start < 6) throw new Error('主头不完整')
    const id = data.getUint16(start),
      size = data.getUint16(start + 4) + 7
    if (id >>> 12 !== 0 || start + size > bytes.length)
      throw new Error('遥测包边界与文件不符')
    packets.push({
      index: packets.length,
      start,
      size,
      apid: id & 2047,
      sequence: data.getUint16(start + 2) & 16383,
    })
    start += size
  }
  return packets
}
export function readField(
  bytes: Uint8Array,
  packet: Packet,
  [offset, width, signed]: Field,
) {
  let value = 0
  for (let j = offset; j < offset + width; j++)
    value = value * 2 + ((bytes[packet.start + (j >> 3)] >> (7 - (j % 8))) & 1)
  return signed && value >= 2 ** (width - 1) ? value - 2 ** width : value
}
export function parseDaily(text: string): Daily[] {
  return text
    .split(/\r?\n/)
    .filter((row) => /^\s*\d/.test(row))
    .map((row) => {
      const cols = row.trim().split(/\s+/),
        s = cols[0].slice(0, 8)
      if (
        cols.length !== 15 ||
        !/^\d{8}$/.test(s) ||
        cols.some((v) => !Number.isFinite(Number(v)))
      )
        throw new Error('日产品列数或编码不符')
      return {
        date: s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6),
        one: +cols[4],
        oneUncertainty: +cols[8],
        earth: +cols[9],
        earthUncertainty: +cols[13],
        provisional: +cols[14],
      }
    })
}
export function selection(hash: string, packets: Packet[], days: Daily[]) {
  const p = new URLSearchParams(hash.split('?')[1])
  const request = p.get('packet'),
    index = request !== null && /^\d+$/.test(request) ? Number(request) : 0
  const packet =
    packets[index] && apids.some((a) => a === packets[index].apid)
      ? packets[index]
      : packets[0]
  const apid = packet.apid as Apid,
    fields = getLayout(apid).fields,
    requested = p.get('signal') ?? ''
  const field = Object.hasOwn(fields, requested)
    ? requested
    : { 1: 'ana_zynq_temp', 32: 'img_state', 34: 'img_frame_id_bin2d' }[apid]
  return {
    packet,
    apid,
    field,
    day:
      days.find((d) => d.date === p.get('day')) ?? days.find((d) => d.one > 0)!,
    sheet: p.get('sheet') === 'product' ? 'product' : 'packet',
  }
}
