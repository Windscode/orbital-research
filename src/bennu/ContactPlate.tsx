import { canUseNavigationKey } from '../navigationKeys'
import { lazy, Suspense, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Orbit,
  RotateCcw,
} from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { exposureHref } from '../bennuData'
import film from '../../research/bennu-contact-v24.json'
import type { OsirisPose, OsirisTimeline } from '../osirisPose'
import { save } from '../orbitLabUI'
import { plateImage, lonLat, samcam, type Site } from './site'
import { relative, utc, poseTable, type Sight, type Session } from './session'
const Encounter = lazy(() => import('./Encounter'))

type Panel = {
  site: Site
  t: OsirisTimeline
  p: OsirisPose
  s: Session
  set: (next: Partial<Session>) => void
}
const choices: { key: Sight; label: string }[] = [
  { key: 'side', label: '侧上方' },
  { key: 'above', label: '俯视' },
  { key: 'sensor', label: '沿镜头' },
  { key: 'wing', label: '看双翼' },
]
export function ScenePanel({ site, s, p, set }: Omit<Panel, 't'>) {
  const [free, turn] = useState(false)
  const [reset, home] = useState(0)
  const photo = s.section === 'photo'
  const sensor = useMemo(() => samcam(site.meta, p, s.lens), [site, p, s.lens])
  const resetView = () => {
    turn(false)
    home((n) => n + 1)
  }
  const wing = s.sight === 'wing',
    camera = s.sight === 'sensor',
    far = p.radialHeightM > 39
  return (
    <div className="bn-scene">
      <header>
        <span>
          {camera ? '地形投影' : wing || far ? '机体姿态' : '夜莺采样区'}
        </span>
        <div role="group" aria-label="观察方向">
          {choices
            .filter((item) => photo || item.key !== 'sensor')
            .map((item) => (
              <button
                key={item.key}
                aria-pressed={s.sight === item.key}
                onClick={() => {
                  resetView()
                  set({ sight: item.key })
                }}
              >
                {item.label}
              </button>
            ))}
        </div>
      </header>
      <div className={'bn-viewport' + (free ? ' bn-grab' : '')}>
        <Suspense fallback={<span className="bn-wait">载入场景…</span>}>
          <Encounter
            pose={p}
            site={site}
            sensor={sensor}
            pixel={s}
            sight={s.sight}
            lines={s.lines}
            free={free}
            reset={reset}
            flight={!photo}
          />
        </Suspense>
        {!camera && (
          <div className="bn-rotate">
            <button
              title="启用鼠标或触屏手动旋转、缩放"
              aria-pressed={free}
              onClick={() => turn(!free)}
            >
              <Orbit />
              {free ? '结束旋转' : '手动旋转'}
            </button>
            {free && (
              <button aria-label="恢复观察方向" onClick={resetView}>
                <RotateCcw />
              </button>
            )}
          </div>
        )}
      </div>
      <div className="bn-scene-legend">
        {photo && !wing && (
          <label>
            <input
              type="checkbox"
              checked={s.lines}
              onChange={() => set({ lines: !s.lines })}
            />
            {camera
              ? p.radialHeightM <= 8
                ? '交点与网格'
                : '显示交点'
              : '视场与光线'}
          </label>
        )}
        <span>
          {camera
            ? '静态地形，不含手臂与扬尘'
            : wing
              ? '仅重放机体与翼角，臂姿固定'
              : far
                ? '超出局部场景，单看机体'
                : photo
                  ? '青线为视场，橙线为所选方向'
                  : '局部静态地形 · 示意光照'}
        </span>
      </div>
    </div>
  )
}
const unit = (x: number) => x.toFixed(3)
export function ContactPlate({ site, t, p, s, set }: Panel) {
  const i = s.frame,
    f = t.frames[i],
    photo = film.frames[i]
  const change = (index: number) => set({ frame: index, t: relative(t, index) })
  const sensor = samcam(site.meta, p, s.lens)
  const ray = sensor.ray(s)
  const intersection = site.hit(ray)
  const triangle = intersection ? plateImage(site, sensor, intersection) : null
  const other = site.hit(
    samcam(site.meta, p, s.lens === 'pitch' ? 'field' : 'pitch').ray(s),
  )
  const pos = intersection ? lonLat(intersection.point) : null
  const clamp = (v: number) => Math.max(0, Math.min(1023, v))
  const shift: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }
  const tick = Date.parse(f.geometryUtc)
  const coords = [s.u, 1023 - s.v].join(', ')
  const snapshot = () =>
    save(
      {
        version: 1,
        units: { distance: 'm', time: 'UTC', angles: 'deg' },
        frame: t.frame,
        source: f,
        pose: p,
        calibration: site.meta.camera,
        displayPixel: { u: s.u, v: s.v },
        fitsZeroBased: [s.u, 1023 - s.v],
        lens: s.lens,
        originM: ray.origin.toArray(),
        unitRay: ray.unit.toArray(),
        halfAngleDeg: sensor.halfAngle,
        projectedPlate: triangle,
        dsk: site.meta.shape,
        grid: site.meta.mesh,
        intersection: intersection
          ? { ...intersection, point: intersection.point.toArray(), ...pos }
          : null,
        limits:
          'Geometric ray at label geometry UTC, static surface. No occlusion, distortion, dust or contact model.',
      },
      'samcam-' + f.sourceIndex + '-' + s.u + '-' + s.v + '.json',
    )
  return (
    <>
      <div className="bn-film">
        <div className="bn-frames">
          <button
            disabled={i === 0}
            onClick={() => change(i - 1)}
            aria-label="上一幅实拍"
          >
            <ChevronLeft />
          </button>
          <div
            className="bn-thumbs"
            role="group"
            aria-label="按原始曝光编号选帧"
          >
            {t.frames.map((row, j) => (
              <button
                key={row.sourceIndex}
                onClick={() => change(j)}
                aria-pressed={j === i}
                aria-label={
                  '第 ' +
                  row.sourceIndex +
                  ' 帧，' +
                  row.utc.slice(11, -1) +
                  ' UTC'
                }
                title={
                  String(row.sourceIndex).padStart(3, '0') +
                  ' · ' +
                  row.utc.slice(11, -1) +
                  ' UTC'
                }
              >
                <img src={assetUrl(film.frames[j].thumbnail)} alt="" />
                <span>{row.sourceIndex}</span>
              </button>
            ))}
          </div>
          <button
            disabled={i === t.frames.length - 1}
            onClick={() => change(i + 1)}
            aria-label="下一幅实拍"
          >
            <ChevronRight />
          </button>
        </div>
        <div className="bn-pair">
          <div className="bn-original">
            <header>
              <span>
                实拍 <b>SamCam</b>
              </span>
              <time dateTime={f.utc}>{utc(f.utcMs)} UTC</time>
            </header>
            <button
              className="bn-negative"
              aria-label={
                '选择第 ' +
                f.sourceIndex +
                ' 帧的像元，当前列 ' +
                s.u +
                ' 行 ' +
                s.v +
                '。方向键逐点移动，加 Shift 移动十点。'
              }
              onClick={(e) => {
                if (!e.detail) return
                const r = e.currentTarget.getBoundingClientRect()
                set({
                  u: clamp(Math.floor(((e.clientX - r.left) * 1024) / r.width)),
                  v: clamp(Math.floor(((e.clientY - r.top) * 1024) / r.height)),
                })
              }}
              onKeyDown={(e) => {
                if (!canUseNavigationKey(e)) return
                if (e.key === 'Home') {
                  e.preventDefault()
                  set({ u: 512, v: 512 })
                  return
                }
                if (!shift[e.key]) return
                e.preventDefault()
                const [x, y] = shift[e.key],
                  k = e.shiftKey ? 10 : 1
                set({ u: clamp(s.u + x * k), v: clamp(s.v + y * k) })
              }}
            >
              <img
                key={f.sourceIndex}
                draggable={false}
                alt={photo.alt}
                src={assetUrl(photo.src)}
                width="1024"
                height="1024"
              />
              {s.sight === 'sensor' && s.lines && triangle && (
                <svg
                  className="bn-triangle"
                  viewBox="-0.5 -0.5 1024 1024"
                  aria-hidden
                >
                  <polygon
                    points={triangle.map(({ u, v }) => u + ',' + v).join(' ')}
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}
              <i
                style={{
                  left: ((s.u + 0.5) * 100) / 1024 + '%',
                  top: ((s.v + 0.5) * 100) / 1024 + '%',
                }}
                aria-hidden="true"
              />
            </button>
            <div className="bn-image-meta">
              <span>第 {f.sourceIndex} 帧 / 117</span>
              <a href={exposureHref(i)}>
                看原图与记录 <ArrowUpRight />
              </a>
            </div>
          </div>
          <ScenePanel {...{ s, p, site, set }} />
        </div>
        <div className="bn-measures">
          <div>
            <span>曝光起始</span>
            <strong>{utc(f.utcMs)}</strong>
          </div>
          <div>
            <span>姿态计算时刻</span>
            <strong>{utc(tick)}</strong>
          </div>
          <div>
            <span>质心径向高度</span>
            <strong>
              {unit(p.radialHeightM)} <small>m</small>
            </strong>
          </div>
          <div>
            <span>质心径向速度</span>
            <strong>
              {(p.radialRateMps * 100).toFixed(2)} <small>cm/s</small>
            </strong>
          </div>
        </div>
      </div>
      <div className="bn-lab">
        <section>
          <div className="bn-chapter">01　/　117 次曝光中选取 14 幅</div>
          <h2>{photo.title}</h2>
          <p>{photo.caption}</p>
          <div className="bn-shortcuts">
            <button onClick={() => change(5)} aria-pressed={i === 5}>
              69　接触前
            </button>
            <button onClick={() => change(6)} aria-pressed={i === 6}>
              70　接触后
            </button>
            <button onClick={() => change(7)} aria-pressed={i === 7}>
              71　扬尘
            </button>
          </div>
          <p>
            比较 69、70 两幅，再看第 71
            幅。视场内的颗粒会动，右侧地形保持不变。高度取探测器质心至同一径向地表的差，负速度表示接近贝努中心。
          </p>
          <p className="bn-credit">
            2020.10.20 · 影像由 NASA / Goddard / University of Arizona
            提供。曝光间隔不等，亮度范围统一为 I/F 0–0.065。
          </p>
          <a href={f.sourceUrl} target="_blank" rel="noreferrer">
            本帧 PDS 产品和标签 <ArrowUpRight />
          </a>
        </section>
        <section>
          <div className="bn-chapter">02　/　像元与地形</div>
          <h2>从照片向地表投一条射线</h2>
          <p>
            点选实拍，或用方向键移动十字线。试着在角落和中央切换两种视场近似，比较交点的偏移。
          </p>
          <div className="bn-shortcuts">
            <button
              aria-pressed={s.lens === 'pitch'}
              onClick={() => set({ lens: 'pitch' })}
            >
              焦距与像元
            </button>
            <button
              aria-pressed={s.lens === 'field'}
              onClick={() => set({ lens: 'field' })}
            >
              名义视场
            </button>
            <button onClick={() => set({ u: 512, v: 512 })}>
              <Crosshair /> 回到中心附近
            </button>
          </div>
          <dl className="bn-readings">
            <div>
              <dt>显示列、行</dt>
              <dd>
                {s.u}, {s.v}
              </dd>
            </div>
            <div>
              <dt>FITS 列、行</dt>
              <dd>{coords}</dd>
            </div>
            <div>
              <dt>水平视场</dt>
              <dd>{(sensor.halfAngle * 2).toFixed(3)}°</dd>
            </div>
            <div>
              <dt>相机至交点</dt>
              <dd>
                {intersection
                  ? unit(intersection.range) + ' m'
                  : '未落在局部地形'}
              </dd>
            </div>
            <div>
              <dt>地形三角面编号</dt>
              <dd>{intersection?.plate ?? '—'}</dd>
            </div>
            <div>
              <dt>三角面投影最长边</dt>
              <dd>
                {triangle
                  ? Math.max(
                      ...triangle.map(({ u, v }, i) =>
                        Math.hypot(
                          u - triangle[(i + 1) % 3].u,
                          v - triangle[(i + 1) % 3].v,
                        ),
                      ),
                    ).toFixed(1) + ' px'
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>地心纬度与东经</dt>
              <dd>
                {pos
                  ? pos.latitude.toFixed(3) +
                    '°N　' +
                    pos.longitude.toFixed(3) +
                    '°E'
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>两种近似的交点距离</dt>
              <dd>
                {intersection && other
                  ? (1000 * intersection.point.distanceTo(other.point)).toFixed(
                      2,
                    ) + ' mm'
                  : '—'}
              </dd>
            </div>
          </dl>
          <p className="bn-credit">
            行列从 0
            开始。射线穿过机身和尘埃直达静态地形，不能用交点识别石块或确定触点。两种近似的差异只反映模型选择。选“沿镜头”后，实拍上用青线勾出命中的地形三角面。
          </p>
          <div className="bn-downloads">
            <button onClick={snapshot}>
              <ArrowDownToLine />
              当前射线 JSON
            </button>
            <button
              onClick={() =>
                save(poseTable(t, true), 'samcam-14-poses.csv', 'text/csv')
              }
            >
              <ArrowDownToLine />
              14 次拍摄 CSV
            </button>
          </div>
        </section>
      </div>
    </>
  )
}
