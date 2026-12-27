import { lazy, Suspense } from 'react'
import type { ArticleProps } from './ReaderArticle'
import SourceLinks from './SourceLinks'
import { ArrowUpRight, FlaskConical } from 'lucide-react'
import LessonNav from './LessonNav'
import { engineeringFigureIds } from './engineeringFigures'
const EngineeringFigure = lazy(
  () => import('./engineeringFigures/EngineeringFigure'),
)
const LessonFigure = lazy(() => import('./lessonFigures/LessonFigure'))
const interactiveLessons = new Set([
  'lunar-limb',
  'state-interpolation',
  'relay-storage',
  'laser-epochs',
  'wheel-authority',
  'energy-envelope',
  'finite-sun',
  'quality-mask',
  'angular-motion',
  'range-residual',
])
const MediaFigure = lazy(() =>
  import('./VisualMedia').then((m) => ({ default: m.MediaFigure })),
)
const OemCheck = lazy(() => import('./oem/OemCheck'))
const ScheduleCheck = lazy(() =>
  import('./standards/FieldChecks').then((m) => ({ default: m.ScheduleCheck })),
)
const StructuralModesNote = lazy(() => import('./StructuralModesNote'))
const MethodWorkedNote = lazy(() => import('./MethodWorkedNote'))
const numericalLabLessons = [
  'frames-and-time',
  'numerical-integration',
  'orbit-propagation',
  'verification-uncertainty',
]
import { GitBranch, BookOpen } from 'lucide-react'
import type { Lesson } from './types'
import DataStudyLink from './DataStudyLink'
import WorkedExampleLinks from './WorkedExampleLinks'
export function LessonExtras({
  lesson,
  lessons,
  onRead,
  position,
}: {
  lesson: Lesson
  lessons: Pick<Lesson, 'id' | 'title'>[]
  onRead: (l: Pick<Lesson, 'id'>) => void
  position: 'before' | 'after'
}) {
  return position === 'before' ? (
    <>
      {lesson.objectives && (
        <details className="reader-objectives">
          <summary>阅读要点</summary>
          <ul>
            {lesson.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </details>
      )}
      {!!lesson.prerequisites?.length && (
        <div className="reader-related">
          <span>
            <GitBranch size={14} />
            前置知识
          </span>
          <div>
            {lesson.prerequisites.map((id) => {
              const l = lessons.find((l) => l.id === id)
              return l ? (
                <button key={id} onClick={() => onRead(l)}>
                  {l.title}
                  <ArrowUpRight size={12} />
                </button>
              ) : null
            })}
          </div>
        </div>
      )}
    </>
  ) : (
    <>
      <DataStudyLink kind="lessonIds" id={lesson.id} />
      <WorkedExampleLinks kind="lessonIds" id={lesson.id} />
      {!!lesson.steps?.length && (
        <>
          <h2>复现实验步骤</h2>
          <div className="reader-steps">
            {lesson.steps.map((s, i) => (
              <div key={s.title}>
                <span className="mono">0{i + 1}</span>
                <section>
                  <h3>{s.title}</h3>
                  <p>{s.detail}</p>
                </section>
              </div>
            ))}
          </div>
        </>
      )}
      {!!lesson.applications?.length && (
        <div className="research-callout exercise">
          <span>应用场景</span>
          <ul>
            {lesson.applications.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      )}
      {!!lesson.related?.length && (
        <div className="reader-related">
          <span>
            <BookOpen size={14} />
            相关知识
          </span>
          <div>
            {lesson.related.map((id) => {
              const l = lessons.find((l) => l.id === id)
              return l ? (
                <button key={id} onClick={() => onRead(l)}>
                  {l.title}
                  <ArrowUpRight size={12} />
                </button>
              ) : null
            })}
          </div>
        </div>
      )}
    </>
  )
}
export default function LessonArticle({
  detail,
  data,
  setDetail,
  go,
}: ArticleProps) {
  if (detail.kind !== 'lesson') return null
  const { mediaItems } = data
  const lessons = Object.values(data.references).filter(
    (r) => r.kind === 'lesson',
  )
  const lessonImages = (id: string) =>
    mediaItems.filter((m) => m.lessonIds?.includes(id))
  return (
    <>
      <span className="eyebrow">
        FIELD NOTE / {detail.item.category} · {detail.item.level}
      </span>
      <h1>{detail.item.title}</h1>
      <p className="reader-lead">{detail.item.summary}</p>
      <LessonNav id={detail.item.id} />
      {engineeringFigureIds.includes(detail.item.id) && (
        <Suspense fallback={<p role="status">正在加载交互图…</p>}>
          <EngineeringFigure key={detail.item.id} id={detail.item.id} />
        </Suspense>
      )}
      {detail.item.id === 'simulation-software' && (
        <Suspense fallback={<p role="status">正在读取调度实验…</p>}>
          <ScheduleCheck />
        </Suspense>
      )}
      {detail.item.id === 'orbit-data-messages' && (
        <Suspense fallback={<p role="status">正在读取示例星历…</p>}>
          <OemCheck layout="reader" />
          <section className="data-reading-link">
            <a href="#/research?view=oem&case=shared&t=150&method=linear">
              展开星历并在本机回读 KVN <ArrowUpRight size={15} />
            </a>
            <a href="#/resources?read=resource%2Fccsds-standards">
              另查 OCM 的编号条件 <ArrowUpRight size={15} />
            </a>
          </section>
        </Suspense>
      )}
      {interactiveLessons.has(detail.item.id) && (
        <Suspense fallback={<p role="status">正在加载交互图…</p>}>
          <LessonFigure key={detail.item.id} id={detail.item.id} />
        </Suspense>
      )}
      {['radio-occultation', 'catalogue-crossmatch'].includes(
        detail.item.id,
      ) && (
        <section className="data-reading-link">
          <span>笔记中的原始观测</span>
          <a
            href={
              detail.item.id === 'radio-occultation'
                ? '#/research?view=rings&radius=107000&field=tau'
                : '#/resources?bench=gaia-archive'
            }
          >
            {detail.item.id === 'radio-occultation'
              ? '在 B 环中心对照噪声门限'
              : '在双图中选读 M67 恒星'}{' '}
            <ArrowUpRight size={15} />
          </a>
        </section>
      )}
      {detail.item.id === 'event-time-reconstruction' && (
        <section className="data-reading-link">
          <span>SamCam · 2020 年 10 月 20 日</span>
          <p>沿着取样头的边缘找一块碎石，对照接触前后它的位置。</p>
          <a href="#/images?view=compare">
            对读相隔 1.219 秒的曝光 <ArrowUpRight size={15} />
          </a>
        </section>
      )}
      <h2 id="reader-methods" tabIndex={-1}>
        正文
      </h2>
      <div className="reader-prose">
        {detail.item.body.map((p, i) => (
          <section key={i}>
            {detail.item.bodyHeadings?.[i] && (
              <h3>{detail.item.bodyHeadings[i]}</h3>
            )}
            <p>{p}</p>
          </section>
        ))}
      </div>
      {lessonImages(detail.item.id)[0] && (
        <MediaFigure
          item={lessonImages(detail.item.id)[0]}
          collection={lessonImages(detail.item.id)}
        />
      )}
      <LessonExtras
        lesson={detail.item}
        lessons={lessons}
        onRead={(l) => setDetail({ kind: 'lesson', item: l })}
        position="before"
      />
      <MethodWorkedNote key={detail.item.id} id={detail.item.id} />
      {detail.item.id === 'structural-dynamics' && <StructuralModesNote />}
      {detail.item.formula && (
        <>
          <h2>核心关系与约定</h2>
          <pre className="formula-block">{detail.item.formula}</pre>
        </>
      )}
      <div className="research-callout">
        <span>常见误区</span>
        <p>{detail.item.pitfall}</p>
      </div>
      <div className="research-callout exercise">
        <span>
          <FlaskConical size={15} /> 动手检查
        </span>
        <p>{detail.item.exercise}</p>
      </div>
      <LessonExtras
        lesson={detail.item}
        lessons={lessons}
        onRead={(l) => setDetail({ kind: 'lesson', item: l })}
        position="after"
      />
      <SourceLinks sources={detail.item.sources} />
      {numericalLabLessons.includes(detail.item.id) && (
        <section className="reader-lab-link">
          <span className="eyebrow">TRY IT IN THE BROWSER</span>
          <h2>相关数值实验</h2>
          <p>
            同一初态下比较 Euler、RK4 和
            Verlet，用误差曲线、步长求精与导出报告检验自己的判断。
          </p>
          <button
            className="button primary"
            onClick={() => go('lab?experiment=numerical')}
          >
            打开数值验证台
            <ArrowUpRight size={15} />
          </button>
        </section>
      )}
    </>
  )
}
