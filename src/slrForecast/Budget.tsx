import {clockTime,rmsMm} from '../slrObservations'
import {alternatives,choices,testChange,type Pass} from './analysis'
import {signed,type View,type Change} from './view'

type Props={pass:Pass;view:View;change:Change}
export function Budget({pass,view,change}:Props){
  const p=pass.points[view.point-1],s=p.main
  const delta=testChange(pass,p,view.test)
  const unit=Math.abs(delta)>=1000?'km':Math.abs(delta)>=1?'m':'mm'
  const scaled=unit==='km'?delta/1000:unit==='m'?delta:delta*1000
  const [pressure,temperature,humidity]=s.meteo.met
  const figures=[
    ['观测减发射时刻斜距',s.observed-s.instant],
    ['改用双程几何均值',s.instant-s.geometry],
    ['扣除光学大气延迟',-s.optical],
    ['扣除引力延迟',-s.gravity],
    ['加回反射器至质心改正',s.com],
    ['扣除台站偏差',-s.bias],
  ] as const
  return <section className="sfp-block">
    <div className="sfp-sectionhead">
      <div><small>测距改正　/　{pass.info.name} · 第 {view.point} 点</small>
        <h2>从往返光时到单程残差</h2></div>
      <label>选择标准点 <select value={view.point} onChange={e=>change({point:+e.target.value})}>
        {pass.points.map((r,i)=><option key={r.t} value={i+1}>{i+1} · {clockTime(r.t)}</option>)}
      </select></label>
    </div>
    <div className="sfp-budget">
      <div>
        <h3>{pass.primary.title} · {pass.confirmed?'原报匹配':'候选预报'}</h3>
        <p>第 {p.event.line} 行的往返光时为 {p.event.tofS} s。乘光速再除以二，得到 {s.observed.toFixed(3)} m。</p>
        <dl>{figures.map(([title,value])=><div key={title}><dt>{title}</dt><dd>{signed(value,4)} m</dd></div>)}
          <div className="sfp-total"><dt>合计 O − C</dt><dd>{signed(s.residual,4)} m</dd></div>
        </dl>
        <p>各项先按未舍入值相加。多列出的小数用于核算，几何与改正模型仍有误差。</p>
      </div>
      <div className="sfp-sensitivity">
        <h3>只改一个条件</h3>
        <p>其他输入不变，重新求解双程光时。查看残差相对基准解的变化。</p>
        <div role="group" aria-label="重算对照条件" className="sfp-choices">
          {choices.map(k=><button key={k} onClick={()=>change({test:k})} aria-pressed={view.test===k}>{alternatives[k][0]}</button>)}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <small>{alternatives[view.test][0]} · 残差变化</small>
          <strong>{signed(scaled,3)} <span>{unit}</span></strong>
          <p>{alternatives[view.test][1]}{view.test==='eccentricity'&&
            (Math.hypot(...pass.s.eccentricity)===0?' 该站三轴偏移均为零。':' 该站偏心向量长 '+Math.hypot(...pass.s.eccentricity).toFixed(3)+' m。')}</p>
        </div>
      </div>
    </div>
    <details className="sfp-calculation">
      <summary>检查双程几何、大气与测站条件</summary>
      <div>
        <div><h3>发射 → 反射 → 接收</h3>
          <p>发射瞬间至预报质心的斜距为 {s.instant.toFixed(3)} m。光上行 {(s.up*1000).toFixed(6)} ms，返回 {(s.down*1000).toFixed(6)} ms。
            以反射时刻的地固轴为准，分别旋转发射和接收端，双程几何路程除以二得 {s.geometry.toFixed(3)} m。</p></div>
        <div><h3>532 nm · 仰角 {s.elevation.toFixed(2)}°</h3>
          <p>温度 {temperature.toFixed(2)} K，气压 {pressure.toFixed(2)} hPa，相对湿度 {humidity.toFixed(1)}%。
            记录 20 按时刻线性内插。{s.meteo.held&&'此点超出气象时段 '+Math.abs(p.t-s.meteo.at).toFixed(4)+' 秒，沿用最近端点。'}
            光学延迟用 Mendes–Pavlis 与 FCULa 两程分别计算，地球引力取单极项。</p></div>
        <div><h3>台站偏差 {signed(pass.s.biasMm,1)} mm</h3>
          <p>CRD H4 指示系统延迟已改正。ILRS 偏差表 51 项仍需从单程观测扣除，负偏差会使结果增大。
            取本站质心改正 {pass.s.comMm.toFixed(1)} mm。{pass.primary.cpf.h5?'CPF H5 另列的近似量未叠加。':'本预报未给出近似量。'}</p></div>
        <div><h3>可辨识的尺度</h3>
          <p>本站在此组报告的回波散布折合 {rmsMm(p.event.rmsPs).toFixed(2)} mm。站址速度、海潮负荷和未建模的大气变化都可能影响残差。
            {pass.id==='tsukuba'?'筑波的速度字段标准差为 0.5 m/年，此处的厘米尾数尤其需要谨慎。':'一次过站无法独立分离测站偏差和卫星轨道误差。'}</p></div>
      </div>
    </details>
  </section>
}
