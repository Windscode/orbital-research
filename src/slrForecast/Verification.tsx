import {assetUrl} from '../assetUrl'
import {clockTime,recordSource} from '../slrObservations'
import type {Pass,Raw,Forecast} from './analysis'

const reading=[
  ['ILRS · CRD 2.01 §1.5、记录 10 / 11 / 20','https://ilrs.gsfc.nasa.gov/docs/2026/crd_v2.01e5.pdf'],
  ['ILRS · 标准点时间窗与实际发射历元','https://ilrs.gsfc.nasa.gov/data_and_products/data/npt/np_algo_amendment2012.html'],
  ['ILRS · CPF 2.00 插值与 H1 / H2 / H5','https://ilrs.gsfc.nasa.gov/docs/2026/cpf_2.00h-3.pdf'],
  ['ILRS · 地面标志与光学参考点','https://ilrs.gsfc.nasa.gov/network/site_information/index.html'],
  ['EDC · 分析中心使用的模型','https://edc.dgfi.tum.de/en/ilrs-ac/'],
  ['Rodríguez、Otsubo 与 Appleby · 目标质心','https://doi.org/10.1007/s00190-019-01315-0'],
  ['Mendes 等 · FCULa 映射函数','https://ilrs.gsfc.nasa.gov/docs/2001GL014394.pdf'],
  ['Mendes 与 Pavlis · 光学天顶延迟','https://ilrs.gsfc.nasa.gov/docs/2004/2004GL020308.pdf'],
  ['CIPM-2007 · 水汽压附录 A1','https://www.nist.gov/system/files/documents/calibrations/CIPM-2007.pdf'],
  ['IERS 2010 · 第 7 章固体潮','https://iers-conventions.obspm.fr/content/chapter7/tn36_c7.pdf'],
  ['IERS 2010 · 第 11 章引力延迟','https://iers-conventions.obspm.fr/content/chapter11/tn36_c11.pdf'],
  ['ERFA · 日月位置与地球自转','https://github.com/liberfa/erfa/tree/master/src'],
]
const resources:Record<string,string>={
  'slrf.snx':'SLRF2020 · 位置速度解 2026-02-05',
  'eccxyz.snx':'ILRS · 测站偏心 XYZ 2026-05-27',
  'dhf.snx':'ILRS · 站偏差 DHF 2026-05-27',
  'com6.260112.tar.gz':'IGN · 质心改正表 2026-01-12',
  'com.231128.tar.gz':'IGN · 质心改正旧表 2023-11-28',
}
function external(url:string,label:string){
  return <a href={url} target="_blank" rel="noreferrer">{label}</a>
}
function stamp(t:number){
  const iso=new Date(Date.UTC(2026,11,1)+t*1000).toISOString()
  return iso.slice(5,10)+' '+iso.slice(11,16)
}

function ForecastLine({f,raw}:{f:Forecast;raw:Raw}){
  return <div>
    <strong>{f.title}</strong>
    <span>生成 {stamp(f.issued)} UTC · {f.cpf.interval} s 采样</span>
    <div>{external('https://edc.dgfi.tum.de/en/data/cpf2/'+f.cpf.record+'/','EDC '+f.cpf.record)}
      {external(raw.sources[f.cpf.file].url,'完整 CPF')}</div>
  </div>
}

export function Headers({pass,raw}:{pass:Pass;raw:Raw}){
  const {fields,s,primary,alternate,confirmed}=pass
  return <section className="sfp-block" tabIndex={-1} id="sfp-headers">
    <div className="sfp-sectionhead">
      <div><small>预报溯源　/　{pass.info.name} · {s.id}</small>
        <h2>{confirmed?'5 项吻合，找到与记录相符的原报':'4 项吻合，仍有一处冲突'}</h2></div>
      {external(recordSource(pass.info),'EDC 观测 '+pass.info.normalId)}
    </div>
    <p>观测文件 CRD 的 H5 记录跟踪所用的预报。逐项与轨道预报文件 CPF 的头段比对。
      {confirmed?'标准点和单发文件的 H5 相同。字段吻合支持原报识别，无法证明测站运行时未做本地修正。':
        '即使候选预报的残差较小，也不能据此认定它就是当时使用的文件。'}</p>
    <div className="sfp-headers">
      <div className="sfp-head-check">
        <table>
          <thead><tr><th>字段</th><th>观测 H5</th><th>{confirmed?'原报':'候选'}</th><th>替代</th></tr></thead>
          <tbody>{fields.map(f=><tr key={f.name} className={f.match?'':'sfp-different'}>
            <th scope="row">{f.name}{!f.match&&<small>不符</small>}</th>
            <td>{f.value}</td><td>{f.claimed}</td><td>{f.alternate}</td>
          </tr>)}</tbody>
        </table>
        <p>类型 1 指 CPF。以 H2 的起始月日时为准。序号按 H1 的日序号 × 100 加子序号合成，保留前导零。提供方忽略大小写。</p>
      </div>
      <div className="sfp-reports">
        <ForecastLine f={primary} raw={raw}/>
        <ForecastLine f={alternate} raw={raw}/>
        <p>SGF 33501 在三站首个标准点之前生成，覆盖三个弧段。它统一作为替代预报，生成时刻与起算时刻可以不同。</p>
      </div>
    </div>
    <details>
      <summary>查看未拆分的 H5 与两份预报头</summary>
      <pre>{s.np.h5}</pre>
      {[primary,alternate].map(f=><pre key={f.title}>{[f.cpf.h1,f.cpf.h2,f.cpf.h5].filter(Boolean).join('\n')}</pre>)}
      <p>CPF 自身的 H5 在此处表示近似质心偏移，含义与 CRD H5 不同。以上数值均用各站的 532 nm 目标改正，未重复加入近似偏移。</p>
    </details>
  </section>
}

