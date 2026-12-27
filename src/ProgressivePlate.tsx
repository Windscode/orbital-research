import { useState } from 'react'
import './progressive-plate.css'

type Props = {
  src: string
  alt: string
  preview?: string
  srcSet?: string
  sizes?: string
  width?: number
  height?: number
  fallback: string
}

// The visible frame and its alt text must always refer to the same selection, even
// if the preceding download has not finished. Keep the thumbnail out of the
// accessibility tree and remove it when transparent full-size artwork arrives.
export default function ProgressivePlate(props: Props) {
  return <Frame key={props.src} {...props} />
}

function Frame({ preview, fallback, alt, ...image }: Props) {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [thumb, setThumb] = useState(false)
  const [thumbFailed, setThumbFailed] = useState(false)
  return (
    <>
      {phase !== 'ready' &&
        preview &&
        preview !== image.src &&
        !thumbFailed && (
          <img
            className="plate-placeholder"
            aria-hidden
            alt=""
            src={preview}
            onLoad={() => setThumb(true)}
            onError={() => setThumbFailed(true)}
            decoding={preview.startsWith('data:') ? 'sync' : 'async'}
          />
        )}
      <img
        {...image}
        alt={alt}
        decoding="async"
        fetchPriority="high"
        className="plate-original"
        data-phase={phase}
        onLoad={() => setPhase('ready')}
        onError={() => setPhase('failed')}
      />
      {phase !== 'ready' && (
        <small role="status" className="plate-fetch" data-phase={phase}>
          {phase === 'loading'
            ? thumb
              ? '预览 · 正在读取大图'
              : '正在读取图像…'
            : (thumb ? '仅有预览 · ' : '图像未载入 · ') + fallback}
        </small>
      )}
    </>
  )
}
