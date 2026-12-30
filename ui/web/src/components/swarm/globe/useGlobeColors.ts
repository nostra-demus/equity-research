import { useEffect, useState } from 'react'
import { useStore } from '../../../lib/store'

// The app's color tokens as numbers for the globe's shaders, so it follows the theme and the swarm's accent
// with no color of its own. Re-read when the theme flips or the swarm changes.

export type Rgb = readonly [number, number, number] // 0 to 1
export interface GlobeColors { accent: Rgb; bright: Rgb; deep: Rgb; bad: Rgb; faint: Rgb; sea: Rgb; scoped: Rgb; dark: boolean }

/** A solid token as the browser hands it over: hex, rgb(), or the `color(srgb r g b)` that a registered token
 *  built with color-mix() turns into (tokens.css). Anything else falls back to mid grey. */
export function parseCssColor(raw: string): Rgb {
  const srgb = raw.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)/)
  if (srgb) return [Number(srgb[1]), Number(srgb[2]), Number(srgb[3])]
  const rgb = raw.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/)
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255]
  const hex = raw.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1]
  if (!hex) return [0.5, 0.5, 0.5]
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as unknown as Rgb
}

function readAll(): GlobeColors {
  // Read from the app root, not <html>: that is where each swarm's accent is set.
  const style = getComputedStyle(document.querySelector('.app[data-swarm]') ?? document.documentElement)
  const read = (name: string) => parseCssColor(style.getPropertyValue(name).trim())
  const bg = read('--bg')
  return {
    accent: read('--accent'), bright: read('--accent-bright'), deep: read('--accent-deep'), bad: read('--bad'),
    faint: read('--text-faint'), sea: read('--bg-2'), scoped: read('--rerun'), dark: bg[0] + bg[1] + bg[2] < 1.5,
  }
}

export function useGlobeColors(): GlobeColors {
  const activeSwarm = useStore((s) => s.activeSwarm)
  const [colors, setColors] = useState(readAll)
  useEffect(() => {
    setColors(readAll())
    const seen = new MutationObserver(() => setColors(readAll()))
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => seen.disconnect()
  }, [activeSwarm])
  return colors
}