function Bracket({f,t}:{f:Forecast;t:number}){
  const i=f.cpf.xyz.findIndex(r=>r[0]>t)
  const block=f.cpf.xyz.slice(i-5,i+5)
  return <details>
    <summary>{f.title} · 10 个预报历元</summary>
    <div className="sfp-scroll" tabIndex={0} role="region" aria-label={f.title+' 的居中 10 点 XYZ 插值记录'}>
      <table><thead><tr><th>源文件行</th><th>UTC</th><th>X / m</th><th>Y / m</th><th>Z / m</th></tr></thead>
        <tbody>{block.map(([sec,x,y,z,line],j)=><tr key={sec} className={j===4||j===5?'sfp-current':''}>
          <th scope="row">{line}</th><td>{clockTime(sec)}</td>
          <td>{x.toFixed(3)}</td><td>{y.toFixed(3)}</td><td>{z.toFixed(3)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>反射时刻 {clockTime(t,6)} UTC 落在高亮的第 5、6 行之间。每一个坐标分量独立作 9 次拉格朗日插值。</p>
  </details>
}

export function Verification({pass,raw,point}:{pass:Pass;raw:Raw;point:number}){
  const {s}=pass
  const p=pass.points[point-1]
  return <section className="sfp-block sfp-verify">
    <div className="sfp-sectionhead">
      <div><small>数据与方法　/　{pass.info.name} · 第 {point} 点</small><h2>从源文件复算</h2></div>
    </div>
    <p>下方的两组坐标只取当前反射时刻附近的十行。完整输入索引另列三站四份观测、四份预报和五个分析文件，含原件校验值。</p>
    <Bracket f={pass.primary} t={p.t+p.main.up}/>
    <Bracket f={pass.alternate} t={p.t+p.alternate.up}/>
    <details>
      <summary>测站坐标与分析边界</summary>
      <p>{s.site} · SLRF2020 {s.solution} 解，从 {s.validFrom} 起生效。表内时间用年、年积日、日内秒。位置参考历元为 2015 年 1 月 1 日，速度按每年 365.25 天外推。</p>
      <div className="sfp-scroll" tabIndex={0} role="region" aria-label="SLRF2020 测站坐标与台站偏心">
        <table><thead><tr><th>分量</th><th>位置 / m</th><th>速度 / mm/年</th><th>速度 σ / mm/年</th><th>偏心 / m</th></tr></thead>
          <tbody>{['X','Y','Z'].map((a,i)=><tr key={a}><th scope="row">{a}</th><td>{s.xyz[i].toFixed(4)}</td>
            <td>{(s.velocity[i]*1000).toFixed(4)}</td><td>{(s.sigmas[i+3]*1000).toFixed(3)}</td>
            <td>{s.eccentricity[i].toFixed(4)}</td></tr>)}</tbody>
        </table>
      </div>
      <p>质心改正采用 2026 年 IGN 表，单位为毫米。{s.in2023?'此站数值与 2023 年表相同。':
        '筑波在 2024 年地震后分段。DHF 标为需估计站偏差，本例未拟合。2023 年压缩包的 LAGEOS-1 表缺少 7306，故不宣称重现该版规范解。'}</p>
      <pre>{s.signature}</pre>
      <p>日月位置由 ERFA 计算，UT1 近似 UTC，极移取零。固体潮仅保留日月二、三阶同相弹性项。
        未做海潮与气压负荷、震后运动、完整地球定向和钟差解算。三站的时段、观测仰角与预报来源不同，不宜据其残差排列测站精度。</p>
    </details>
    <details>
      <summary>原始文件与 SHA-256</summary>
      <div className="sfp-files">{Object.entries(raw.sources).map(([file,source])=>{
        const isCrd=file.endsWith('.crd')
        return <div key={file}>
          {external(source.url,resources[file]??(isCrd?file:source.url.split('/').pop()!))}
          {isCrd&&<a download href={assetUrl('/data/lageos-slr/'+file)}>本站快照</a>}
          <code>{source.sha256}</code>
        </div>
      })}</div>
      <p>CRD 取 EDC 记录页内的原始数据段，换行统一为 LF 后校验。CPF 取完整归档文件。页面使用的 JSON 保留插值所需数据段和行号。</p>
    </details>
    <details>
      <summary>规范、论文与独立复算方法</summary>
      <div className="sfp-literature">{reading.map(([label,url])=><div key={url}>{external(url,label)}</div>)}</div>
      <p>下载 Python 脚本和 JSON 到同一目录，使用 Python 3.10 或更新版本运行第一条命令，可离线重算全部记录。若要从 EDC、ILRS 和 IGN 重新提取，另装 pyerfa 再运行第二条命令。</p>
      <pre>{'python slr_forecast.py --light --data forecast.json --out rebuilt\npython slr_forecast.py --cache slr-cache --out from-source'}</pre>
      <p>观测和预报由国际激光测距服务 ILRS 的测站、预报中心与 EUROLAS 数据中心提供。本页的近似计算和解释由本站负责。</p>
    </details>
  </section>
}
