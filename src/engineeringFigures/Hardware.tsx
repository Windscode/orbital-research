import {useState} from 'react'
import {Choices, Diagram, Frame, Key, Slider, blue, fmt, green, grid, orange, pale} from './Controls'
import {craft, diskExchange, inertiaExample, modalExample, modes} from './mechanics'

function Spring({from, to, y, active = false}: {from: number; to: number; y: number; active?: boolean}) {
  const coil = Array.from({length: 11}, (_,i) =>
    `${from + 6 + (to - from - 12) * i / 10},${y + (!i || i===10 ? 0 : i%2 ? 7 : -7)}`).join(' ')
  return <polyline points={`${from},${y} ${coil} ${to},${y}`} stroke={active ? orange : blue} fill="none" strokeWidth="1.75"/>
}

export function Structural() {
  const [load,setLoad] = useState(0), [force,setForce] = useState(1), [zeta,setZeta] = useState(2)
  const {full, truncated, f1, f2, amplitude} = modalExample(load,force,zeta)
  const row = (state:typeof full, y:number, label:string) => {
    const centers = [108 + state.u1 * 1650, 226 + state.u2 * 1650]
    return <g>
      <text x="12" y={y-46}>{label}</text>
      <text x="327" y={y-46} textAnchor="end">{fmt(state.compressionN,3)} N</text>
      <path d={`M12 ${y-27}v46H328v-46`} stroke="#7893ac" strokeWidth="3" fill="none"/>
      <Spring from={14} to={centers[0]-19} y={y}/>
      <Spring from={centers[0]+19} to={centers[1]-19} y={y} active={Math.abs(state.compressionN)>1e-10}/>
      <Spring from={centers[1]+19} to={326} y={y}/>
      {centers.map((v,i) => {
        const f = i ? f2 : f1, end = v + f*27
        return <g key={i}>
          <rect x={v-19} y={y-17} width="38" height="34" rx="3" fill="#254863" stroke={blue} strokeWidth="1.4"/>
          <text x={v} y={y+5} textAnchor="middle">{i+1}</text>
          <path d={`M${i?226:108} ${y-20}v45`} stroke="#b6d3ed" strokeDasharray="3 5" opacity=".6"/>
          {f !== 0 && <path d={`M${v} ${y-28}H${end}l${-Math.sign(f)*6} -4M${end} ${y-28}l${-Math.sign(f)*6} 4`}
            stroke={orange} strokeWidth="2.5" fill="none"/>}
          <text x={v} y={y+40} textAnchor="middle">{fmt((i?state.u2:state.u1)*1000,2)} mm</text>
        </g>
      })}
    </g>
  }
  return <Frame title="保留第一振型，漏掉了哪一股力"
    guide="比较两排滑块。试试只推左侧、两侧同推和相向推压。"
    plot={<>
      <Diagram label="双滑块三弹簧静力解与仅取同向振型的截断解" height={235}>
        {row(full,64,'完整解 · 中间压缩力')}
        <path d="M10 117H330" stroke={grid}/>
        {row(truncated,183,'仅第一振型')}
      </Diagram>
      <Key items={[[ '约束弹簧',blue ],['施力与受压中簧',orange]]}/>
    </>}
    readings={[
      ['完整压缩力',fmt(full.compressionN,4)+' N'],['截断压缩力',fmt(truncated.compressionN,4)+' N'],
      ['左滑块位移误差',fmt((truncated.u1-full.u1)*1000,3)+' mm'],
      ['右滑块位移误差',fmt((truncated.u2-full.u2)*1000,3)+' mm'],
    ]}
    insight={load === 1
      ? '同向、等大的载荷只激发第一振型。两个滑块同步移动，中间弹簧不变长，截断解在这个工况下恰好正确。'
      : <>第一振型只允许两滑块同向等量移动。{load === 2 ? '反向载荷与它正交，截断解完全不动。' : '只推左侧仍会激发反向振型。'}中间弹簧的压缩力全部来自第二振型。</>}
    details={<>
      <p>每块质量 1 kg，三根弹簧刚度均为 100 N/m。两块的同向位移为 (F₁ + F₂)/200 m，反向分量为 ±(F₁ − F₂)/600 m，式中力取 N。误差按截断解减完整解计算。</p>
      <p>再单独施加两路同相的简谐力，每路幅值 0.01 N，角频率取第一阶固有频率 10 rad/s。改变阻尼可检查稳态位移幅值 F/(2ζk)。</p>
      <Slider name="第一阶阻尼比" min={1} max={5} step={.1} value={zeta} set={setZeta} display={fmt(zeta,1)+'%'}/>
      <p>两个滑块的稳态振幅均为 <b>{fmt(amplitude*1000,3)} mm</b>。这个频响算例独立于上方静力图。</p>
    </>}
    note="图中位移为放大示意，竖虚线标出平衡位置。对同步基座激励有效的质量覆盖率，无法直接保证局部弹簧力精度。"
    links={[[ 'MIT · 模态叠加', 'https://ocw.mit.edu/courses/2-003sc-engineering-dynamics-fall-2011/resources/lecture-23-vibration-by-mode-superposition/' ]]}>
    <Choices label="静力方向" options={modes.map(x => x.label)} selected={load} choose={setLoad}/>
    <Slider name="每个受力点的力" min={.1} max={2} step={.1} value={force} set={setForce} display={fmt(force,1)+' N'}/>
    <div className="ef-list"><span>左侧 F₁ <b>{fmt(f1,1)} N</b></span><span>右侧 F₂ <b>{fmt(f2,1)} N</b></span></div>
  </Frame>
}

