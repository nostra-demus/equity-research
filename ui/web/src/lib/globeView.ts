import type { V3 } from './globe-layout'

// The camera of the globe, as plain arithmetic: where a point on the globe lands on the stage, and back. The
// shaders in globeRenderer.ts repeat `turn` and `toStage`; labels, hit tests and the drawing must agree.

export interface View { yaw: number; pitch: number; zoom: number }
/** The globe on the stage, in CSS pixels: its centre and how long one radius is. */
export interface Frame { cx: number; cy: number; s: number }

export const EYE = 4 // the eye is this many radii from the centre
export const REST: View = { yaw: -0.5, pitch: 0.1, zoom: 1 } // the first module just left of the middle
export const MAX_PITCH = 1.1
export const ZOOM: readonly [number, number] = [0.8, 3.2]
const TOP = 58 // room above the globe for a label
const BELOW = 46 // room under the Memo

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const smooth = (lo: number, hi: number, v: number) => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t) }

/** The point as seen: x right, y up, z towards the eye. */
export function turn(p: V3, view: View): V3 {
  const [cy, sy, cp, sp] = [Math.cos(view.yaw), Math.sin(view.yaw), Math.cos(view.pitch), Math.sin(view.pitch)]
  const z = -p[0] * sy + p[2] * cy
  return [p[0] * cy + p[2] * sy, p[1] * cp - z * sp, p[1] * sp + z * cp]
}

/** Stage position of a turned point. `k` is how much nearer things look bigger. */
export function toStage(v: V3, f: Frame): { x: number; y: number; k: number } {
  const k = EYE / (EYE - v[2])
  return { x: f.cx + v[0] * f.s * k, y: f.cy - v[1] * f.s * k, k }
}

/** 1 when nothing hides the turned point, 0 when the globe does. */
export function seen(v: V3): number {
  const d = Math.hypot(v[0], v[1], v[2] - EYE)
  const fromCentre = (EYE * Math.hypot(v[0], v[1])) / d // how far the sight line passes from the centre
  return Math.max(smooth(1 / EYE - 0.06, 1 / EYE + 0.06, v[2]), smooth(0.985, 1, fromCentre))
}

/** The direction on the globe under a stage position, or null off the globe. */
export function fromStage(x: number, y: number, view: View, f: Frame): V3 | null {
  const qx = (x - f.cx) / f.s
  const qy = (f.cy - y) / f.s
  const a = qx * qx + qy * qy + EYE * EYE
  const disc = EYE ** 4 - a * (EYE * EYE - 1)
  if (disc < 0) return null
  const t = (EYE * EYE - Math.sqrt(disc)) / a
  const [vx, vy, vz] = [qx * t, qy * t, EYE - EYE * t]
  const [cy, sy, cp, sp] = [Math.cos(view.yaw), Math.sin(view.yaw), Math.cos(view.pitch), Math.sin(view.pitch)]
  const z = -vy * sp + vz * cp
  return [vx * cy - z * sy, vy * cp + vz * sp, vx * sy + z * cy]
}

/** Yaw and pitch that bring a direction to the front. */
export function facing(dir: V3): Pick<View, 'yaw' | 'pitch'> {
  return { yaw: -Math.atan2(dir[0], dir[2]), pitch: clamp(Math.asin(clamp(dir[1] / Math.hypot(...dir), -1, 1)), -MAX_PITCH, MAX_PITCH) }
}

/** The same angle as `to`, written so that going there from `from` takes the short way round. */
export function shortWay(from: number, to: number): number {
  const turnFull = 2 * Math.PI
  return from + ((((to - from) % turnFull) + 3 * Math.PI) % turnFull) - Math.PI
}

/** The whole globe with the Memo under it, above whatever is docked at the foot of the stage. Zoomed in, the
 *  Memo no longer needs its room, so the globe moves to the middle. */
export function frameFor(w: number, h: number, dock: number, zoom = 1): Frame {
  const s = Math.max(120, Math.min((h - dock - TOP - BELOW) / 2.36, w / 2.5))
  const rest = TOP + 1.04 * s
  const middle = (h - dock) / 2
  return { cx: w / 2, cy: rest + (middle - rest) * smooth(1, 1.7, zoom), s: s * zoom }
}

/** Zoom that fills the stage with one module's land and leaves room for the names on both sides. */
export function zoomFor(spread: number, w: number, h: number, dock: number): number {
  const land = Math.sin(spread) * frameFor(w, h, dock).s * (EYE / (EYE - 1)) // at the front, nearest the eye
  return clamp(Math.min(0.36 * (h - dock), w / 2 - 170) / land, 1.1, 2.6)
}

/**
 * Picks how sharply to draw so that motion stays smooth: a slow machine gets fewer pixels, not fewer frames.
 * Feed it the time between frames. When fewer pixels do not help, the slowness is not ours (a browser that
 * saves power draws 30 frames a second whatever we do), so sharpness goes back up and stays.
 */
export function sharpness(max: number, min = 0.75) {
  let value = max
  let before = Infinity
  let settled = false
  let sum = 0
  let n = 0
  return {
    get value() { return value },
    frame(ms: number): boolean {
      if (settled || ms > 250) return false // a pause, not a slow frame
      sum += ms
      if (++n < 24) return false
      const mean = sum / n
      sum = 0; n = 0
      if (mean > before * 0.9) { settled = true; const was = value; value = max; return was !== max }
      if (mean < 22 || value <= min) { settled = value <= min; return false }
      before = mean
      value = Math.max(min, value * 0.7)
      return true
    },
  }
}
