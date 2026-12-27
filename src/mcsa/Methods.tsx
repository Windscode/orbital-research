import { ArrowUpRight } from 'lucide-react'
import { reports, type Result, type Study } from './analysis'

const signed=(n:number)=>(n>0?'+':'')+n.toFixed(1).replace('-','−')
const metrics:[string,(d:Result)=>string|number][]=[
  ['轨道高度 / km',d=>d.altitudeKm],
  ['一圈 / min',d=>d.periodMin.toFixed(1)],
  ['日照 / min',d=>d.sunMin.toFixed(1)],
  ['地影 / min',d=>d.eclipseMin.toFixed(1)],
  ['太阳 β 角 / °',d=>signed(d.betaDeg)],
  ['跟踪误差 / °',d=>d.pointingDeg.toFixed(1)],
  ['相对辐照度',d=>d.insolation.toFixed(3)],
  ['接线模块数',d=>d.ppm],
  ['模块合计 / kW',d=>d.ppmKW.toFixed(2)],
  ['翼根 / kW',d=>d.baseKW.toFixed(2)],
  ['母线 / kW',d=>d.busKW.toFixed(2)],
  ['等效电流 / A',d=>d.effectiveA.toFixed(1)],
  ['原表折算 / kW',d=>d.reportedKW.toFixed(2)],
  ['本站复算 / kW',d=>d.values.sun.toFixed(3)],
  ['有偏差值的组数',d=>d.groups.filter(g=>g.rms!==null).length],
  ['原表均值 / %',d=>d.reportedMeanPct.toFixed(1)],
  ['逐组求均值 / %',d=>d.computedMean.toFixed(2)],
]

function Tables({table}:Study){
  return <>
    <table>
      <caption>NASA/TM-1999-209287　·　表 1 至表 3</caption>
      <thead><tr><th scope="col">试验日期</th>{table.map(d=>
        <th key={d.date} scope="col">{d.date.slice(0,4)}<wbr/>.{d.date.slice(5).replace('-','.')}</th>)}</tr></thead>
      <tbody>{metrics.map(([name,read])=><tr key={name}>
        <th scope="row">{name}</th>
        {table.map(row=><td key={row.date}>{read(row)}</td>)}
      </tr>)}</tbody>
    </table>
    <p>太阳 β 角是太阳方向与轨道平面的夹角。跟踪误差另有 ±3° 不确定度。两者与相对辐照度分开记录，折算时不再额外乘余弦。等效电流由表中母线功率除以 28.5 V 反推。</p>
    <p>1997 年报告表 1 给前两次试验的日照时长为 57.6 和 56.6 min，以 1,371 W/m² 为相对辐照度的基准。这里的时长和功率统一取自 1999 年汇总表，前两次分别为 57.5 和 56.4 min。</p>
    <p>组间均值只用表 3 有数字的各行。1997 年用九个已舍入数值复算得到
      {' '+table[2].computedMean.toFixed(2)}%，与原表 {table[2].reportedMeanPct.toFixed(1)}% 略有差别，原值和复算值都保留。</p>
  </>
}

