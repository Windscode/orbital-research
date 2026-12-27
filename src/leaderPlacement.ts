type XY = [number, number]
export type LeaderPlacement = { anchor: XY; elbow: XY; button: XY }

/**
 * Offset the active tag along a diagonal, with a short horizontal landing.
 * Use a consistent side while the camera orbits. A tag should only flip near
 * the edge, never when the point of interest passes the screen centre.
 */
export function leaderPlacement(
  x: number,
  y: number,
  width: number,
  height: number,
  previous?: LeaderPlacement,
): LeaderPlacement {
  const margin = 20
  const run = Math.min(124, width * 0.29)
  const rise = Math.min(74, height * 0.21)
  const previousRight = !previous || previous.button[0] > previous.anchor[0]
  const previousUp = !previous || previous.button[1] < previous.anchor[1]
  const right = previousRight
    ? width - x >= run + margin - 6
    : x < run + margin - 6
  const up = previousUp
    ? y >= rise + margin - 6
    : height - y < rise + margin - 6
  const bx = Math.min(
    width - margin,
    Math.max(margin, x + (right ? run : -run)),
  )
  const by = Math.min(
    height - margin,
    Math.max(margin, y + (up ? -rise : rise)),
  )
  const elbow = bx + (right ? -1 : 1) * Math.min(run * 0.42, 40)
  return { anchor: [x, y], elbow: [elbow, by], button: [bx, by] }
}

/** Give the actual hit, annotation and its leader an unobstructed corridor. */
export function clearsLeader(
  x: number,
  y: number,
  leader: LeaderPlacement,
  margin = 22,
) {
  const { anchor, elbow, button } = leader
  if (Math.hypot(x - anchor[0], y - anchor[1]) < Math.max(36, margin))
    return false
  for (const [a, b] of [
    [anchor, elbow],
    [elbow, button],
  ]) {
    const u = b[0] - a[0],
      v = b[1] - a[1]
    const t = Math.max(
      0,
      Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1)),
    )
    if (Math.hypot(x - a[0] - u * t, y - a[1] - v * t) < margin) return false
  }
  return true
}
