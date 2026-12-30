import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../../lib/store'
import { computeGlobeLayout, globeDots, shapeOf, type GlobeNode } from '../../../lib/globe-layout'
import { clamp, facing, frameFor, fromStage, MAX_PITCH, REST, seen, sharpness, shortWay, toStage, turn, zoomFor, ZOOM, type View } from '../../../lib/globeView'
import { computeLayout } from '../../../lib/layout'
import { expectedFor, orbClass, orbProgress } from '../../../lib/eta'
import { AgentTooltip } from '../../AgentTooltip'
import { CoreOrb } from '../CoreOrb'
import { ModuleReportPopup } from '../ModuleReportPopup'
import { useNodeInteractions } from '../useNodeInteractions'
import { useRunState } from '../useRunState'
import { createGlobeRenderer, MARK, type CheckLook, type LineLook } from './globeRenderer'
import { useGlobeColors } from './useGlobeColors'
import './globe.css'

// The map of checks as a globe. The drawing is in globeRenderer.ts, the arithmetic in lib/globeView.ts and
// lib/globe-layout.ts. This file owns what a person does with it, and the parts that are real page elements:
// module names, the names of the checks in an open module, and the Memo.
//
// It ships with the app, not as a download on first use: a download that stalled left people looking at a
// waiting message for good, and one that failed took the whole page with it.
//
// Light means what the run did. A check that finished lights its own land; the lights come on in the order
// the modules feed each other, once, when the globe opens. Light runs along a line only while a run is live
// or while the line is pointed at. Nothing else moves except the slow turn of the globe.

export const WRAP_SECONDS = 0.8
const DOTS = 18_000
const OPEN_AT = 0.3 // seconds before the first module lights up
const OPEN_STEP = 0.11 // seconds from one module to the next
const PLAY_MS = 2600 // how long the play-through rests on a module
const WATCH_MS = 7000 // how long a live run keeps one working module in front when several are at work
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const words = (name: string) => name.replace(/-/g, ' ')
const NO_CHECKS: GlobeNode[] = []

