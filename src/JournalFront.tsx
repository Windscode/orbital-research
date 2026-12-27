import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUpRight, BookOpen, CalendarDays } from 'lucide-react'
import type { Briefing } from './types'
import { assetUrl } from './assetUrl'
import { dateOf } from './journalDates'
import archive from '../research/media-editorial-v23.json'
import bulletin from '../research/mission-bulletins-v20.json'
import './research-plates.css'
import JournalCover from './bepi/JournalCover'

const stages = [
  {
    key: 'maxwell',
    label: '地面试验',
    date: '2024',
    headline: 'Hera 在暗室里',
    sub: '蓝色吸波锥之间，整星接受电磁兼容试验。高增益天线朝向试验室右侧。',
    photo: 'hera-maxwell',
  },
  {
    key: 'approach',
    label: '近距成像',
    date: '2026.11.07',
    headline: '从 29 千米外看双星',
    sub: 'Dimorphos 出现在 Didymos 左上方。这张可见光照片的原始采样尺度约为每像素 2.7 米。',
    photo: 'hera-didymos',
  },
  {
    key: 'channels',
    label: '双波段观测',
    date: '2026.11.09',
    headline: '两次曝光，相隔 11 秒',
    sub: '明暗由反射光和热辐射分别形成。原发布图给出两种观察方式。',
    photo: '',
  },
]
const channels = [
  { key: 'pair', label: '双幅对照', note: '左图为反射的可见光，右图为热红外。' },
  { key: 'afc', label: 'AFC 可见光', note: '阳光勾出了小卫星受光一侧的轮廓。' },
  { key: 'tiri', label: 'TIRI 热红外', note: '阴影侧仍有热辐射信号。发布图未标温度色标。' },
]
const params = () => new URLSearchParams(location.hash.split('?')[1])
const readSelection = () => ({
  hera: stages.some(s=>s.key===params().get('observation')),
  sequence:params().get('sequence'),
  stage: Math.max(
    0,
    stages.findIndex((s) => s.key === params().get('observation')),
  ),
  channel: Math.max(
    0,
    channels.findIndex((c) => c.key === params().get('channel')),
  ),
})
export default function JournalFront({
  briefings,
  onRead,
}: {
  briefings: Briefing[]
  onRead: (b: Briefing) => void
}) {
  const [{ stage, channel, hera, sequence }, setSelection] = useState(readSelection)
  useEffect(() => {
    const sync = () => setSelection(readSelection())
    addEventListener('hashchange', sync)
    return () => removeEventListener('hashchange', sync)
  }, [])
  function choose(index: number, band = 0) {
    const p = params()
    p.delete('read')
    p.delete('sequence')
    p.set('observation', stages[index].key)
    if (index === 2 && band) p.set('channel', channels[band].key)
    else p.delete('channel')
    location.hash = '/intelligence' + (p.size ? '?' + p : '')
    setSelection(readSelection())
  }
  function chooseSequence(key:string) {
    const p = params()
    for(const name of ['read','observation','channel']) p.delete(name)
    p.set('sequence',key)
    history.replaceState(history.state, '', '#/intelligence?'+p)
    setSelection(readSelection())
  }
  function search(){
    document.querySelector<HTMLElement>('.id-filter-bar input')?.focus({preventScroll:true})
    document.querySelector('.id-archive-head')?.scrollIntoView({block:'start',behavior:'instant'})
  }
  const scene = stages[stage],
    photo = archive.find((p) => p.id === scene.photo)
  const mission = bulletin.missions.find((m) => m.id === 'hera')!,
    published = mission.image!
  const story = briefings.find((b) => b.id === mission.briefing)
  const record = bulletin.sources[published.source as keyof typeof bulletin.sources]
  const latest = [...briefings].sort((a, b) => dateOf(b).localeCompare(dateOf(a))).slice(0, 3)
  const alternate=hera?{
    href:'#/intelligence',src:'/images/plates/capture.webp',label:'BepiColombo',title:'Mio 已离开，遮阳罩呢？'
  }:{
    href:'#/intelligence?observation=channels',src:archive.find(p=>p.id==='hera-maxwell')!.src,label:'Hera',title:'两次曝光，相隔 11 秒'
  }
  return (<>
    {hera?<div className="edition-front">
      <section className={'mission-feature feature-' + scene.key} aria-label="Hera 任务图册">
        <div className="edition-photo">
          {photo ? (
            <img
              className="edition-primary"
              src={assetUrl(photo.src)}
              alt={photo.alt}
              fetchPriority="high"
            />
          ) : (
            <div className={'id-instrument-frame channel-' + channels[channel].key}>
              <div className="id-instrument-window">
                <img
                  src={assetUrl(published.src)}
                  alt={channel ? channels[channel].label + '中的两颗小行星' : published.alt}
                />
              </div>
            </div>
          )}
          <div className="edition-image-meta">
            <span>
              HERA <i /> ESA
            </span>
            <time>{scene.date}</time>
          </div>
          <a
            className="edition-source"
            target="_blank"
            rel="noreferrer"
            href={photo?.sourceUrl || record.url}
          >
            {photo?.credit || published.credit}
          </a>
        </div>
        <div className="edition-strip" role="group" aria-label="Hera 任务图版">
          {stages.map((s, i) => (
            <button key={s.key} aria-pressed={i === stage} onClick={() => choose(i)}>
              <i />
              <time>{s.date}</time>
              <b>{s.label}</b>
            </button>
          ))}
        </div>
        <div className="edition-story" aria-live="polite">
          <div>
            <h2>{scene.headline}</h2>
            <p>{stage === 2 ? channels[channel].note : scene.sub}</p>
          </div>
          <div className="edition-links">
            {story && (
              <button onClick={() => onRead(story)}>
                <BookOpen size={15} /> 阅读任务记录
              </button>
            )}
            <a href="#/intelligence?view=missions&mission=hera">沿革与出处</a>
          </div>
        </div>
        {stage === 2 && (
          <div className="id-instrument-controls" role="group" aria-label="切换观测波段">
            {channels.map((c, i) => (
              <button key={c.key} onClick={() => choose(2, i)} aria-pressed={channel === i}>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </section>
      <aside className="edition-wire" aria-label="按发布日期排列的最近三篇">
        <header>
          <CalendarDays size={17} />
          <h2>最近收录的简报</h2>
          <span>按发布日期</span>
        </header>
        {latest.map((b) => (
          <article key={b.id}>
            <div>
              <time>{dateOf(b).replaceAll('-', '.')}</time>
              <span>{b.category}</span>
            </div>
            <h3>
              <button onClick={() => onRead(b)}>{b.title}</button>
            </h3>
            <p>{b.summary}</p>
          </article>
        ))}
        <button
          className="edition-all"
          onClick={search}
        >
          检索全部 {briefings.length} 篇简报
        </button>
      </aside>
    </div>:<JournalCover sequence={sequence} choose={chooseSequence}/>}
    <nav className="more-plates" aria-label="更多任务图版">
      <a href={alternate.href}>
        <img src={assetUrl(alternate.src)} alt=""/><span><small>{alternate.label}</small><b>{alternate.title}</b></span><ArrowUpRight size={16}/>
      </a>
      <a href="#/intelligence?read=briefing%2Fgaia-dr4-release">
        <img src={assetUrl('/images/software-v25/m67-field.webp')} alt=""/><span><small>Gaia DR4</small><b>新星表发布，怎样找回旧编号？</b></span><ArrowUpRight size={16}/>
      </a>
      <button type="button" onClick={search}>检索 {briefings.length} 篇简报 <ArrowDown size={16}/></button>
    </nav>
   </>
  )
}
