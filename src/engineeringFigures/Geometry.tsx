import {useId, useMemo, useState} from 'react'
import {Choices, Diagram, Frame, Key, Slider, blue, fmt, green, grid, orange, pale} from './Controls'
import {attitudeExample, projectionExample, referencePeriod, relativeExample, type Axis} from './kinematics'

export function Projection() {
  const [angle, setAngle] = useState(35)
  const [sigma, setSigma] = useState(1)
  const [noise, setNoise] = useState(0)
  const a = projectionExample(angle, sigma, !noise)
  const clip = useId()
  const half = a.ellipse ? Math.max(a.ellipse.ry + Math.abs(a.y), a.ellipse.rx + Math.abs(a.x)) * 1.14 : 4 * sigma
  const scale = 100 / half
  const x = (u:number) => 170 + u * scale, y = (v:number) => 110 - v * scale
  const line = (measured:number, sign:number) => [half*1.2,-half*1.2].map(v =>
    `${x((measured - sign * a.s * v) / a.c)},${y(v)}`).join(' ')
  return <Frame title="两束测量靠拢时，横向误差放大多少"
    guide="保持测量噪声不变，把夹角从 90° 缩小到 1°，再试试 0°。"
    plot={<>
      <Diagram label="两条等投影直线、原点和估计位置的二维置信椭圆" height={249}>
        <defs><clipPath id={clip}><rect x="4" y="5" width="332" height="210"/></clipPath></defs>
        <g clipPath={`url(#${clip})`}>
          <path d="M0 110H340M170 0V220" stroke={grid}/>
          {a.ellipse && <ellipse cx={x(a.x)} cy={y(a.y)}
            rx={scale * a.ellipse.rx} ry={scale * a.ellipse.ry} stroke={green} strokeWidth="2"
            fill={green} fillOpacity=".11" strokeDasharray="6 3"/>}
          <polyline points={line(a.b1, 1)} stroke={blue} strokeWidth="2"/>
          <polyline points={line(a.b2, -1)} stroke={blue} strokeWidth="2" strokeDasharray="6 4"/>
          <path d="M164 110h12M170 104v12" stroke={pale} strokeWidth="2.8"/>
          {a.ellipse ? <circle cx={x(a.x)} cy={y(a.y)} r="4.7" fill={orange}/>
            : <path d={`M${x(a.x)} 0V220`} stroke={orange} strokeWidth="3"/>}
        </g>
        <text x="6" y="20">y ↑</text><text x="328" y="100" textAnchor="end">x →</text>
        <path d="M14 228v9M14 232.5h100M114 228v9" stroke={pale} strokeWidth="1.6"/>
        <text x="124" y="238">{fmt(half)} m</text>
        <text x="333" y="238" textAnchor="end">＋ 真值</text>
      </Diagram>
      <Key items={a.ellipse ? [['两条测线',blue],['估计点',orange],['95% 椭圆',green]] : [['两条测线',blue],['等残差解集',orange]]}/>
    </>}
    readings={[
      ['白化条件数 κ₂', a.condition === null ? '秩亏' : fmt(a.condition, 1)],
      ['残差范数', fmt(a.residual, 3) + ' m'],
      ['位置偏差', a.ellipse ? fmt(Math.hypot(a.x,a.y)) + ' m' : '不唯一'],
      ['95% 长半轴', a.ellipse ? fmt(a.ellipse.ry) + ' m' : '无界'],
    ]}
    insight={a.ellipse
      ? <>即使两条测线精确相交，位置也可能偏离真值。沿 y 的噪声放大取决于小奇异值 <b>{fmt(a.smallest, 4)} m⁻¹</b>。切换这一次的误差符号，椭圆形状保持不变。</>
      : <>两束都只测到 x。最小二乘确定 x = {fmt(a.x)} m，任意 y 都得到相同残差，二维位置无法唯一确定。</>}
    details={<>
      <p>真值位于原点，投影方向为 (c, ±s)，其中 c = cos(θ/2)，s = sin(θ/2)。两束的独立高斯误差标准差都为 σ，按钮指定一次误差实现。图线表示与测量相容的位置。</p>
      <p>满秩时，白化矩阵的奇异值为 √2 c/σ 与 √2 s/σ。二维 95% 联合置信椭圆的半轴等于 √(−2 ln 0.05) 除以对应奇异值。θ = 90° 时，κ₂ = 1，两个半轴均为 2.448σ。</p>
    </>}
    note="只考虑线性投影与已知噪声方差。图形自动等比例缩放，比较不同夹角时请看标尺。"
    links={[
      ['MIT · 奇异值分解', 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/pages/positive-definite-matrices-and-applications/singular-value-decomposition/'],
      ['NIST · 卡方分布临界值', 'https://www.itl.nist.gov/div898/handbook/eda/section3/eda3674.htm'],
    ]}>
    <Slider name="投影方向夹角" min={0} max={90} step={.1} value={angle} set={setAngle} display={fmt(angle,1) + '°'}/>
    <Choices label="切换测量几何" options={['90° 正交','1° 近并行','0° 重合']}
      selected={[90,1,0].indexOf(angle)} choose={i => setAngle([90,1,0][i])}/>
    <Slider name="单束标准差 σ" min={.1} max={2} step={.1} value={sigma} set={setSigma} display={fmt(sigma,1) + ' m'}/>
    <Choices label="两束误差的取值" options={['+σ 与 −σ','+σ 与 +σ']} selected={noise} choose={setNoise}/>
  </Frame>
}

export function Relative() {
  const [kick, setKick] = useState(1)
  const [percent, setPercent] = useState(100)
  const all = useMemo(() => Array.from({length: 201}, (_,i) => relativeExample(kick, i/100)), [kick])
  const selected = all[percent]
  const extent = Math.max(...all.map(p => Math.max(Math.abs(p.exact.y), Math.abs(p.linear.y))))
  const radial = Math.max(...all.map(p => Math.max(p.exact.x, p.linear.x)))
  const minX = Math.min(...all.map(p => Math.min(p.exact.x, p.linear.x)))
  const x = (y:number) => 301 + y / extent * 285
  const y = (v:number) => 29 + 130 * (radial - v) / (radial - minX)
  const error = Math.max(...all.map(p => p.differenceM))
  const path = (key:'linear'|'exact') => all.map(o => `${x(o[key].y)},${y(o[key].x)}`).join(' ')
  return <Frame title="沿轨加速以后，为何又落到了后方"
    guide="沿参考体的速度方向增加一点速度。先看十分之一圈，再移到一整圈。"
    plot={<>
      <Diagram height={276} label="沿轨相对位置与径向相对位置，及线性解和独立二体解之间的距离差">
        <path d={`M15 ${y(0)}H325M301 25V165`} stroke={grid} fill="none"/>
        <text x="12" y="17">径向 x ↑</text>
        <text x="324" y="17" textAnchor="end">峰值 {fmt(radial,1)} km</text>
        <polyline points={path('exact')} fill="none" stroke={blue} strokeWidth="3.6"/>
        <polyline points={path('linear')} fill="none" stroke={orange} strokeDasharray="7 5" strokeWidth="2"/>
        <circle cx={301} cy={y(0)} r="5" stroke={pale} fill="#101d2b" strokeWidth="2"/>
        <circle cx={x(selected.exact.y)} cy={y(selected.exact.x)} fill={blue} r="5.5"/>
        <circle cx={x(selected.linear.y)} cy={y(selected.linear.x)} stroke={orange} strokeWidth="2.2" r="8" fill="none"/>
        <text x="12" y="184">−{fmt(extent,1)} km</text>
        <text x="324" y="184" textAnchor="end">沿轨 y →</text>
        <path d="M14 213V250H325" fill="none" stroke={grid}/>
        <text x="12" y="208">位置差 · m</text>
        <polyline points={all.map((p, i) => `${14 + 311*i/200},${250 - 40*p.differenceM/error}`).join(' ')}
          fill="none" stroke={green} strokeWidth="2.1"/>
        <circle cx={14+311*percent/200} cy={250-40*selected.differenceM/error} r="4" fill={green}/>
        <text x="14" y="270">0</text><text x="169" y="270" textAnchor="middle">1 T</text><text x="325" y="270" textAnchor="end">2 T</text>
        <text x="325" y="205" textAnchor="end">{fmt(error,1)}</text>
      </Diagram>
      <Key items={[[ '双轨道传播',blue ],['Hill 线性解',orange],['两解差值',green]]}/>
    </>}
    readings={[
      ['二体径向 x',fmt(selected.exact.x,3) + ' km'],['二体沿轨 y',fmt(selected.exact.y,3) + ' km'],
      ['位置差', fmt(selected.differenceM,2) + ' m'],['半长轴增加',fmt(selected.deltaA,3) + ' km'],
    ]}
    insight={<>经过 {fmt(selected.time / 60,1)} 分钟，追踪体{percent === 0 ? '与参考体同处起点' :
      selected.exact.y > 0 ? '暂时位于参考体前方' : '已经落到参考体后方'}。正向脉冲抬高半长轴，平均角速度降低。将脉冲扩大十倍，可检查线性近似的偏差。</>}
    details={<>
      <p>400 km 圆参考轨道取地球半径 6378.137 km，μ = 398600.4418 km³/s²，周期 T = {fmt(referencePeriod,2)} s。两物体初始共点，追踪体增加正横向速度 u。</p>
      <p>令 n = 2π/T。线性解 x = 2u(1 − cos nt)/n，y = u(4 sin nt − 3nt)/n。一整圈后 y = −3uT。另一路从改变后的比能求半长轴，解开普勒方程，再把惯性系位置差投到参考轨道的瞬时径向和横向。</p>
    </>}
    note="教学初值只用于比较二体模型。坐标轴比例不同，参考体固定在原点。未计摄动、控制和安全距离。"
    links={[[ 'MIT · Clohessy–Wiltshire 方程', 'https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/e4f0632a9f1c98f7e9b25492e1a30eb1_lec_26.pdf' ]]}>
    <Slider name="沿轨速度增量" min={.1} max={10} step={.1} value={kick} set={setKick} display={fmt(kick,1) + ' m/s'}/>
    <Choices label="十倍对照" options={['0.1 m/s','1 m/s','10 m/s']} selected={[.1,1,10].indexOf(kick)} choose={i => setKick([.1,1,10][i])}/>
    <Slider name="参考轨道圈数" min={0} max={200} value={percent} set={setPercent} display={fmt(percent/100) + ' T'}/>
    <Choices label="传播时刻" options={['0.1 圈','1 圈','2 圈']} selected={[10,100,200].indexOf(percent)} choose={i => setPercent([10,100,200][i])}/>
  </Frame>
}
const project = ([x, y, z]: Axis) => [170 + 102 * (x-y) / Math.SQRT2, 121 + 102 * (x+y-2*z) / Math.sqrt(6)]
const components = (v: Axis) => v.map(a => fmt(a,2)).join('  ')

export function Attitude() {
  const [x, setX] = useState(90), [z, setZ] = useState(90)
  const [index, setIndex] = useState(0)
  const count = 2 ** index
  const result = attitudeExample(x,z,count)
  const first = project(result.first), second = project(result.second)
  const arc = (order: 0|1) => Array.from({length: 65}, (_,i) => {
    const zAngle = z * Math.PI / 180 * (order ? 1 : i/64)
    const xAngle = order * x * Math.PI / 180 * i/64
    return project([Math.cos(zAngle),Math.sin(zAngle)*Math.cos(xAngle),Math.sin(zAngle)*Math.sin(xAngle)]).join(',')
  }).join(' ')
  const directions: Axis[] = [[1,0,0],[0,1,0],[0,0,1]]
  return <Frame title="把两次转动的顺序交换"
    guide="从同一个单位向量 eₓ 出发，比较绕固定轴转动后的两个终点。"
    plot={<>
      <Diagram label="正交投影的坐标轴与两种转序得到的单位向量" height={246}>
        <circle cx="170" cy="121" r="102" stroke={grid} strokeDasharray="3 5" fill="#102133"/>
        {directions.map((d,i) => {
          const [u,v] = project(d)
          return <g key={i}>
            <path d={`M${340-u} ${242-v}L${u} ${v}`} stroke="#647993" strokeDasharray="5 4"/>
            <text x={u + [28,-28,0][i]} y={v + [17,17,-18][i]} textAnchor="middle">{'XYZ'[i]}</text>
          </g>
        })}
        <circle cx="170" cy="121" r="3" fill={pale}/>
        <polyline points={arc(0)} stroke={blue} strokeWidth="1.8" strokeDasharray="4 3" fill="none"/>
        <polyline points={arc(1)} stroke={orange} strokeWidth="1.8" strokeDasharray="4 3" fill="none"/>
        <path d={`M170 121L${first.join(' ')}`} stroke={blue} strokeWidth="3"/>
        <path d={`M170 121L${second.join(' ')}`} stroke={orange} strokeWidth="2.8"/>
        <circle cx={first[0]} cy={first[1]} r="5.5" fill={blue} stroke="#0e1a28" strokeWidth="1.5"/>
        <circle cx={second[0]} cy={second[1]} r="8" fill="none" stroke={orange} strokeWidth="3"/>
        <text x="170" y="240" textAnchor="middle">两姿态相差 {fmt(result.gap,1)}°</text>
      </Diagram>
      <Key items={[[ '实点 · X 后 Z',blue ],['空心 · Z 后 X',orange]]}/>
    </>}
    readings={[
      ['先 X 后 Z · 向量分量',components(result.first)],
      ['先 Z 后 X · 向量分量',components(result.second)],
    ]}
    insight={<>完整姿态的最小转角差为 <b>{fmt(result.gap,2)}°</b>。它比较整个坐标架。仅比较同一根向量，可能遗漏绕这根向量的转动。</>}
    details={<>
      <p>取列向量、标量在前的 Hamilton 四元数。先 X 后 Z 对应 q_z ⊗ q_x。两角均为 90° 时，蓝点指向 Y，橙圈指向 Z，两个完整姿态相差 120°。</p>
      <p>再单独检验归一化积分。令机体绕 Z 轴以 90°/s 匀速旋转 1 s，用显式 Euler 分步更新，每步后将四元数归一化。</p>
      <Slider name="更新步数" min={0} max={6} value={index} set={setIndex} display={count + ' 步'}/>
      <p>最终模长 {fmt(Math.hypot(...result.euler),6)}，与解析结果仍相差 <b>{fmt(result.eulerError,6)}°</b>。归一化只修正长度。</p>
    </>}
    note="虚线是单位向量端点在正交投影中的路径。固定轴与机体随动轴的乘法次序不同。"
    links={[[ 'JPL · 旋转与四元数', 'https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/rotation.html' ]]}>
    <Slider name="绕固定 X 轴" min={-180} max={180} step={5} value={x} set={setX} display={x + '°'}/>
    <Slider name="绕固定 Z 轴" min={-180} max={180} step={5} value={z} set={setZ} display={z + '°'}/>
    <Choices label="转序特例" options={['两次 90°','只绕 Z 轴','两次 180°']}
      selected={x === 90 && z === 90 ? 0 : x === 0 && z === 90 ? 1 : x === 180 && z === 180 ? 2 : -1}
      choose={i => {setX([90,0,180][i]); setZ([90,90,180][i])}}/>
  </Frame>
}
