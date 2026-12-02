import { useEffect, useState } from 'react'
import { BookOpen, CheckCheck, Download, ExternalLink, FileInput, Wrench } from 'lucide-react'
import { assetUrl } from './assetUrl'
import { fieldHref, fieldNotes, type SoftwareFieldNote } from './softwareFieldData'
import { items as plates, plateAddress } from './instrumentPlates'
import type { Resource } from './types'
import FieldSample from './SoftwareFieldSample'
import './software-field.css'

const tabs = [
  { id: 'input', label: '输入', Icon: FileInput },
  { id: 'operation', label: '操作与输出', Icon: Wrench },
  { id: 'check', label: '验收与边界', Icon: CheckCheck },
] as const
type Step = (typeof tabs)[number]['id']
function currentStep(): Step {
  const s = new URLSearchParams(location.hash.split('?')[1]).get('step')
  return tabs.find((t) => t.id === s)?.id || 'input'
}
export function FieldNoteEntry({ id }: { id: string }) {
  const note = fieldNotes.find((n) => n.id === id)
  return note ? (
    <a className="field-entry" href={fieldHref(id)}>
      <BookOpen size={17} />
      <span>
        <small>工程实例</small>
        <strong>{note.caseTitle}</strong>
      </span>
    </a>
  ) : null
}
export default function SoftwareFieldDesk({
  id,
  resources,
  navigation,
  onRead,
}: {
  id: string
  resources: Resource[]
  navigation: React.ReactNode
  onRead: (r: Resource) => void
}) {
  const note = fieldNotes.find((x) => x.id === id) || fieldNotes[0]
  const [step, setStep] = useState<Step>(currentStep)
  useEffect(() => {
    const sync = () => setStep(currentStep())
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [id])
  if (!note) return null
  const tool = resources.find((r) => r.id === note.id)
  const plate = plates.find((p) => p.resourceIds.includes(note.id))
  const groups = [...new Set(fieldNotes.map((n) => n.family))]
  const pickStep = (value: Step) => {
    setStep(value)
    const url = fieldHref(note.id) + (value === 'input' ? '' : '&step=' + value)
    history.replaceState(history.state, '', url)
  }
  const linkName = (n: SoftwareFieldNote) => resources.find((r) => r.id === n.id)?.title || n.id
  return (
    <section className="software-field">
      <header className="field-mast">
        <div>
          <small>ORBITAL / ENGINEERING CASEBOOK</small>
          <h1>工程软件实例</h1>
        </div>
        {navigation}
      </header>
      <div className="field-desk">
        <aside className="field-index">
          <header>
            <BookOpen size={19} />
            <h2>实例索引</h2>
            <span>{fieldNotes.length}</span>
          </header>
          <label className="field-mobile-picker">
            切换实例
            <select
              value={note.id}
              aria-label="选择软件工程实例"
              onChange={(e) => {
                location.hash = fieldHref(e.target.value)
              }}
            >
              {fieldNotes.map((n) => (
                <option key={n.id} value={n.id}>
                  {linkName(n)} · {n.caseTitle}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="按软件查工程实例">
            {groups.map((g) => (
              <section key={g}>
                <h3>{g}</h3>
                {fieldNotes
                  .filter((n) => n.family === g)
                  .map((n) => (
                    <a
                      key={n.id}
                      href={fieldHref(n.id)}
                      aria-current={n.id === note.id ? 'page' : undefined}
                    >
                      {linkName(n)}
                    </a>
                  ))}
              </section>
            ))}
          </nav>
        </aside>
        <article className="field-paper">
          <div className="field-paper-head">
            <div>
              <span>
                {tool?.title}　/　{note.family}
              </span>
              <h2>{note.caseTitle}</h2>
              <p>{note.question}</p>
            </div>
            {tool && (
              <button onClick={() => onRead(tool)}>
                <BookOpen size={15} /> 软件档案
              </button>
            )}
          </div>
          <nav className="field-steps" aria-label="软件实例步骤">
            {tabs.map(({ id: key, label, Icon }) => (
              <button key={key} aria-pressed={step === key} onClick={() => pickStep(key)}>
                <Icon size={17} />
                {label}
              </button>
            ))}
          </nav>
          <div className="field-instruction" aria-live="polite">
            {step === 'input' ? (
              <>
                <h3>准备输入</h3>
                <p>{note.input}</p>
              </>
            ) : step === 'operation' ? (
              <>
                <h3>运行与交付</h3>
                <p>{note.operation}</p>
                <h4>输出</h4>
                <p>{note.output}</p>
              </>
            ) : (
              <>
                <h3>如何核对结果</h3>
                <p>{note.check}</p>
                <h4>适用范围</h4>
                <p>{note.limit}</p>
              </>
            )}
          </div>
          <FieldSample key={note.id} note={note} />
          {plate && (
            <a className="field-plate-link" href={plateAddress(plate.id, false)}>
              <img src={assetUrl('/' + plate.image)} alt="" />
              <span>
                <small>检查工程图版</small>
                <strong>{plate.title}</strong>
              </span>
            </a>
          )}
          {!!note.files?.length && (
            <div className="field-files">
              {note.files.map((f) => (
                <a key={f.path} download href={assetUrl('/' + f.path.replace(/^\/+/, ''))}>
                  <Download size={14} />
                  {f.label}
                </a>
              ))}
            </div>
          )}
          <footer className="field-citations">
            <h3>文档与样例</h3>
            {note.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                {s.label}
                <ExternalLink size={13} />
              </a>
            ))}
          </footer>
        </article>
      </div>
    </section>
  )
}
