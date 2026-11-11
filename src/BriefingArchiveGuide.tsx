import {useState} from 'react';
import {ArrowUpRight,FolderOpen,FileText} from 'lucide-react';
import data from '../research/intelligence-depth-v16.json';
import './briefing-archive.css';
export default function BriefingArchiveGuide(){
 const [selected,setSelected]=useState(0),files=data.accessAndWorkflow.files;
 return <section className="briefing-archive-guide"><header><span>SWIFT / XRT ARCHIVE</span><h2>阅读一个观测包</h2><p>从 11 位 ObsID 到事件、姿态与处理记录。点击目录查看用途；这里展示官方文件命名约定，没有把目录示例当成已分析的观测。</p></header><div className="briefing-file-browser"><div role="group" aria-label="选择观测文件类型">{files.map((f,n)=><button key={f.path} aria-pressed={n===selected} onClick={()=>setSelected(n)}><FolderOpen size={15}/><code>{f.path}</code></button>)}</div><section aria-live="polite"><FileText size={26}/><h3>{files[selected].path}</h3><p>{files[selected].purpose}</p><small>保留原目录、文件清单与获取日期；不要仅保存最终曲线或图片。</small></section></div><ol className="briefing-archive-steps"><li><b>01 · 目录选取</b><p>天区、日期、ObsID、读出模式、实际曝光</p></li><li><b>02 · 保留依赖</b><p>事件、housekeeping、姿态、CALDB 与日志</p></li><li><b>03 · 重处理</b><p>定标 → GTI 筛选 → 科学产品</p></li><li><b>04 · 解释差异</b><p>对照曝光、区域、背景及处理版本</p></li></ol><footer><a href={data.accessAndWorkflow.catalog.entry} target="_blank" rel="noreferrer">进入 SWIFTMASTR 目录说明<ArrowUpRight size={14}/></a><p>本轮核查官方文档，未下载 FITS 或运行 HEASoft。具体文件是否存在，以所选观测的实际清单为准。</p></footer></section>;
}
