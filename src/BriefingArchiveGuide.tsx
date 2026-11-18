import {useState} from 'react';
import {ArrowUpRight, FileText, FolderOpen} from 'lucide-react';
import review from '../research/swift-observation-v17.json';
import AssetDownload from './AssetDownload';
import {assetUrl} from './assetUrl';
import SwiftObservationStudy from './SwiftObservationStudy';
import './briefing-archive.css';

export default function BriefingArchiveGuide() {
  const [selected, setSelected] = useState(0);
  const file = review.companions[selected];
  return <>
    <SwiftObservationStudy/>
    <section className="briefing-archive-guide"><header><h2>阅读一个观测包</h2>
      <p>查询 {review.observationId} 时，SWIFTMASTR 返回的 XRT_Exposure 为 {review.catalogRecord.xrtExposureSeconds.toLocaleString('zh-CN')} 秒，汇总该次观测的各个 XRT 模式。上面的 w4 窗口指向文件只占其中 14,132.829 秒。目录里也保留了筛选和定位所用的仪器记录。</p></header>
      <div className="briefing-file-browser">
        <div role="group" aria-label="选择配套文件">{review.companions.map((f, i) =>
          <button key={f.path} aria-pressed={selected === i} onClick={() => setSelected(i)}><FolderOpen size={16} aria-hidden="true"/>{f.label}</button>)}</div>
        <section aria-live="polite"><FileText size={23} aria-hidden="true"/><h3>{file.path}</h3><p>{file.use}</p>
          <a href={review.archive+file.path} target="_blank" rel="noreferrer">打开归档文件<ArrowUpRight size={14}/></a></section>
      </div>
      <footer><a href={review.archive} target="_blank" rel="noreferrer">查看该观测的完整目录<ArrowUpRight size={14}/></a>
        <a href={review.catalogRecord.url} target="_blank" rel="noreferrer">重查此条目录记录<ArrowUpRight size={14}/></a>
        <AssetDownload href={assetUrl('/data/swift-grb050315/'+review.catalogRecord.snapshot)} name="00111063000-swiftmastr.xml">目录行快照（VOTable）</AssetDownload>
        <a href="https://heasarc.gsfc.nasa.gov/W3Browse/swift/swiftmastr.html" target="_blank" rel="noreferrer">SWIFTMASTR 目录字段<ArrowUpRight size={14}/></a></footer>
    </section>
  </>;
}