export function Methods({study}:{study:Study}){
  return <section className="mc-methods">
    <h2>数据与复算</h2>
    <details>
      <summary>四次试验的轨道、日照与功率表</summary>
      <Tables {...study}/>
    </details>
    <details>
      <summary>接线、功率折算与 12% 比较范围</summary>
      <h3>什么是一个发电组？</h3>
      <p>每块光伏模块（PPM）串联 80 个电池片，每 10 个配一只旁路二极管。一个翼段并联两块模块，3 或 4 段再并成一个发电组（GS）。表 2 脚注把 84 写作发电组数。按正文和接线图，84 指模块数，整翼共 12 组。</p>
      <p>1996 年 6 月接入 GS 1、2 和 9–12。调节器还接了其他翼，试验用相邻轨道的电流差分离贡献，作者估计额外的误差约为 ±2%。后续三次采用专门接线测量。GS 11、12 始终未取得独立电流，表 3 在后三次也没有列 GS 10 的数值。</p>
      <h3>哪些量来自测量？</h3>
      <p>表 2 用总电流和 28.5 V 母线电压求调节器输出。光伏模块合计和翼根处的功率来自含压降的计算，两端相减得到各段估计损耗。日照平均功率不能直接当成整圈平均功率。</p>
      <p>为什么损耗接近两成？为沿用站上原有供电系统，每组电缆绕行，平均总长达 48.4 m。1997 年报告第 6.3 节给出两个计算示例。近翼根的第 2 段模块在约 34 V 工作，到母线压降 5.5 V。近翼尖的第 41 段约为 38 V，压降达 9.5 V。</p>
      <p>把接线模块数换算到 84 块，再用相对辐照度消除季节差异。这一步假设每块贡献接近，且输出随辐照度近似成比例。模块温度、指向、局部阴影和调节器工作点仍会影响结果。按报告给出的首末折算值计算
        {' '}(1 − 4.54 / 5.00) ÷ 2.5 ≈ 3.68%/年。作者的模型预期约 4.5%/年。</p>
      <h3>偏差大小能说明什么？</h3>
      <p>各组数字直接取表 3，表示日照段实测与计算电流的 RMS 差。作者按约 5% 数据不确定度和 7% 分析不确定度，采用 12% 作为比较范围。超出范围只提示需要复核，变化方向要从电流曲线及正文判断。</p>
      <p>GS 1 在 1997、1998 年偏高，作者没有确认原因。GS 6 到 1998 年偏低，照片中相邻区域有撞击迹象，但仅凭电流无法确认哪一块受到何种损伤。</p>
    </details>
    <details>
      <summary>如何从扫描件重读图点，误差有多大？</summary>
      <p>复算脚本从两份原件核对接线，按文字位置提取 1999 年报告表格。图点使用 PDF 第 7 页内嵌的 2,544 × 3,300 像素扫描页。左上角为零点，列向右、行向下。每图用三处刻度交点做仿射标定，保留纸面倾斜。</p>
      <p>图 4 的 38 个实心方点和图 6 的 37 个空心圆分别用连通区域识别。图 8 保留 26 个独立三角，另补 10 个人工定位点。部分符号与预测线重叠，未强行分开所有点，也不把这些选点当作完整遥测。</p>
      <p>若横纵各移动 5 像素，图 4 的读数最多约变 0.38 min、0.14 A，图 6 约变 0.54 min、0.29 A，图 8 约变 0.54 min、1.84 °C。
        这是读图敏感度，与传感器不确定度分列。报告直接列出电流 ±1.5 A、温度 ±3.5 °C。电流读数与文中提到的 60 A 满量程和 5% 准确度之间缺少换算说明。</p>
      <p>积分只用图 4。相邻两点电流取平均，乘时间差和 28.5 V，累加后除以 60 得到 Wh。偏移选项把所有点沿同一方向平移，检查系统偏移的影响，不能当作置信区间。</p>
      <h3>在本机复算</h3>
      <p>将下方脚本与 JSON 放入同一目录。用 Python 3.10 或更高版本可离线复算。要从 NASA 重新提取，安装 PyMuPDF 后运行后两行，脚本会核对两份文件的 SHA-256。</p>
      <pre><code>{'python mcsa.py --light --data flight.json\npython -m pip install pymupdf\npython mcsa.py --cache raw --check --data flight.json'}</code></pre>
    </details>
    <div className="mc-sources">
      <a href={reports.hardware+'#page=4'} target="_blank" rel="noreferrer">
        <span>NASA TM-107502 · 1997</span>模块接线、温度传感器与首两次试验 <ArrowUpRight/></a>
      <a href={reports.flight+'#page=6'} target="_blank" rel="noreferrer">
        <span>NASA/TM-1999-209287 · 1999</span>两年半在轨表现与四次试验汇总 <ArrowUpRight/></a>
      <a href="#/vehicles?read=vehicle/mir">
        <span>和平号结构档案</span>对照 1996 年 8 月两船交接的站体布局 <ArrowUpRight/></a>
    </div>
  </section>
}
