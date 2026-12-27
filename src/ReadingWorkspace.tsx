import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  ArrowDownToLine,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  Link,
  NotebookPen,
  Type,
} from 'lucide-react'
import type { StudyEntry } from './reading'
import './reader-sheet.css'

export function StudyProgress({
  total,
  completed,
  notes,
  onExport,
}: {
  total: number
  completed: number
  notes: number
  onExport: () => void
}) {
  return (
    <section className="study-overview" aria-labelledby="study-backup-title">
      <div className="study-overview-heading">
        <BookOpen size={21} strokeWidth={1.4} />
        <div>
          <strong id="study-backup-title">全站学习记录</strong>
          <p id="study-backup-scope">
            导出的 JSON 包含 <b>{notes} 条个人笔记原文</b>、全站已读状态和研究方案进度，请妥善保管。
            未保存的草稿、阅读队列和阅读足迹不在备份中。
          </p>
        </div>
      </div>
      <div className="study-overview-progress">
        <span>知识库已读</span>
        <b>
          {completed}
          <small> / {total} 篇</small>
        </b>
        <div className="study-meter" aria-hidden="true">
          <i style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
        </div>
      </div>
      <button className="text-link" onClick={onExport} aria-describedby="study-backup-scope">
        <ArrowDownToLine size={15} />
        导出学习记录
      </button>
    </section>
  )
}
function getTabDraft(id: string) {
  try {
    return sessionStorage.getItem('orbital-note-draft:' + id)
  } catch {
    return null
  }
}
function keepTabDraft(id: string, text: string | null) {
  try {
    if (text === null) sessionStorage.removeItem('orbital-note-draft:' + id)
    else sessionStorage.setItem('orbital-note-draft:' + id, text)
  } catch {
    /* Notes remain editable without session storage. */
  }
}
export default function ReadingWorkspace({
  children,
  id,
  record,
  onUpdate,
  onCopyLink,
}: {
  children: React.ReactNode
  id: string
  record?: StudyEntry
  onUpdate: (value: Partial<Pick<StudyEntry, 'completed' | 'note'>>) => boolean
  onCopyLink: () => void
}) {
  const content = useRef<HTMLElement>(null),
    [sections, setSections] = useState<{ label: string; node: HTMLElement }[]>(
      [],
    ),
    [active, setActive] = useState(0),
    [progress, setProgress] = useState(0),
    [menu, setMenu] = useState(false),
    [large, setLarge] = useState(()=>{try{return localStorage.getItem('orbital-large-type')==='1'}catch{return false}}),
    [draft, setDraft] = useState(() => getTabDraft(id) ?? record?.note ?? ''),
    [feedback, setFeedback] = useState(() =>
      getTabDraft(id) !== null ? '已恢复此标签页的笔记草稿。' : '',
    )
  const lastSavedNote = useRef(record?.note || '')
  useEffect(() => {
    const next = record?.note || '',
      previous = lastSavedNote.current
    if (draft === previous) setDraft(next)
    else if (next !== previous && next !== draft)
      setFeedback(
        '另一标签页更新了已保存笔记；当前未保存草稿已保留，保存将以此草稿替换笔记。',
      )
    lastSavedNote.current = next
  }, [record?.note])
  useEffect(() => {
    const article = content.current,
      dialog = article?.closest('dialog')
    if (!article || !dialog) return
    let items: { node: HTMLElement; label: string }[] = []
    const remembered=history.state?.orbitalPosition
    const entry=new URLSearchParams(location.hash.split('?')[1]).get('read')
    const restore=requestAnimationFrame(()=>{
      if(remembered?.read===entry&&Number.isFinite(remembered?.top)&&dialog.open)
        dialog.scrollTo({top:remembered.top,behavior:'instant'})
    })
    const update = () => {
      const top = readerTop(dialog)+10
      let current = 0
      for (let i = 0; i < items.length; i++)
        if (items[i].node.getBoundingClientRect().top <= top) current = i
      const range = dialog.scrollHeight - dialog.clientHeight
      if(range>0&&range-dialog.scrollTop<=2)current=Math.max(0,items.length-1)
      setActive(current)
      setProgress(
        range > 0
          ? Math.min(100, Math.round((dialog.scrollTop / range) * 100))
          : 100,
      )
    }
    const collect = () => {
      const next = [
        ...article.querySelectorAll<HTMLElement>(
          'h1,h2,.reader-prose h3,.research-callout>span,.sources>h4,.reader-related>span',
        ),
      ].map((node, i) => ({
        node,
        label:
          i === 0
            ? '摘要与导读'
            : (node.textContent || '').replace('PRIMARY SOURCES', '').trim(),
      }))
      if (
        next.length !== items.length ||
        next.some(
          (v, i) => v.node !== items[i].node || v.label !== items[i].label,
        )
      ) {
        items = next
        items.forEach((v, i) => {
          v.node.dataset.readingSection = String(i)
        })
        setSections(items)
      }
      update()
    }
    collect()
    dialog.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    resize.observe(article)
    const mutations = new MutationObserver(collect)
    mutations.observe(article, {
      childList: true,
      subtree: true,
      characterData: true,
    })
    return () => {
      cancelAnimationFrame(restore)
      dialog.removeEventListener('scroll', update)
      resize.disconnect()
      mutations.disconnect()
    }
  }, [id])
  useEffect(()=>{
    const nav=content.current?.closest('dialog')?.querySelector<HTMLElement>('#reader-sections')
    const here=nav?.querySelector<HTMLElement>('[aria-current]')
    if(!nav||!here||!nav.clientHeight)return
    const r=here.getBoundingClientRect()
    const box=nav.getBoundingClientRect()
    if(r.top<box.top||r.bottom>box.bottom)nav.scrollTop+=r.top-box.top-nav.clientHeight/3
  },[active,menu])
  useEffect(()=>{
    if(!menu)return
    const dialog=content.current?.closest('dialog')
    const escape=(e:Event)=>{e.preventDefault(); e.stopPropagation(); setMenu(false);dialog?.querySelector<HTMLButtonElement>('.reading-mobile-toggle')?.focus({preventScroll:true})}
    dialog?.addEventListener('cancel',escape)
    return ()=>dialog?.removeEventListener('cancel',escape)
  },[menu])
  function jump(index: number) {
    const dialog=content.current?.closest('dialog')
    const target=sections[index]?.node
    if(!dialog||!target)return
    flushSync(()=>setMenu(false))
    const top=index===0?0:dialog.scrollTop+target.getBoundingClientRect().top-readerTop(dialog)
    target.tabIndex=-1
    target.focus({preventScroll:true})
    dialog.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  function resizeText(){
    setLarge(!large)
    try{localStorage.setItem('orbital-large-type',large?'0':'1')}catch{/* Keep the session setting. */}
  }
  function save() {
    const persisted = onUpdate({ note: draft })
    if (persisted) keepTabDraft(id, null)
    setFeedback(
      persisted
        ? '笔记已保存在当前浏览器'
        : '浏览器存储不可用，笔记仅保留在本次会话',
    )
  }
  const dirty = draft !== (record?.note || '')
  return (
    <div className={`reading-workspace ${large ? 'reading-large' : ''}`}>
      <aside className="reading-guide" data-tools-open={menu}>
        <div className="reading-guide-label">
          <span>文章目录</span>
          <BookOpen size={15} />
        </div>
        <div className="reading-progress">
          <span>阅读进度</span>
          <b>{progress}%</b>
          <div>
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>
        <button
          className="reading-mobile-toggle"
          onClick={() => setMenu(!menu)}
          aria-expanded={menu}
          aria-controls="reader-sections"
        >
          目录与工具 · {sections.length}
          <ChevronDown size={14} />
        </button>
        <nav
          id="reader-sections"
          aria-label="文章章节"
          className={menu ? 'is-open' : ''}
        >
          {sections.map((s, i) => (
            <button
              key={i}
              className={active === i ? 'active' : ''}
              aria-current={active === i ? 'location' : undefined}
              onClick={() => jump(i)}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              {s.label}
            </button>
          ))}
        </nav>
        <div className="reading-guide-actions">
          <button
            onClick={() => {
              const ok = onUpdate({ completed: !record?.completed })
              if (!ok) setFeedback('浏览器存储不可用，已读状态仅保留在本次会话')
            }}
            className={record?.completed ? 'is-complete' : ''}
            aria-pressed={!!record?.completed}
          >
            {record?.completed ? <CheckCheck size={15} /> : <Check size={15} />}{' '}
            {record?.completed ? '已读 · 点击撤销' : '标记为已读'}
          </button>
          <button onClick={onCopyLink}>
            <Link size={14} />
            复制条目链接
          </button>
          <button aria-pressed={large} onClick={resizeText}>
            <Type size={15} />
            {large ? '恢复标准字号' : '增大正文字号'}
          </button>
        </div>
        <p className="reading-local-note">已读与笔记保存在当前浏览器。</p>
      </aside>
      <article ref={content} className="reader-content">
        {children}
        <section className="personal-study-note">
          <span className="eyebrow">
            <NotebookPen size={15} /> MY RESEARCH NOTES
          </span>
          <h2>个人研究笔记</h2>
          <p>
            记录假设、复现实验或待核查的来源。内容仅保存在本地浏览器，不会上传。
          </p>
          <label htmlFor={`note-${id}`}>我的研究笔记</label>
          <textarea
            id={`note-${id}`}
            value={draft}
            maxLength={5000}
            rows={5}
            onChange={(e) => {
              setDraft(e.target.value)
              keepTabDraft(
                id,
                e.target.value === (record?.note || '') ? null : e.target.value,
              )
              setFeedback('')
            }}
            placeholder="例如：这个模型在哪些条件下会失效？下一次实验需要什么输入与对照数据？"
          />
          <div className="study-note-footer">
            <span>
              {draft.length} / 5000{dirty ? ' · 有未保存修改' : ''}
            </span>
            <button
              className="button secondary"
              onClick={save}
              disabled={!dirty}
            >
              <Check size={14} />
              保存笔记
            </button>
          </div>
          {feedback && (
            <p className="study-note-feedback" role="status">
              {feedback}
            </p>
          )}
        </section>
      </article>
    </div>
  )
}

function readerTop(dialog:HTMLDialogElement){
 const toolbar=dialog.querySelector('.reader-toolbar')
 const nav=dialog.querySelector('.reading-guide')
 const mobile=dialog.querySelector<HTMLElement>('.reading-mobile-toggle')?.offsetHeight
 return (toolbar?.getBoundingClientRect().bottom??dialog.getBoundingClientRect().top)+(mobile?(nav?.getBoundingClientRect().height??0):0)+18
}
