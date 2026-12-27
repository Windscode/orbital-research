import {useEffect,useRef,useState} from 'react';
import {ArrowUpFromLine,Check,FileJson,X} from 'lucide-react';
import {MAX_STUDY_IMPORT_BYTES,mergeStudyArchive,parseStudyArchive} from './reading';
import type {StudyEntries} from './reading';
import './study-archive.css';
export default function StudyArchive({entries,labels,onRestore}:{entries:StudyEntries;labels:Map<string,string>;onRestore:(entries:StudyEntries)=>{ok:boolean;added:number;kept:number}}){
 const [open,setOpen]=useState(false),[preview,setPreview]=useState<ReturnType<typeof parseStudyArchive>|null>(null),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[filename,setFilename]=useState('');
 const request=useRef(0);
 const merge=preview?mergeStudyArchive(entries,preview.entries):null;
 async function choose(file?:File){
  const token=++request.current;setPreview(null);setError('');setFeedback('');setFilename(file?.name||'');if(!file)return;
  try{if(file.size>MAX_STUDY_IMPORT_BYTES)throw new Error('文件超过 8 MiB，请选择较小的学习记录文件。');const text=await file.text();if(token!==request.current)return;setPreview(parseStudyArchive(text,new Set(labels.keys())));}
  catch(e){if(token===request.current)setError(e instanceof Error?e.message:'文件读取失败。');}
 }
 function restore(){if(!preview)return;const result=onRestore(preview.entries);if(result.ok){setFeedback(`恢复完成：新增 ${result.added} 条，保留本地已有 ${result.kept} 条。`);setPreview(null);}else setError('浏览器存储无法写入，恢复未应用。原有记录保持不变，可稍后重试或先导出备份。');}
  const toggle = useRef<HTMLButtonElement>(null)
  const result = useRef<HTMLParagraphElement>(null)
  // The confirmation button disappears when recovery succeeds.
  useEffect(() => {
    if (feedback) result.current?.focus()
  }, [feedback])
  function closePanel() {
    setOpen(false)
    toggle.current?.focus()
  }

  return (
    <section className="study-archive">
      <button
        ref={toggle}
        className="text-link"
        aria-expanded={open}
        aria-controls={open ? 'study-restore-panel' : undefined}
        onClick={() => setOpen(!open)}
      >
        <ArrowUpFromLine size={15} />
        恢复学习记录
      </button>
      <span>先预览，再确认补入。已有记录会保留。</span>
      {open && (
        <div
          id="study-restore-panel"
          className="study-import-panel"
          role="region"
          aria-labelledby="study-restore-title"
          onKeyDown={e => {
            if (e.key === 'Escape' && !e.defaultPrevented && !e.nativeEvent.isComposing) {
              e.preventDefault()
              closePanel()
            }
          }}
        >
          <div>
            <h3 id="study-restore-title"><FileJson size={19} />从本地 JSON 恢复</h3>
            <button className="icon-button" onClick={closePanel} aria-label="关闭恢复面板">
              <X size={17} />
            </button>
          </div>
          <p id="study-restore-help">
            选择本站导出的学习记录文件（不超过 8 MiB）。浏览器在本地读取，不上传或改写原文件。
            仅补入缺失记录，保留本地已有的笔记、已读状态和方案进度。
          </p>
          <label className="study-file-label">
            选择学习记录 JSON
            <input
              type="file"
              accept=".json,application/json"
              aria-describedby="study-restore-help"
              onChange={e => {
                void choose(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          {error && <p className="study-import-error" role="alert">{error}</p>}
          {preview && merge && (
            <div className="study-import-preview">
              <strong>{filename}</strong>
              <div className="study-import-counts" role="status" aria-atomic="true">
                <span><b>{merge.added}</b> 可新增</span>
                <span><b>{merge.kept}</b> 保留本地</span>
                <span><b>{preview.unknownIds.length}</b> 未知跳过</span>
              </div>
              <ul>
                {Object.entries(preview.entries).slice(0,8).map(([id,item]) =>
                  <li key={id}>
                    <span>{labels.get(id)}</span>
                    <small>
                      {Object.hasOwn(entries,id)
                        ? '保留本地'
                        : `${item.completed ? '已读 / 已检查' : '未读'}${item.note ? ' · 含笔记' : ''}`}
                    </small>
                  </li>
                )}
              </ul>
              {Object.keys(preview.entries).length > 8 && (
                <small>另有 {Object.keys(preview.entries).length - 8} 条记录。</small>
              )}
              {preview.unknownIds.length > 0 && (
                <details>
                  <summary>查看未知条目 ID</summary>
                  <p>{preview.unknownIds.join('、')}</p>
                </details>
              )}
              <button className="button primary" disabled={!merge.added} onClick={restore}>
                <Check size={15} />确认恢复 {merge.added} 条新记录
              </button>
              <p className="study-import-hint">
                {merge.added
                  ? '确认时会重新读取本地记录，保留其他标签页刚刚保存的内容。'
                  : '没有需要补入的记录。可关闭面板或选择其他备份。'}
              </p>
            </div>
          )}
          {feedback && (
            <p ref={result} tabIndex={-1} role="status" className="study-note-feedback">
              {feedback}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