export function Inertia() {
  const [left,setLeft] = useState(0), [right,setRight] = useState(65), [extra,setExtra] = useState(10)
  const m = inertiaExample(left,right,extra)
  const scale = 48
  const x = (u:number) => 170 + scale*u, y = (v:number) => 149 - scale*v
  const cx = x(m.cx), cy = y(m.cy)
  const varying = m.highAxis === null ? 0 : -m.highAxis * 180 / Math.PI
  const align = (angle:number) => {setLeft(angle);setRight(angle)}
  return <Frame title="展开一块翼板，质心和主轴怎样移动"
    guide="先把两侧同时展开，再转动右侧翼板，比较质心偏移和非对角惯量。"
    plot={<>
      <Diagram label="箱体与两块薄板的俯视图，叠加通过组合质心的两条平面内主轴" height={249}>
        <path d="M10 149H330M170 26V229" stroke={grid} strokeDasharray="4 6"/>
        <text x="12" y="20">y ↑</text>
        <text x="331" y="20" textAnchor="end">x →</text>
        <rect x={x(-craft.x/2)} y={y(craft.y/2)} width={craft.x*scale} height={craft.y*scale}
          fill="#384e66" stroke="#b2c4d7" strokeWidth="1.6"/>
        {m.panels.map(p =>
          <g key={p.side} transform={`translate(${x(p.side*craft.hinge)} ${y(0)}) rotate(${-Math.atan2(p.dy,p.dx)*180/Math.PI})`}>
            <path d={`M0 0H${craft.panelLength*scale}`} stroke="#6ca7d3" strokeWidth="8"/>
            {Array.from({length: 6},(_,i) => <path key={i}
              d={`M${(i+1)/6*craft.panelLength*scale} -4v8`} stroke="#172a3c" strokeWidth="1.5"/>)}
            <circle r="4.5" fill="#112135" stroke="#bbcbde" strokeWidth="2"/>
          </g>)}
        {m.highAxis !== null && <g transform={`translate(${cx} ${cy}) rotate(${varying})`}>
          <path d="M-77 0H77" stroke={green} strokeWidth="2.2"/>
          <path d="M0 -77V77" stroke={blue} strokeDasharray="5 3" strokeWidth="2.2"/>
        </g>}
        <path d="M162 149H178M170 141V157" stroke={pale} strokeWidth="2"/>
        <circle cx={cx} cy={cy} r="5" fill={orange} stroke="#101924" strokeWidth="1.4"/>
        <path d="M15 225v8M15 229h48M63 225v8" stroke={pale} strokeWidth="1.7"/>
        <text x="73" y="234">1 m</text>
        <text x="330" y="234" textAnchor="end">{fmt(m.totalMass,1)} kg</text>
      </Diagram>
      <Key items={[[ '组合质心',orange ],['较大面内主惯量轴',green],['较小轴',blue]]}/>
    </>}
    readings={[
      ['质心 x',fmt(m.cx*1000,2)+' mm'],['质心 y',fmt(m.cy*1000,2)+' mm'],
      ['Iₓᵧ',fmt(m.ixy,3)+' kg·m²'],['Izz',fmt(m.izz,3)+' kg·m²'],
    ]}
    insight={<>绕质心的三个主惯量从小到大为 <b>{m.principal.map(a => fmt(a,2)).join('、')} kg·m²</b>。左右等质量且镜像对称时，Iₓᵧ 为零。转动一侧后，主轴可以偏离箱体坐标轴。</>}
    details={<>
      <p>均匀实心箱体为 120 kg，沿 x、y、z 的尺寸为 1.6、1.2、0.8 m。两片均匀薄板长 2.2 m，沿 z 宽 0.9 m，各自标称 8 kg。转轴位于 x = ±0.85 m，平行于 z，支座质量忽略。</p>
      <p>图示从 +z 方向看。0° 指向两侧，90° 平行于 +y。先按质量加权求组合质心，再汇总相对质心的二阶矩 C，取 I = tr(C)E − C。下表为当前惯量矩阵。</p>
      <table>
        <caption>关于组合质心 · kg·m²</caption>
        <thead><tr><th scope="col">轴</th>{['x','y','z'].map(k => <th scope="col" key={k}>{k}</th>)}</tr></thead>
        <tbody>{[[m.ixx,m.ixy,0],[m.ixy,m.iyy,0],[0,0,m.izz]].map((r,i) =>
          <tr key={i}><th scope="row">{'xyz'[i]}</th>{r.map((v,j) => <td key={j}>{fmt(v,3)}</td>)}</tr>)}</tbody>
      </table>
    </>}
    note="尺寸和质量均为教学假设。图中薄板厚度夸张，铰轴与长度按比例绘制。每个角度对应静态构型，未模拟展开过程。"
    links={[[ 'MIT · 平行轴定理', 'https://ocw.mit.edu/courses/2-003sc-engineering-dynamics-fall-2011/resources/parallel-axis-theorem/' ]]}>
    <Choices label="同步调整翼板" options={['两侧展开','两侧折起']} selected={left === right && left === 0 ? 0 : left === right && left === 90 ? 1 : -1}
      choose={i => align(i*90)}/>
    <Slider name="左侧翼板" min={0} max={90} value={left} set={setLeft} display={left+'°'}/>
    <Slider name="右侧翼板" min={0} max={90} value={right} set={setRight} display={right+'°'}/>
    <Slider name="右板增重" min={0} max={50} value={extra} set={setExtra} display={extra+'%'}/>
  </Frame>
}
export function Radiation() {
  const [radius,setRadius] = useState(40), [distance,setDistance] = useState(30)
  const [gray,setGray] = useState(0), [bath,setBath] = useState(0)
  const sky = [0,250,300][bath], epsilon = gray ? .8 : 1
  const a = diskExchange(.25, radius/100, distance/100, 300, 250, sky, epsilon)
  const x1 = 170 - distance*.96, x2 = 170 + distance*.96, r1 = 48, r2 = radius*1.92
  return <Frame title="小盘看到大盘，大盘也看到同样比例吗"
    guide="把右盘半径调到 25 cm，再逐步放大。比较两个视因子和乘上面积后的结果。"
    plot={<>
      <Diagram label="两块同轴圆盘的轴向剖面和各自指向对方的视因子" height={284}>
        <path d="M10 113H330" stroke={grid} strokeDasharray="5 4"/>
        {[-1,1].map(sign => <g key={sign}>
          <path d={`M${x1} ${113+sign*r1}L${x2} ${113+sign*r2}L${x1} ${113-sign*r1}`}
            stroke="#7899b3" strokeDasharray="4 3" fill="none"/>
          <path d={`M${x1} 113L${x2} ${113+sign*r2}`} stroke={orange} opacity=".6"/>
        </g>)}
        <path d={`M${x1} ${113-r1}v${2*r1}`} stroke={orange} strokeWidth="7"/>
        <path d={`M${x2} ${113-r2}v${2*r2}`} stroke={blue} strokeWidth="7"/>
        <text x={x1-12} y="98" textAnchor="end">①</text>
        <text x={x1-12} y="137" textAnchor="end">300 K</text>
        <text x={x2+12} y="98">②</text>
        <text x={x2+12} y="137">250 K</text>
        <text x="11" y="21">间距 {distance} cm</text>
        {[[a.f12,orange],[a.f21,blue]].map(([v,color],i) =>
          <g key={i} transform={`translate(0,${233+i*31})`}>
            <text x="13" y="6">{i ? 'F₂₁' : 'F₁₂'}</text>
            <rect x="55" y="-5" width="190" height="11" fill={grid} rx="2"/>
            <rect x="55" y="-5" width={190 * Number(v)} height="11" fill={String(color)} rx="2"/>
            <text x="327" y="6" textAnchor="end">{fmt(100*Number(v),1)}%</text>
          </g>)}
      </Diagram>
      <Key items={[[ '盘 1 → 盘 2',orange ],['盘 2 → 盘 1',blue],['其余向环境',grid]]}/>
    </>}
    readings={[
      ['A₁ F₁₂',fmt(a.a1*a.f12,5)+' m²'],['A₂ F₂₁',fmt(a.a2*a.f21,5)+' m²'],
      ['盘 1 到盘 2 净交换',fmt(a.q12,2)+' W'],['环境净吸收',fmt(a.qEnv,2)+' W'],
    ]}
    insight={<>两盘交换面积相等。{radius === 25 ? '当前面积也相等，两个方向的视因子相同。'
      : '面积较小的一面，指向对面的视因子更大。'}切换环境温度，观察开口处净功率如何变号。负值表示环境向两面净供热。</>}
    details={<>
      <p>两盘平行同轴，半径为 r₁、r₂，间距 d。令 S = r₁² + r₂² + d²，F₁₂ = 2r₂² / (S + √(S² − 4r₁²r₂²))。反向交换盘号即可。</p>
      <p>未指向另一面的部分指向均匀黑体环境。每面辐射度 J = εσT⁴ + (1 − ε)G，G 包含对面和环境的入射。面间净交换为 A₁F₁₂(J₁ − J₂)。</p>
      <p>盘 1 净向外 {fmt(a.q1,3)} W，盘 2 净向外 {fmt(a.q2,3)} W，相加得到 {fmt(a.q1+a.q2,3)} W。单面净功率与盘间交换量应分开记录。</p>
    </>}
    note="只计相对的两个正面。黑体结果采用精确视因子，灰体将每面近似为均匀辐射度。线段示意可见边界，未做光线抽样。"
    links={[
      ['Howell · 同轴圆盘 C-41', 'https://www.thermalradiation.net/sectionc/C-41.html'],
      ['Ansys · 视因子互易性', 'https://innovationspace.ansys.com/courses/wp-content/uploads/sites/5/2020/05/Lesson-2-View-factors.pdf#page=8'],
    ]}>
    <Slider name="盘 2 半径" min={10} max={50} value={radius} set={setRadius} display={radius+' cm'}/>
    <Slider name="两盘间距" min={5} max={80} value={distance} set={setDistance} display={distance+' cm'}/>
    <Choices label="两面发射率" options={['黑体 ε = 1','灰体 ε = 0.8']} selected={gray} choose={setGray}/>
    <span>环境辐射温度</span>
    <Choices label="环境辐射温度" options={['0 K','250 K','300 K']} selected={bath} choose={setBath}/>
  </Frame>
}
