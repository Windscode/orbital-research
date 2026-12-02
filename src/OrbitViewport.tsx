import { lazy, Suspense, type ComponentProps } from 'react'
import { EARTH_RADIUS, orbitElements } from './orbit'

const Scene = lazy(() => import('./OrbitScene'))

export function OrbitProfile({ perigee, apogee }: { perigee: number; apogee: number }) {
  const { a, e } = orbitElements(perigee, apogee)
  const rx = 17,
    ry = rx * Math.sqrt(1 - e * e)
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" className="orbit-profile">
      <ellipse
        cx="20"
        cy="20"
        rx={rx}
        ry={ry}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <circle
        cx={20 + rx * e}
        cy="20"
        r={(rx * EARTH_RADIUS) / a}
        fill="currentColor"
        opacity=".5"
      />
      <circle cx="3" cy="20" r="1.8" fill="currentColor" />
    </svg>
  )
}

export default function OrbitViewport(props: ComponentProps<typeof Scene>) {
  return (
    <Suspense
      fallback={
        <div className="orbital-scene orbital-loading" role="status">
          <OrbitProfile perigee={props.config.perigee} apogee={props.config.apogee} />
          <span>轨道平面投影 · 三维视图载入中</span>
        </div>
      }
    >
      <Scene {...props} />
    </Suspense>
  )
}
