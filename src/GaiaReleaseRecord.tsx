import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import archive from '../research/gaia-release-v25.json'
import { assetUrl } from './assetUrl'
import './research-plates.css'
export default function GaiaReleaseRecord() {
  const [field, pick] = useState('angular_distance')
  const detail = archive.fields.find((f) => f[0] === field)!
  return (
    <section className="release-record">
      <img
        src={assetUrl('/images/software-v25/m67-field.webp')}
        alt="固定 DR3 样本的天球投影，橙色为自行半径 1 mas/yr 内的源"
      />
      <div>
        <small>Gaia@AIP　/　跨版数据字典</small>
        <h2>两个编号，六个字段</h2>
        <code>{archive.title}</code>
        <div className="release-fields">
          {archive.fields.map((f) => (
            <button
              key={f[0]}
              aria-pressed={field === f[0]}
              onClick={() => pick(f[0])}
            >
              {f[0]}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {detail[3]}　
          <code>
            {detail[1]}
            {detail[2] ? ' · ' + detail[2] : ''}
          </code>
        </p>
        <footer>
          <a href={archive.url} target="_blank" rel="noreferrer">
            查阅完整表结构 <ArrowUpRight size={13} />
          </a>
          <a href="#/resources?bench=gaia-archive">
            打开 M67 的 DR3 星表 <ArrowUpRight size={13} />
          </a>
          <a href="#/vehicles?model=gaia">
            查看盖亚构型 <ArrowUpRight size={13} />
          </a>
        </footer>
      </div>
    </section>
  )
}
