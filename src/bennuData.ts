export interface ContactFrame {
  src: string
  thumbnail: string
  registryUrl: string
  alt: string
  title: string
  caption: string
  stage: string
  sourceIndex: number
  timeLabel: string
}
export interface ContactSample {
  frameIndex: number
  file: string
  labelFile: string
  sourceUrl: string
  labelUrl: string
  registryUrl: string
  sha256: string
}
export interface ContactFilm {
  sample?: ContactSample
  cover: { src: string; title: string; alt: string; credit: string; sourceUrl: string }
  sequence: {
    title: string
    date: string
    instrument: string
    credit: string
    sourceUrl: string
    orientation: string
    timeNote: string
  }
  frames: ContactFrame[]
  stages: { id: string; label: string; firstFrame: number }[]
}

export const exposureHref = (index = 0) => '#/home?exposure=' + (index + 1)
export function currentExposure(hash: string, length: number) {
  const value = new URLSearchParams(hash.split('?')[1]).get('exposure')
  if (!value || !/^\d+$/.test(value) || !length) return null
  return Math.min(length - 1, Math.max(0, Number(value) - 1))
}
