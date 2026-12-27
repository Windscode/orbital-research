import { lazy, Suspense } from 'react'
import { fleetRoom } from './catalogRoutes'
import './exhibit.css'

const MissionIndex = lazy(() => import('./MissionIndex'))
const AgencyRoom = lazy(() => import('./AgencyModelRoom'))
const FleetScale = lazy(() => import('./FleetScale'))
const LauncherScale = lazy(() => import('./LauncherScale'))
const Directory = lazy(() => import('./VehicleDirectory'))

export type VehicleActions = {
  onRead: (v: { id: string }) => void
  onModel: (v: { id: string }) => void
}

type Props = VehicleActions & {
  saved: string[]
  toggle: (id: string) => void
}

const rooms = [
  ['index', '型号总目', 'index'],
  ['turntable', '构型转台', 'index&pose=cassini'],
  ['scale', '同尺陈列', 'scale'],
  ['single', '逐型浏览', 'single'],
  ['external', '机构原模', 'external'],
] as const

export default function VehicleAtlas(props: Props) {
  const params = new URLSearchParams(location.hash.split('?')[1])
  const room = fleetRoom(params)
  const index = room === 'index' || room === 'turntable'
  const height = params.get('axis') === 'height'
  const navigation = (
    <nav className="fleet-nav" aria-label="选择飞行器陈列方式">
      <h1>飞行器档案</h1>
      <div>
        {rooms.map(([id, label, url]) => (
          <a
            key={id}
            href={room === id ? location.hash : '#/vehicles?exhibit=' + url}
            aria-current={room === id ? 'page' : undefined}
          >
            {label}
          </a>
        ))}
      </div>
    </nav>
  )
  const { onRead, onModel } = props
  return (
    <div className="hangar">
      {!index && (
        <header className="fleet-top">
          {navigation}
          {room === 'scale' && (
            <nav className="scale-choice" aria-label="选择比较尺寸">
              <a
                href={height ? '#/vehicles?exhibit=scale' : location.hash}
                aria-current={!height ? 'page' : undefined}
              >
                太阳翼展
              </a>
              <a
                href={
                  height
                    ? location.hash
                    : '#/vehicles?exhibit=scale&axis=height'
                }
                aria-current={height ? 'page' : undefined}
              >
                火箭高度
              </a>
            </nav>
          )}
        </header>
      )}
      <Suspense fallback={<p role="status">正在打开飞行器档案…</p>}>
        {index ? (
          <MissionIndex
            navigation={navigation}
            turning={room === 'turntable'}
            onRead={onRead}
            onModel={onModel}
          />
        ) : room === 'external' ? (
          <AgencyRoom onModel={onModel} />
        ) : room === 'scale' ? (
          height ? (
            <LauncherScale onRead={onRead} onModel={onModel} />
          ) : (
            <FleetScale onRead={onRead} onModel={onModel} />
          )
        ) : (
          <Directory {...props} />
        )}
      </Suspense>
    </div>
  )
}
