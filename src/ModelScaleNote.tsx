import type { Ref } from 'react'
import { scaleLabel, type ModelScale } from './modelUnits'

function readingRule(s: ModelScale) {
  if (s.scope === 'unknown')
    return '各部件只表达相对布置。即使某个尺寸与档案数值接近，也无法用它换算整机。'
  const local = s.scope === 'reference'
  const value = local ? s.local.unitsPerMetre : s.unitsPerMetre
  const subject = local ? '仅限' + s.local.reference + '。' : ''
  if (value === 1)
    return subject + '模型坐标以米计。局部估计尺寸仍需对照原始资料。'
  const n = +value.toFixed(6)
  return subject + '将两个端点间的坐标距离除以 ' + n +
    (value === n ? '' : '（显示约数）') + '，可按本构型的比例折算成米。'
}

export function ModelScaleNote({
  scale, detailsRef,
}: {
  scale: ModelScale
  detailsRef?: Ref<HTMLDetailsElement>
}) {
  return (
    <details className="model-scale-note" ref={detailsRef}>
      <summary>模型量尺 · {scaleLabel(scale)}</summary>
      <p>{scale.basis}</p>
      <p>{readingRule(scale)}{scale.limit}</p>
      <p>
        查看器会自动取景，画面大小随视角和窗口变化。下载的 GLB 保留初始装配，
        不含手动拆分、剖切或隐藏操作。
        {scale.scope !== 'unknown' && '量取时请应用全部节点变换，再在同一坐标系中选取端点。'}
      </p>
      <a href={scale.sourceUrl} target="_blank" rel="noreferrer">
        核对资料 · {scale.sourceTitle}
      </a>
    </details>
  )
}
