import { useState } from 'react'
import { Box, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react'
import type { DirectoryVehicle as Vehicle } from './fleetDirectoryData'
import { assetUrl } from './assetUrl'
import './fleet-exhibit.css'

type Props = {
  vehicles: Vehicle[]
  total: number
  pending: boolean
  failed: boolean
  region: string
  onRead: (v: Vehicle) => void
  onModel: (v: Vehicle) => void
}
export default function FleetExhibit({
  vehicles,
  total,
  pending,
  failed,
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
    <header className="fleet-exhibit" aria-busy={pending}>
      <div className="fleet-exhibit-copy">
        <small>
          FLIGHT ARCHIVE　/　
          {vehicles.length && !pending ? (
            <>
              {vehicles[0].year}{' '}
              {vehicles[0].year !== vehicles[vehicles.length - 1].year &&
                '— ' + vehicles[vehicles.length - 1].year}
            </>
          ) : (
            '···'
          )}
        </small>
        <h2>飞行器编年录</h2>
        <p>按任务年代排列 {total} 个型号，可选三型对照尺寸、结构和构型依据。</p>
        <div className="fleet-exhibit-count">
          <b>{pending || failed ? '…' : vehicles.length}</b>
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
              width={900}
              height={675}
              alt={item.name + '的三维构型渲染'}
              src={assetUrl('/images/fleet-v26/' + item.id + '.webp')}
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
          {pending
            ? '正在读取筛选资料…'
            : failed
              ? '资料读取失败，可在下方重试。'
              : '没有匹配的型号。可在下方调整地区、年代或关键词。'}
        </div>
      )}
    </header>
  )
}
