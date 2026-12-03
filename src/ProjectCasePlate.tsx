import BearingPreview from './BearingPreview'
import './bearing-preview.css'
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { assetUrl } from './assetUrl'
const records = [
  {
    name: '结构承压',
    section: 'bearing-test',
    asset: 'project-bearing/instrument.webp',
    alt: '试验机、双相机及夹具中的散斑钢板',
    title: '钢板第二次经过 120 kN',
    caption: '背侧位移计在峰前读到 6.272 mm，在峰后读到 20.383 mm。',
    credit: 'Studer & Taras · 论文试验装置图 / CC BY 4.0',
  },
  {
    name: '质量与惯量',
    section: 'swing-inertia',
    asset: 'project-swing/specimen.webp',
    alt: '地面摆架上的红色试件',
    title: '摆架换支点之后',
    caption: '同一试件在两处支点各做三次自由振荡，再与两档网格的质量属性对照。',
    credit: 'Gabl 等 · University of Edinburgh / CC BY 4.0',
  },
  {
    name: '板卡温场',
    section: 'board-probes',
    asset: 'project-board-thermal/probe-layout.webp',
    alt: 'AcubeSAT 板卡的铜箔、焊盘与过孔局部',
    title: '从板上走线找到器件测点',
    caption: '将十一处工程测点定位到板卡，分别查看器件与表面温度记录。',
    credit: 'AcubeSAT OBC · 公开板图及本站处理',
  },
]
export default function ProjectCasePlate() {
  const [index, setIndex] = useState(0)
  const item = records[index]
  return (
    <div className="project-case-plate">
      <div role="group" aria-label="选择工程样本">
        {records.map((r, i) => (
          <button
            aria-pressed={index === i}
            key={r.name}
            onClick={() => setIndex(i)}
          >
            {r.name}
          </button>
        ))}
      </div>
      <a href={'#/project?section=' + item.section}>
        <figure>
          <img src={assetUrl('/data/' + item.asset)} alt={item.alt} />
          <figcaption>{item.credit}</figcaption>
        </figure>
        <div>
          <strong>
            {item.title}
            <ArrowUpRight size={16} />
          </strong>
          <p>{item.caption}</p>
        </div>
      </a>
      {index===0&&<BearingPreview/>}
    </div>
  )
}