export function GlobeStage({ fromFlat }: { fromFlat: boolean }) {
  const graph = useStore((s) => s.graph)
  const ticker = useStore((s) => s.selectedTicker)
  const nodeStatus = useStore((s) => s.nodeStatus)
  const nodeRuntime = useStore((s) => s.nodeRuntime)
  const dataStatus = useStore((s) => s.dataStatus) // `nodeStatus` reads it, and is the same function when it changes
  const selectedKey = useStore((s) => s.selectedNodeKey)
  const decision = useStore((s) => s.decision)
  const coreBloom = useStore((s) => s.coreBloom)
  const dock = useStore((s) => s.stageDockH)
  const intakeFocus = useStore((s) => s.intakeFocusKeys)
  const intakePlan = useStore((s) => s.intakePlanKeys)
  const toFlat = useStore((s) => s.researchView === 'constellation')
  const globeFailed = useStore((s) => s.globeFailed)
  const colors = useGlobeColors()
  const { onNodeClick, onClusterClick, openThesis, modulePop, setModulePop } = useNodeInteractions()
  const still = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, [])

  const layout = useMemo(() => (graph && ticker ? computeGlobeLayout(graph) : null), [graph, ticker])
  const shape = useMemo(() => (graph && ticker ? ticker + shapeOf(graph) : null), [graph, ticker])
  const nodes = layout?.nodes ?? NO_CHECKS
  const { activeModules, pausedKeys, exp, now, heading } = useRunState(nodes)
  const headings = new Map(layout?.modules.map((m) => [m.module, heading(m.module)]))
  const finished = [...headings].filter(([, h]) => h.complete).map(([m]) => m).join('|')

  const [hover, setHover] = useState<{ node: GlobeNode; x: number; y: number } | null>(null)
  const [hoverModule, setHoverModule] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null) // the module we flew into
  const [playing, setPlaying] = useState<number | null>(null) // play-through: module number, or one past the last for the Memo
  const [moved, setMoved] = useState(false) // away from the whole-globe view
  const [life, setLife] = useState(0) // a new drawing surface after the graphics card dropped the old one
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)

  const root = useRef<HTMLDivElement>(null)
  const labels = useRef(new Map<string, HTMLElement>())
  const names = useRef(new Map<string, HTMLElement>())
  const core = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => { const { clientWidth: w, clientHeight: h } = el; live.current.hidden = !w || !h; live.current.tabs = document.querySelector<HTMLElement>('.viewbar')?.offsetWidth ?? 0; if (w && h) setSize((p) => (p?.w === w && p.h === h ? p : { w, h })) }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  // The flat map on this same stage: the globe wraps out of it and unwraps back onto it.
  const flat = useMemo(() => {
    if (!graph || !size) return null
    const l = computeLayout(graph, Math.max(640, size.w), Math.max(480, size.h), dock)
    return { node: new Map(l.nodes.map((n) => [n.key, n])), label: new Map(l.clusters.map((c) => [c.module, c])), core: l.core }
  }, [graph, size, dock])

  // ---- what every check and line should look like; the loop eases towards it ----
  const looks = useMemo(() => {
    const done = new Set(finished.split('|'))
    const here = open ?? hoverModule
    const checks = nodes.map<CheckLook>((n) => {
      const status = nodeStatus(n.key)
      const paused = pausedKeys.has(n.key)
      const rt = nodeRuntime[n.key]
      return {
        mark: paused ? MARK.paused
          : ({ dormant: MARK.idle, ready: MARK.ready, notready: MARK.waiting, locked: MARK.waiting, queued: MARK.queued, running: MARK.running, done: MARK.done, failed: MARK.failed } as const)[status] ?? MARK.idle,
        lit: paused ? 0.2 : status === 'done' ? 1 : status === 'running' ? 0.9 : status === 'queued' ? 0.3 : 0,
        bad: status === 'failed' && !paused ? 1 : 0,
        progress: status === 'running' && rt?.startedAt ? Math.min(1, orbProgress(rt.startedAt, expectedFor(orbClass(n), exp), now).fraction) : 0,
        strong: hover?.node.key === n.key || selectedKey === n.key || intakeFocus.has(n.key) ? 1 : here === n.module ? 0.35 : 0,
        dim: intakeFocus.size ? (intakeFocus.has(n.key) ? 0 : 1) : open && open !== n.module ? 0.6 : 0,
        scoped: intakePlan.has(n.key) ? 1 : 0,
      }
    })
    const memo = playing === (layout?.modules.length ?? -1)
    checks.push({ mark: MARK.core, lit: layout ? layout.modules.filter((m) => done.has(m.module)).length / layout.modules.length : 0, bad: 0, progress: 0, strong: 0, dim: 0, scoped: 0 })
    const pointing = !!(hover || here || memo)
    const lines = (layout?.edges ?? []).map<LineLook>((e) => {
      const on = hover ? e.fromKey === hover.node.key || e.toKey === hover.node.key
        : memo ? e.kind === 'core' && done.has(e.fromModule)
          : here ? e.fromModule === here || e.toModule === here : false
      const from = done.has(e.fromModule)
      const live = e.kind === 'dep' ? from && activeModules.has(e.toModule)
        : e.kind === 'core' ? from && activeModules.size > 0
          : nodeStatus(e.toKey) === 'running' && nodeStatus(e.fromKey) === 'done'
      const settled = e.kind === 'dep' ? from && done.has(e.toModule) : e.kind === 'core' ? from : nodeStatus(e.fromKey) === 'done'
      const rest = live ? 1 : settled ? (e.kind === 'feeds' ? 0.4 : 0.62) : e.kind === 'feeds' ? 0.16 : 0.2
      return { alpha: on ? 1 : pointing ? rest * 0.3 : rest, flow: (on || live) && !still ? 1 : 0, bright: on || live ? (e.kind === 'feeds' ? 0.4 : 0.8) : 0, grown: 1 }
    })
    return { checks, lines }
  }, [nodes, layout, nodeStatus, nodeRuntime, dataStatus, pausedKeys, activeModules, finished, exp, now, hover, hoverModule, open, playing, selectedKey, intakeFocus, intakePlan, still])

  // ---- the moving parts, outside React ----
  const live = useRef({
    view: { ...REST, yaw: REST.yaw + (fromFlat || still ? 0 : -1.1) } as View,
    goal: { ...REST } as View,
    spin: 0, // turn left over from a drag, radians a second
    quietUntil: 0,
    drag: null as null | { id: number; x: number; y: number; at: number; moved: boolean },
    other: null as null | { id: number; x: number; y: number },
    awake: true,
    tabs: 0, // width of the view tabs in the top right corner
    hidden: false, // behind an open report on a narrow screen
  })
  // The modules with a check at work; before the first one starts, the modules waiting to.
  const atWork = new Set(nodes.filter((n) => nodeStatus(n.key) === 'running' && !pausedKeys.has(n.key)).map((n) => n.module))
  const busy = atWork.size ? atWork : activeModules
  const held = !!(hover || hoverModule) // the globe does not turn away from under the pointer
  const latest = useRef({ looks, size, flat, dock, open, held, toFlat, busy, colors })
  latest.current = { looks, size, flat, dock, open, held, toFlat, busy, colors }
  const wrapped = useRef(!fromFlat)
  const drops = useRef(0) // times in a row the graphics card dropped the picture
  live.current.awake = true // anything React rendered may have changed the picture

  /** Move the camera. `jump` skips the glide, for the keyboard. */
  const go = (to: Partial<View>, jump = false) => {
    const { view, goal } = live.current
    if (to.yaw !== undefined) goal.yaw = shortWay(view.yaw, to.yaw)
    if (to.pitch !== undefined) goal.pitch = clamp(to.pitch, -MAX_PITCH, MAX_PITCH)
    if (to.zoom !== undefined) goal.zoom = clamp(to.zoom, ...ZOOM)
    live.current.spin = 0
    if (jump || still) Object.assign(view, goal)
    live.current.awake = true
  }
  const flyInto = (module: string | null, jump = false) => {
    const m = layout?.modules.find((x) => x.module === module)
    setOpen(m?.module ?? null); setHover(null); setMoved(!!m)
    if (m && size) go({ ...facing(m.dir), zoom: zoomFor(m.spread, size.w, size.h, dock) }, jump)
    else go({ pitch: REST.pitch, zoom: 1 }, jump)
  }
  /** A press from the keyboard has no click count; it moves at once (DESIGN.md §3). */
  const byKey = (e: React.MouseEvent) => e.detail === 0
  const flyBy = (n: number, jump: boolean) => {
    if (!layout) return
    const at = layout.modules.findIndex((m) => m.module === open)
    const next = at < 0 ? (n > 0 ? 0 : layout.modules.length - 1) : (at + n + layout.modules.length) % layout.modules.length
    setPlaying(null)
    flyInto(layout.modules[next].module, jump)
  }

  // Play-through: every module in the order they feed each other, then the Memo they all end in.
  useEffect(() => {
    if (playing === null || !layout) return
    const last = playing >= layout.modules.length
    flyInto(last ? null : layout.modules[playing].module)
    const id = setTimeout(() => setPlaying(last ? null : playing + 1), PLAY_MS)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing])

  // Another company, or leaving for the flat map: nothing stays open.
  useEffect(() => { setPlaying(null); flyInto(null) }, [ticker, toFlat]) // eslint-disable-line react-hooks/exhaustive-deps
  // A report opening beside the globe makes the stage narrower: fit the open module into it again.
  useEffect(() => { if (open) flyInto(open) }, [size, dock]) // eslint-disable-line react-hooks/exhaustive-deps

  // A layout effect, so that no frame runs between a new graph arriving and the drawing being built for it.
  useLayoutEffect(() => {
    const host = root.current
    if (!host || !layout) return
    const started = performance.now()
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    const lost = (e: Event) => {
      e.preventDefault()
      if (performance.now() - started > 60_000) drops.current = 0 // a drop now and then is normal; one after another is not
      if (++drops.current > 3) globeFailed(); else setLife((n) => n + 1)
    }
    let draw: ReturnType<typeof createGlobeRenderer> = null
    try { draw = createGlobeRenderer(canvas) } catch (e) { console.error(e) }
    if (!draw) { globeFailed(); return }
    const renderer = draw
    canvas.addEventListener('webglcontextlost', lost)
    host.prepend(canvas)
    renderer.setScene({ nodes: layout.nodes, edges: layout.edges, core: layout.core, dots: globeDots(layout, DOTS) })

    const sharp = sharpness(Math.min(2, window.devicePixelRatio || 1))
    let morph = wrapped.current ? 1 : 0
    let before = started
    let sizedFor = ''
    let flatFor: unknown = null
    let colorsFor: unknown = null
    const order = new Map(layout.modules.map((m) => [m.module, m.order]))
    const opensAt = (module: string) => OPEN_AT + (order.get(module) ?? layout.modules.length) * OPEN_STEP
    const opened = OPEN_AT + (layout.modules.length + 2) * OPEN_STEP + 0.6
    const checks: CheckLook[] = latest.current.looks.checks.map((c) => ({ ...c, lit: 0 }))
    const lines: LineLook[] = latest.current.looks.lines.map((l) => ({ ...l, alpha: l.alpha * 0.4, flow: 0, bright: 0, grown: 0 }))
    const shown = new Map<HTMLElement, number>()
    let id = 0

    const frame = (t: number) => {
      id = requestAnimationFrame(frame)
      const s = live.current
      const { looks: want, size: box, flat: map, dock: docked, open: inside, held, toFlat: leaving, busy, colors: paint } = latest.current
      if (!box || !map || s.hidden) { before = t; return }
      const ms = t - before
      before = t
      const dt = Math.min(0.05, ms / 1000)
      const age = still ? 1e3 : (t - started) / 1000
      let moving = age < opened

      const morphTo = leaving ? 0 : 1
      if (morph !== morphTo) { morph = still ? morphTo : clamp(morph + Math.sign(morphTo - morph) * dt / WRAP_SECONDS, 0, 1); moving = true }
      if (morph === 1) wrapped.current = true

      // camera
      const idle = !still && !s.drag && !inside && !held && t > s.quietUntil && age > opened - 0.6
      // A live run turns the working module to the front, each in turn when there are several.
      const working = idle && busy.size ? layout.modules.filter((m) => busy.has(m.module)) : []
      if (working.length) s.goal.yaw = shortWay(s.view.yaw, facing(working[Math.floor(t / WATCH_MS) % working.length].dir).yaw)
      else if (idle && Math.abs(s.spin) < 0.05) s.goal.yaw += dt * 0.055
      if (s.spin && !s.drag) { s.goal.yaw += s.spin * dt; s.spin *= Math.exp(-dt * 3.4); if (Math.abs(s.spin) < 0.02) s.spin = 0 }
      const ease = still ? 1 : 1 - Math.exp(-dt * (working.length ? 1.6 : 5.2))
      for (const k of ['yaw', 'pitch', 'zoom'] as const) {
        const d = s.goal[k] - s.view[k]
        if (Math.abs(d) > 1e-4) { s.view[k] += d * ease; moving = true } else s.view[k] = s.goal[k]
      }

      // looks
      const soft = still ? 1 : 1 - Math.exp(-dt * 9)
      const to = <T extends object>(now: T, next: T, k: keyof T, target = next[k] as number) => {
        const d = target - (now[k] as number)
        if (Math.abs(d) > 0.004) { (now[k] as number) += d * soft; moving = true } else (now[k] as number) = target
      }
      want.checks.forEach((next, i) => {
        const now = checks[i]
        now.mark = next.mark; now.scoped = next.scoped
        const on = age >= (layout.nodes[i] ? opensAt(layout.nodes[i].module) : opened - 0.7)
        to(now, next, 'lit', on ? next.lit : 0)
        for (const k of ['bad', 'progress', 'strong', 'dim'] as const) to(now, next, k)
        if (next.mark === MARK.running || next.mark === MARK.queued) moving = moving || !still
      })
      want.lines.forEach((next, i) => {
        const now = lines[i]
        const e = layout.edges[i]
        for (const k of ['alpha', 'flow', 'bright'] as const) to(now, next, k)
        now.grown = clamp((age - (e.kind === 'core' ? opensAt(e.fromModule) + 0.25 : opensAt(e.toModule))) / 0.6, 0, 1)
        if (next.flow) moving = true
      })

      if (moving) sharp.frame(ms)
      const sized = `${box.w}x${box.h}@${sharp.value}`
      if (sized !== sizedFor) { sizedFor = sized; renderer.resize(box.w, box.h, sharp.value); moving = true }
      if (map !== flatFor) {
        flatFor = map
        const node = (key: string) => map.node.get(key) ?? map.core
        renderer.setFlat((i) => node(layout.nodes[i].key), (i) => {
          const e = layout.edges[i]
          const a = node(e.fromKey)
          const label = e.kind === 'dep' ? map.label.get(e.toModule) : undefined
          const b = label ? { x: label.labelX, y: label.labelY } : node(e.toKey)
          return [a.x, a.y, b.x, b.y]
        }, map.core)
      }
      if (colorsFor !== paint) { colorsFor = paint; renderer.setColors(paint); moving = true }
      if (!moving && !s.awake) return
      s.awake = false

      const f = frameFor(box.w, box.h, docked, s.view.zoom)
      const m = easeInOut(morph)
      renderer.draw({ view: s.view, frame: f, morph: m, time: still ? 0 : (t - started) / 1000, checks, lines })
      host.dataset.drawn = 'true'

      // page elements on the globe
      const steady = Math.abs(s.goal.yaw - s.view.yaw) + Math.abs(s.goal.pitch - s.view.pitch) + Math.abs(s.goal.zoom - s.view.zoom) < 0.004
      const whole = (n: number) => (steady ? Math.round(n) : n).toFixed(1) // text at rest sits on whole pixels, so it is sharp
      const place = (el: HTMLElement, x: number, y: number, show: number, shift: string) => {
        const was = shown.get(el) ?? show
        const next = was + (show - was) * (still ? 1 : 1 - Math.exp(-dt * 12))
        shown.set(el, next)
        if (Math.abs(next - show) > 0.01) s.awake = true
        el.style.transform = `translate(${whole(x)}px, ${whole(y)}px) ${shift}`
        el.style.opacity = next.toFixed(3)
        el.style.pointerEvents = show > 0.5 ? 'auto' : 'none'
      }
      const taken: [number, number, number][] = []
      // Widths are read before anything is moved, so the browser lays the page out once.
      const byDepth = layout.modules.map((mod) => { const el = labels.current.get(mod.module); return { mod, el, half: (el?.offsetWidth ?? 0) / 2, tall: el?.offsetHeight ?? 0, v: turn(mod.label, s.view) } })
        .sort((a, b) => Number(b.mod.module === inside) - Number(a.mod.module === inside) || b.v[2] - a.v[2])
      for (const { mod, el, half, tall, v } of byDepth) {
        if (!el) continue
        const p = toStage(v, f)
        const from = map.label.get(mod.module)
        const x = from ? from.labelX + (p.x - from.labelX) * m : p.x
        // The name of the open module stays on the stage, and under the view tabs where they would cover it.
        const top = inside === mod.module ? tall + (x + half > box.w - s.tabs - 24 ? 56 : 8) : -Infinity
        const y = Math.max(top, from ? from.labelY + (p.y - from.labelY) * m : p.y)
        // The nearest name wins its place; one that would sit on it waits until the globe has turned.
        const free = taken.every(([tx, ty, th]) => Math.abs(tx - x) > th + half + 6 || Math.abs(ty - y) > 46)
        const front = clamp((v[2] - 0.12) / 0.3, 0, 1) * (inside && inside !== mod.module ? 0 : 1)
        if (free && front > 0.2) taken.push([x, y, half])
        place(el, x, y, free ? (1 - m + front * m) * (1 - 0.9 * Math.sin(Math.PI * m)) : 0, 'translate(-50%, -100%)')
      }
      for (const n of layout.nodes) {
        const el = names.current.get(n.key)
        if (!el) continue
        const p = toStage(turn(n.pos, s.view), f)
        const gap = 13 * Math.sqrt(s.view.zoom)
        const near = clamp((s.view.zoom / Math.max(1.01, s.goal.zoom) - 0.75) / 0.2, 0, 1)
        const [x, y, shift] = n.side === 'hub' ? [p.x, p.y + gap + 6, 'translate(-50%, 0)'] as const
          : n.side === 'right' ? [p.x + gap, p.y, 'translate(0, -50%)'] as const : [p.x - gap, p.y, 'translate(-100%, -50%)'] as const
        place(el, x, y, near, shift)
      }
      if (core.current) {
        const v = turn(layout.core, s.view)
        const p = toStage(v, f)
        place(core.current, map.core.x + (p.x - map.core.x) * m, map.core.y + (p.y - map.core.y) * m, 1 - m + seen(v) * m, '')
      }
    }
    id = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(id)
      canvas.removeEventListener('webglcontextlost', lost)
      renderer.dispose(); canvas.remove()
      delete host.dataset.drawn
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, life])

  // ---- pointing, turning, zooming ----
  const pick = (x: number, y: number): { node: GlobeNode | null; module: string | null } => {
    if (!layout || !size) return { node: null, module: null }
    const { view } = live.current
    const f = frameFor(size.w, size.h, dock, view.zoom)
    let node: GlobeNode | null = null
    let best = 15 * Math.sqrt(view.zoom)
    for (const n of layout.nodes) {
      const v = turn(n.pos, view)
      if (seen(v) < 0.5) continue
      const p = toStage(v, f)
      const away = Math.hypot(p.x - x, p.y - y)
      if (away < best) { best = away; node = n }
    }
    const dir = fromStage(x, y, view, f)
    const on = dir && layout.modules.find((m) => Math.acos(clamp(dir[0] * m.dir[0] + dir[1] * m.dir[1] + dir[2] * m.dir[2], -1, 1)) < m.spread)
    return { node, module: node?.module ?? (on ? on.module : null) }
  }
  const inStage = (e: { clientX: number; clientY: number }) => {
    const r = root.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, r }
  }
  const pointAt = (n: GlobeNode | null) => {
    if (!n || !size || !root.current) return setHover((h) => (h ? null : h))
    const { view } = live.current
    const p = toStage(turn(n.pos, view), frameFor(size.w, size.h, dock, view.zoom))
    const r = root.current.getBoundingClientRect()
    setHover((h) => (h?.node.key === n.key ? h : { node: n, x: r.left + p.x, y: r.top + p.y }))
  }
  const openCheck = (n: GlobeNode) => {
    setPlaying(null)
    onNodeClick(n, () => {
      if (!size || !root.current) return null
      const { view } = live.current
      const p = toStage(turn(n.pos, view), frameFor(size.w, size.h, dock, view.zoom))
      const r = root.current.getBoundingClientRect()
      return { cx: r.left + p.x, top: r.top + p.y - 14 }
    })
  }
  // Not a gesture on the globe: a page element that stands on it, or a popup, whose events reach us through React
  // although it is elsewhere on the page.
  const onPage = (e: { target: EventTarget }) => !root.current?.contains(e.target as Node) || !!(e.target as HTMLElement).closest('.cluster__label, .globename, .globebar, .core')

  const onPointerDown = (e: React.PointerEvent) => {
    if (onPage(e) || e.button !== 0) return
    const s = live.current
    if (s.drag) { s.other = { id: e.pointerId, x: e.clientX, y: e.clientY }; return }
    s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false }
    s.spin = 0
    s.goal.yaw = s.view.yaw
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const s = live.current
    s.quietUntil = performance.now() + 2500
    if (!s.drag) {
      if (onPage(e)) return
      const { x, y } = inStage(e)
      const at = pick(x, y)
      pointAt(at.node); setHoverModule(at.module)
      return
    }
    if (s.other) {
      // two fingers: the space between them is the zoom
      const [mine, rest] = e.pointerId === s.other.id ? [s.other, s.drag] : [s.drag, s.other]
      const was = Math.hypot(mine.x - rest.x, mine.y - rest.y)
      mine.x = e.clientX; mine.y = e.clientY; s.drag.moved = true
      const zoom = clamp(s.view.zoom * Math.hypot(mine.x - rest.x, mine.y - rest.y) / Math.max(1, was), ...ZOOM)
      s.view.zoom = zoom; s.goal.zoom = zoom; s.awake = true
      return
    }
    if (e.pointerId !== s.drag.id) return
    const [dx, dy] = [e.clientX - s.drag.x, e.clientY - s.drag.y]
    if (!s.drag.moved) {
      if (Math.hypot(dx, dy) < 4) return
      s.drag.moved = true
      root.current?.setPointerCapture(e.pointerId)
      setPlaying(null); setHover(null); setHoverModule(null); setMoved(true)
      root.current?.setAttribute('data-dragging', 'true')
    }
    const reach = frameFor(size!.w, size!.h, dock, s.view.zoom).s
    const seconds = Math.max(0.001, (e.timeStamp - s.drag.at) / 1000)
    s.view.yaw += dx / reach; s.goal.yaw = s.view.yaw
    s.view.pitch = clamp(s.view.pitch + dy / reach, -MAX_PITCH, MAX_PITCH); s.goal.pitch = s.view.pitch
    s.spin = still ? 0 : clamp(s.spin * 0.6 + (dx / reach / seconds) * 0.4, -7, 7)
    Object.assign(s.drag, { x: e.clientX, y: e.clientY, at: e.timeStamp })
    s.awake = true
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = live.current
    if (s.other && (e.pointerId === s.other.id || e.pointerId === s.drag?.id)) {
      s.drag = e.pointerId === s.other.id ? s.drag : { ...s.other, at: e.timeStamp, moved: true }
      s.other = null
      return
    }
    if (!s.drag || e.pointerId !== s.drag.id) return
    const { moved: dragged, at } = s.drag
    s.drag = null
    root.current?.removeAttribute('data-dragging')
    s.quietUntil = performance.now() + 6000
    if (dragged) { if (e.timeStamp - at > 80) s.spin = 0; return }
    if (e.type === 'pointercancel') return
    const { x, y } = inStage(e)
    const hit = pick(x, y)
    if (hit.node) return openCheck(hit.node)
    setPlaying(null)
    if (hit.module !== open) flyInto(hit.module)
  }
  // React listens to the wheel passively, so the page's own scroll has to be stopped by hand.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const { goal } = live.current
      goal.zoom = clamp(goal.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016) * (e.deltaMode ? 24 : 1)), ...ZOOM)
      if (still) live.current.view.zoom = goal.zoom
      live.current.quietUntil = performance.now() + 6000
      live.current.awake = true
      setPlaying(null)
      setMoved(true)
      if (goal.zoom < 1.05) setOpen(null)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [still])
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!root.current?.contains(e.target as Node)) return
    if (e.key === 'Escape' && (open || playing !== null || moved)) { e.stopPropagation(); setPlaying(null); flyInto(null, true); return }
    const { view } = live.current
    const by = ({ ArrowLeft: { yaw: view.yaw + 0.2 }, ArrowRight: { yaw: view.yaw - 0.2 }, ArrowUp: { pitch: view.pitch + 0.15 }, ArrowDown: { pitch: view.pitch - 0.15 }, '+': { zoom: view.zoom * 1.2 }, '=': { zoom: view.zoom * 1.2 }, '-': { zoom: view.zoom / 1.2 } } as Record<string, Partial<View>>)[e.key]
    if (!by) return
    e.preventDefault()
    live.current.quietUntil = performance.now() + 6000
    setPlaying(null); setMoved(true)
    go(by, true)
  }

  if (!layout) return <div className="globe" ref={root} />
  const inside = layout.modules.find((m) => m.module === open)
  const keep = (map: typeof labels, key: string) => (el: HTMLElement | null) => { if (el) map.current.set(key, el); else map.current.delete(key) }

  return (
    <div
      className="globe" ref={root} role="group" aria-label="Globe of checks" tabIndex={0}
      data-over={hover ? 'check' : hoverModule && hoverModule !== open ? 'land' : undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onPointerLeave={() => { setHover(null); setHoverModule(null) }}
      onKeyDown={onKeyDown}
    >
      <div className="globe__core" ref={core}>
        <CoreOrb x={0} y={0} r={flat?.core.r ?? 36} decision={decision} bloom={coreBloom} armed onClick={openThesis} />
      </div>

      {layout.modules.map((m) => {
        const h = headings.get(m.module)!
        return (
          <div
            key={m.module} ref={keep(labels, m.module)}
            className={`cluster__label globelabel${h.live ? ' cluster__label--live' : ''}${h.paused ? ' cluster__label--paused' : ''}${open === m.module ? ' is-open' : ''}`}
            onMouseEnter={() => setHoverModule(m.module)} onMouseLeave={() => setHoverModule(null)}
          >
            <button
              type="button" className="cluster__name" aria-expanded={open === m.module} tabIndex={open && open !== m.module ? -1 : undefined}
              onClick={(e) => { setPlaying(null); flyInto(open === m.module ? null : m.module, byKey(e)) }}
              onFocus={(e) => { if (!open && e.currentTarget.matches(':focus-visible')) go(facing(m.dir), true) }}
            >
              {words(m.module)}
            </button>
            {h.verdict ? <div className="globelabel__verdict" title={h.verdict}>{h.verdict}</div> : h.status}
            {(!h.complete || (open === m.module && h.actionable)) && (h.actionable
              ? <button type="button" className="globelabel__run" tabIndex={open && open !== m.module ? -1 : undefined} aria-label={h.label} onClick={() => onClusterClick(m.module)}>{h.line}</button>
              : h.line)}
          </div>
        )
      })}

      {inside?.nodes.map((n) => {
        const verdict = n.isSynthesis ? null : nodeRuntime[n.key]?.verdict
        return (
          <button
            key={n.key} ref={keep(names, n.key)} type="button" className={`globename globename--${n.side}`} style={{ opacity: 0 }}
            onMouseEnter={() => pointAt(n)} onMouseLeave={() => setHover(null)} onClick={() => openCheck(n)}
          >
            <span className="globename__check">{n.isSynthesis ? 'summary' : words(n.name)}</span>
            {verdict && <span className="globename__verdict">{verdict}</span>}
          </button>
        )
      })}

      <div className="globebar" role="toolbar" aria-label="Move around the globe">
        {(moved || open) && <button type="button" aria-label="Whole globe" title="Whole globe" onClick={(e) => { setPlaying(null); flyInto(null, byKey(e)) }}><Icon d="M5 9V5h4M19 9V5h-4M5 15v4h4M19 15v4h-4" /></button>}
        <button type="button" aria-label="Previous module" title="Previous module" onClick={(e) => flyBy(-1, byKey(e))}><Icon d="M14.5 6 8.5 12l6 6" /></button>
        <button
          type="button" aria-pressed={playing !== null}
          aria-label={playing === null ? 'Play through the modules' : 'Stop'} title={playing === null ? 'Play through the modules in the order they feed each other' : 'Stop'}
          onClick={() => (playing === null ? setPlaying(0) : setPlaying(null))}
        >
          {playing === null ? <Icon d="M8.5 5.5v13l10-6.5z" solid /> : <Icon d="M7.5 6h3v12h-3zM13.5 6h3v12h-3z" solid />}
        </button>
        <button type="button" aria-label="Next module" title="Next module" onClick={(e) => flyBy(1, byKey(e))}><Icon d="m9.5 6 6 6-6 6" /></button>
      </div>

      {hover && (
        <AgentTooltip
          node={hover.node} status={nodeStatus(hover.node.key)} paused={pausedKeys.has(hover.node.key)}
          verdict={nodeRuntime[hover.node.key]?.verdict} startedAt={nodeRuntime[hover.node.key]?.startedAt} endedAt={nodeRuntime[hover.node.key]?.endedAt}
          expectedMs={expectedFor(orbClass(hover.node), exp)} now={now} screenX={hover.x} screenY={hover.y}
        />
      )}
      {modulePop && <ModuleReportPopup module={modulePop.module} cx={modulePop.cx} top={modulePop.top} onClose={() => setModulePop(null)} />}
    </div>
  )
}

function Icon({ d, solid }: { d: string; solid?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}
