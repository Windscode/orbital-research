import { useState } from 'react'
import { Box, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react'
import type { Vehicle } from './types'
import { assetUrl } from './assetUrl'
import './fleet-exhibit.css'

type Props = {
  vehicles: Vehicle[]
  total: number
  region: string
  onRead: (v: Vehicle) => void
  onModel: (v: Vehicle) => void
}
export default function FleetExhibit({
  vehicles,
  total,
  region,
  onModel,
  onRead,
}: Props) {
  const [picked, setPicked] = useState('')
  const item =
    vehicles.find((v) => v.id === picked) ||
    vehicles.find(
      (v) => v.id === (region === '中国' ? 'change-6' : 'voyager-1'),
    ) ||
    vehicles[0]
  const step = (delta: number) => {
    const i = vehicles.findIndex((v) => v.id === item?.id)
    setPicked(vehicles[(i + delta + vehicles.length) % vehicles.length].id)
  }
  return (
    <header className="fleet-exhibit">
      <div className="fleet-exhibit-copy">
        <small>SPACEFLIGHT COLLECTION</small>
        <h1>飞行器档案</h1>
        <p>
          从实物照片、公开参数到三维构型，按飞行年份查阅 {total}{' '}
          个型号的结构与任务记录。
        </p>
        <div className="fleet-exhibit-count">
          <b>{vehicles.length}</b>
          <span>
            当前筛选型号
            <br />
            {region === '全部地区' ? '跨地区馆藏' : region + '馆藏'}
          </span>
        </div>
      </div>
      {item ? (
        <div className="fleet-display">
          <button
            className="fleet-projection"
            onClick={() => (item.model ? onModel(item) : onRead(item))}
            aria-label={
              '打开' + item.name + (item.model ? '的三维构型' : '的资料')
            }
          >
            <img
              alt={item.name + '档案模型的静态投影'}
              src={assetUrl('/models/' + item.id + '.webp')}
            />
            <span>
              <Box size={14} /> 查看三维构型
            </span>
          </button>
          <div className="fleet-plate">
            <small>
              {item.year}　/　{item.country}
            </small>
            <h2>{item.name}</h2>
            <p>{item.family}</p>
            <button className="fleet-file" onClick={() => onRead(item)}>
              <BookOpen size={15} /> 阅读型号档案
            </button>
            <div className="fleet-stepper">
              <button
                aria-label="陈列上一个型号"
                disabled={vehicles.length < 2}
                onClick={() => step(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <label>
                <span>选择陈列型号</span>
                <select
                  aria-label="选择陈列型号"
                  value={item.id}
                  onChange={(e) => setPicked(e.target.value)}
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.year}　{v.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                aria-label="陈列下一个型号"
                disabled={vehicles.length < 2}
                onClick={() => step(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="fleet-no-match">
          当前筛选没有匹配型号。可在下方调整地区、年代或关键词。
        </div>
      )}
    </header>
  )
}
