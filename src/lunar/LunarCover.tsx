import {
  ArrowUpRight,
  Box,
  Earth,
  Focus,
  MoveUpRight,
  Sun,
  X,
} from 'lucide-react'
import { memo, useEffect, useRef, useState } from 'react'
import { assetUrl } from '../assetUrl'
import OrbitDrawing from './OrbitDrawing'
import {
  cameraAxes,
  clockText,
  coverCamera,
  elapsed,
  type Readout,
} from './geometry'
import {
  nominal,
  orbit,
  PassPlayer,
  usePassPlayer,
  type Player,
} from './PassPlayer'
import { afterCrossing, bookmarkSecond, replayAddress } from './replay'
import preview from './globe-first.webp?inline'
import './lunar-cover.css'

const axes = cameraAxes(coverCamera)
const StableSky = memo(function StableSky() {
  return <div className="pass-sky" aria-hidden="true" />
})

const Moon = memo(function Moon() {
  const [failed, setFailed] = useState(false)
  return (
    <>
      <img
        className="lunar-image"
        alt="由 LRO 反照率与激光高程绘制的月球。实线在正面，虚线是被月球遮住的弧段。"
        style={{ backgroundImage: 'url(' + preview + ')' }}
        src={failed ? preview : assetUrl('/images/lro/globe-1440.webp')}
        srcSet={
          failed
            ? undefined
            : assetUrl('/images/lro/globe-688.webp') +
              ' 688w, ' +
              assetUrl('/images/lro/globe-1440.webp') +
              ' 1440w'
        }
        sizes="(max-width: 700px) 72vw, (max-width: 1070px) 40vw, (max-width: 1670px) 35vw, 585px"
        width="1440"
        height="1440"
        fetchPriority="high"
        draggable={false}
        onError={() => setFailed(true)}
      />
      {failed && (
        <button className="lunar-retry" onClick={() => setFailed(false)}>
          重新载入高清月面
        </button>
      )}
    </>
  )
})

export function LunarDisc({ point }: { point: Readout }) {
  return (
    <div className="lunar-disc">
      <Moon />
      <OrbitDrawing point={point} axes={axes} />
    </div>
  )
}

function Visibility({ name, angle }: { name: string; angle: number }) {
  const blocked = angle < 0
  return (
    <div>
      <dt>{name}通视</dt>
      <dd className="earth-contact">
        <i className={blocked ? 'lost' : ''} />
        {blocked ? '遮挡' : '可见'}
      </dd>
    </div>
  )
}

function Contact({ player, body }: { player: Player; body: 'sun' | 'earth' }) {
  const solar = body === 'sun'
  const label = solar ? '日心再现' : '地心再现'
  const time = afterCrossing(nominal[body].egress)
  const Icon = solar ? Sun : Earth
  const clock = clockText(orbit, time, 1)
  return (
    <button
      type="button"
      className={'pass-contact ' + body}
      onClick={() => player.seek(time)}
      aria-label={'跳至' + label + ' ' + clock + ' UTC'}
      aria-pressed={!player.playing && Math.abs(time - player.time) < 0.05}
      title={
        '跳至' +
        clock +
        ' UTC，' +
        (solar ? '太阳' : '地球') +
        '中心刚刚露出月缘'
      }
    >
      <span>
        <Icon size={16} aria-hidden />
        {label}
      </span>
      <time>{clock}</time>
    </button>
  )
}

function remember(time: number) {
  const address = replayAddress(location.hash, time)
  if (address && address !== location.hash)
    history.replaceState(history.state, '', address)
}

export default function LunarCover() {
  const player = usePassPlayer()
  const { point, time, playing } = player
  const [meta, setMeta] = useState(false)
  const legend = useRef<HTMLButtonElement>(null)
  const passLink = '#/lab?experiment=lro&t=' + bookmarkSecond(time)
  useEffect(() => {
    if (!playing) remember(time)
  }, [time, playing])
  function leave() {
    if (playing) {
      remember(time)
      player.seek(time)
    }
  }
  return (
    <section
      className="lunar-cover"
      aria-labelledby="flyby-title"
      ref={player.panel}
    >
      <StableSky />
      <div className="lunar-spread">
        <div className="lunar-text">
          <div className="flight-kicker">
            <i /> 轨道回放 <span /> LRO <span />{' '}
            {orbit.utc.slice(0, 10).replaceAll('-', '.')}
          </div>
          <h1 id="flyby-title">绕月一周</h1>
          <p>
            跟随月球勘测轨道器 LRO 飞越月背。
            <br />
            太阳和地球，谁先从月缘升起？
          </p>
          <div className="pass-actions">
            <a href={passLink} onClick={leave}>
              进入仿真实验 <ArrowUpRight size={19} />
            </a>
            <a href="#/vehicles?model=lro" onClick={leave}>
              <Box size={18} />
              三维构型
            </a>
          </div>
          <dl className="lunar-metrics">
            <div>
              <dt>轨道高度</dt>
              <dd>
                {point.height.toFixed(1)} <small>km</small>
              </dd>
            </div>
            <div>
              <dt>月固系速度</dt>
              <dd>
                {point.speed.toFixed(3)} <small>km/s</small>
              </dd>
            </div>
            <Visibility name="日心" angle={point.sunAngle} />
            <Visibility name="地心" angle={point.earthAngle} />
          </dl>
        </div>
        <div
          className="lunar-window"
          onKeyDown={(e) => {
            if (meta && e.key === 'Escape') {
              e.stopPropagation()
              setMeta(false)
              legend.current?.focus()
            }
          }}
        >
          <LunarDisc point={point} />
          <button
            className="pass-legend"
            ref={legend}
            aria-expanded={meta}
            aria-controls={meta ? 'lro-legend' : undefined}
            onClick={() => {
              leave()
              setMeta((v) => !v)
            }}
          >
            <Focus size={16} /> 图像与数据
          </button>
          {meta && (
            <div className="pass-legend-text" id="lro-legend">
              <strong>月固系正投影</strong>
              <button
                aria-label="收起图像与数据"
                onClick={() => {
                  setMeta(false)
                  legend.current?.focus()
                }}
              >
                <X size={16} />
              </button>
              <p>
                轨道虚线在月球背面。时间尺上，金色段表示日心被遮挡，蓝色段表示地心被遮挡。日面边缘比日心更早露出。
              </p>
              <p>
                高度以半径 1,737.4 km 的月球为基准。轨迹来自 PDS 的 LRO
                重建星历。月面由 NASA SVS 的 LROC 与 LOLA 数据绘制，光照固定在
                01:30 UTC。
              </p>
              <a href={passLink + '&panel=sources'} onClick={leave}>
                核对来源与算法 <MoveUpRight size={14} />
              </a>
            </div>
          )}
        </div>
      </div>
      <div className="cover-player">
        <PassPlayer player={player} />
        <div
          className="pass-contacts"
          role="group"
          aria-label="跳到目标中心露出月缘的时刻"
        >
          <Contact player={player} body="sun" />
          <span>相隔 {elapsed(nominal.delay)}</span>
          <Contact player={player} body="earth" />
        </div>
      </div>
    </section>
  )
}
