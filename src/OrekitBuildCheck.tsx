import { useState } from 'react'
import { ArrowDownToLine } from 'lucide-react'
import manifest from '../research/orekit-build-v26.json'
import AssetDownload from './AssetDownload'
import { assetUrl } from './assetUrl'
import './orekit-build.css'

export default function OrekitBuildCheck() {
 const [java,setJava]=useState(17)
 const limits: Record<number,number>={8:52,11:55,17:61,21:65}
 return <section className="obc" aria-label="Orekit 类文件检查">
  <header>
   <div>这个 Java 环境能加载哪一版？</div>
   <p>选一个目标环境，比较两个发布包里 <code>org/orekit/</code> 下每个类文件的版本。以下结果来自静态读取。</p>
   <div role="group" aria-label="模拟 Java 运行环境">{[8,11,17,21].map(v=>
    <button type="button" key={v} onClick={()=>setJava(v)} aria-pressed={java===v}>Java {v}</button>)}</div>
  </header>
  <p className="obc-rule">Java {java} 支持的最高主版本号为 {limits[java]}。最后两个字节按大端序读取。</p>
  <div className="obc-builds" aria-live="polite">
   {manifest.builds.map(b=>{
    const supported=b.major<=limits[java]
    return <div key={b.version}>
     <strong>Orekit {b.version}</strong>
     <code>{b.header.slice(0,-5)}<mark>{b.header.slice(-5)}</mark></code>
     <span>{b.classes.toLocaleString('zh-CN')} 个类 · 主版本均为 {b.major}</span>
     <span>Hipparchus {b.hipparchus}</span>
     <output data-compatible={supported}>{supported?'满足类版本要求':'版本过高，至少需要 Java '+b.java}</output>
    </div>
   })}
  </div>
  <small>展示的八字节文件头来自 {manifest.example}。通过此项仍需检查其他依赖、数据文件和实际调用。</small>
  <footer>
   <AssetDownload href={assetUrl('/repro/orekit_build.py')}><ArrowDownToLine size={15}/> Python 复核脚本</AssetDownload>
   <a href={manifest.spec+'#jvms-4.1'} target="_blank" rel="noreferrer">JVM 规范表 4.1-A ↗</a>
  </footer>
  <details><summary>原始制品与 SHA-256</summary><p>运行 <code>python orekit_build.py</code>。使用 Python 3.10 或更高版本，首次下载约 18 MB，校验后直接读取压缩包。</p>
   {manifest.builds.flatMap(b=>Object.entries(b.sources).map(([k,s])=><div key={b.version+k}><a href={s.url} target="_blank" rel="noreferrer">{b.version}.{k} · {s.bytes.toLocaleString('zh-CN')} B ↗</a><code>{s.sha256}</code></div>))}
  </details>
 </section>
}
