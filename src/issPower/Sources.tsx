import { ArrowUpRight, Box } from 'lucide-react'
import { papers, type Study } from './analysis'

export function Sources({study}:{study:Study}){
  const citations=[
    [papers.spw25,'NASA Glenn 2025 · 第 5、11 至 14 页（PDF）'],
    [study.currentSource,'NASA Glenn 2024 · 第 13 张（PPTX，约 14 MB）'],
    [papers.station,'供电通道与桁架方位 · 第 5 页'],
    [papers.mission,'2022 年 12 月 · 出舱拔线'],
    [papers.install,'2023 年 6 月 · 1B 接入'],
    [papers.final,'2026 年 11 月 · 最后一组安装'],
  ]
  return <section className="ip-sources">
    <h2>从六组到八组</h2>
    <p>报告的统计止于 2024 年。2026 年，2A 和 3B 也装上了卷展翼。可以在三维模型中对比布局，现有两份报告不足以推出新构型还有几串失效。</p>
    <div className="ip-actions">
      {[['2021','最初两组'],['2023','增至六组'],['2026','八组就位']].map(([year,name])=>
        <a href={'#/vehicles?model=iss&part=irosa-'+year+'&assembly=power-'+year} key={year}>
          <Box/>{year}　{name}
        </a>)}
    </div>
    <details className="ip-details">
      <summary>查看八通道明细与判读方法</summary>
      <table>
        <thead><tr><th>通道</th><th>桁架</th><th>旧翼失效</th><th>已改接</th><th>仍受影响</th></tr></thead>
        <tbody>{study.wings.map(w=><tr key={w.id}>
          <th>{w.id}</th><td>{w.beam}</td><td>{w.count}</td><td>{w.changed}</td><td>{w.remaining}</td>
        </tr>)}</tbody>
        <tfoot><tr><th colSpan={2}>2024 年末</th><td>{study.legacy}</td><td>{study.changed}</td><td>{study.remaining}</td></tr></tfoot>
      </table>
      <p>从 2025 年报告第 14 页提取失效标记和卷展翼的四边形轮廓，保留原图倾斜角。逐个判断两者是否有面积重叠，边界相切不计。按安装批次合计，各年都能对上第 13 页两条线的差值。</p>
      <p>第 13 页图纵坐标从 445 到 13 像素对应 0 到 50 串。按年末刻度读图后取最近整数。第 5 页回顾图共 {study.historical} 个标记，第 13 页在 2018 年末读为 {study.annual[18].count} 串，2019 年末才到 {study.annual[19].count} 串。这里保留差异。</p>
      <p>分流电流主图从 85.5 到 451 像素对应 120 到 50 A。按原图的圆形与方形标记拟合中心，再用各图独立的坐标轴换算。精度受点的遮挡、图像分辨率及坐标轴判读限制。</p>
      <p>下载下方 Python 程序和 JSON，放在同一目录，用 Python 3.10 或更新版本运行。只核算本地数据无需额外依赖。</p>
      <code>python iss_power.py --light --data strings.json</code>
      <p>若要从 NASA 重新提取，安装 PyMuPDF 后运行下列命令。首次运行下载两份原件并核验 SHA-256，之后可离线复查。</p>
      <code>python -m pip install pymupdf</code>
      <code>python iss_power.py --cache raw --check --data strings.json --out rebuilt</code>
    </details>
    <h3>原件与任务记录</h3>
    <div className="ip-citations">
      {citations.map(([url,name])=><a href={url} target="_blank" rel="noreferrer" key={url}>
        {name}<ArrowUpRight/>
      </a>)}
    </div>
  </section>
}
