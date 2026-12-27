import {Bookmark, Menu, Search} from 'lucide-react'
import type {RefObject} from 'react'

export const navItems = [
  {id:'home',label:'首页'},
  {id:'research',label:'研究专题'},
  {id:'lab',label:'仿真实验室'},
  {id:'vehicles',label:'飞行器档案'},
  {id:'knowledge',label:'知识库'},
  {id:'resources',label:'工具与数据'},
  {id:'intelligence',label:'研究情报'},
  {id:'images',label:'影像图鉴'},
  {id:'project',label:'个人研究'},
]

export function Identity(){
  return <a className="mission-brand" href="#/home" aria-label="轨研首页">
    <svg viewBox="0 0 56 48" fill="none" aria-hidden="true">
      <circle cx="28" cy="24" r="16.5" stroke="currentColor" strokeWidth="2.6"/>
      <path d="M12 29C5 36 2 41 5 42C10 45 28 33 39 23C48 15 53 8 51 6C49 4 44 6 38 10" stroke="var(--flare)" strokeWidth="2.7" strokeLinecap="round"/>
      <circle cx="44.4" cy="17.8" r="4.1" fill="var(--flare)"/>
    </svg>
    <span>轨研</span><b>ORBITAL</b>
  </a>
}

export default function Navigation({page, saved, onSearch, onMenu, menuOpen, buttonRef}:{
  page:string
  saved:number
  onSearch:(saved?:boolean)=>void
  onMenu:()=>void
  menuOpen:boolean
  buttonRef: RefObject<HTMLButtonElement|null>
}){
  const active=navItems.find(n=>n.id===page)
  return <header className="mission-nav">
    <div>
      <Identity/>
      <nav id="primary-navigation" aria-label="主要导航">
        {navItems.map(n=><a key={n.id} href={'#/'+n.id} aria-current={n.id===page?'page':undefined}>{n.label}</a>)}
      </nav>
      {page!=='home' && <span className="compact-page">{active?.label}</span>}
      <div className="mission-actions">
        <button aria-label="搜索研究站" aria-keyshortcuts="Control+k Meta+k" title="全站搜索 (Ctrl K)" onClick={()=>onSearch()}><Search size={19}/><kbd>Ctrl K</kbd></button>
        <button aria-label={'阅读队列，'+saved+'项'} title="阅读队列" onClick={()=>onSearch(true)}><Bookmark size={19}/>{saved>0&&<sup>{saved}</sup>}</button>
        <button ref={buttonRef} aria-controls="station-index" aria-expanded={menuOpen} aria-label="打开导航" title="站点索引" onClick={onMenu}><Menu size={21}/></button>
      </div>
    </div>
  </header>
}
