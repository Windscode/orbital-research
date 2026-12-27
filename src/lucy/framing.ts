import { clamp, type XY } from './imaging'
type Box = [number, number, number]
// Square display crops, selected by eye on the unrotated contact sheet.
// A crop centre is never used as a measurement or a body coordinate.
const centres: Record<number, Box> = {
  3571: [631, 490, 812],
  3580: [636, 452, 898],
  3589: [640, 435, 920],
  3598: [646, 431, 944],
  3601: [642, 480, 948],
  3604: [659, 473, 860],
  3607: [645, 594, 726],
  3610: [616, 764, 542],
  3613: [600, 760, 536],
  3616: [596, 806, 588],
  3619: [570, 733, 534],
  3622: [558, 544, 514],
  3625: [558, 402, 634],
  3628: [553, 409, 495],
  3631: [562, 505, 473],
  3634: [567, 563, 433],
  3640: [574, 578, 388],
  3649: [570, 576, 305],
  3661: [573, 598, 248],
  3676: [581, 778, 604],
  3679: [581, 778, 608],
  3682: [585, 768, 600],
  3685: [584, 764, 578],
  3694: [585, 738, 536],
}
const moons: Record<number, Box> = {
  3571: [695, 210, 95],
  3580: [710, 132, 111],
  3589: [733, 41, 130],
  3598: [759, 56, 155],
  3601: [767, 134, 160],
  3604: [775, 182, 166],
  3607: [769, 361, 176],
  3610: [761, 635, 174],
  3613: [746, 835, 176],
  3616: [727, 1023, 159],
  3676: [625, 1005, 110],
  3679: [624, 989, 108],
  3682: [623, 973, 102],
  3685: [622, 965, 96],
  3694: [620, 920, 90],
}
export const moonVisible = (id: number) => Object.hasOwn(moons, id)
export function framing(id: number, mode: 'wide' | 'focus' | 'selam'): Box {
  if (mode === 'wide') return [0, 0, 1024]
  const [x, y, w] =
    mode === 'selam' && moonVisible(id) ? moons[id] : centres[id]
  return [
    clamp(Math.round(x - w / 2), 0, 1024 - w),
    clamp(Math.round(y - w / 2), 0, 1024 - w),
    w,
  ]
}
export function visible([x, y]: XY, [a, b, w]: Box) {
  return x >= a && x < a + w && y >= b && y < b + w
}
export function pixelAt(
  box: Box,
  r: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
): XY {
  const [a, b, w] = box
  return [
    a + clamp(Math.floor((w * (x - r.left)) / r.width), 0, w - 1),
    b + clamp(Math.floor((w * (y - r.top)) / r.height), 0, w - 1),
  ]
}
