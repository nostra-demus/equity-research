import type { AgentNode, SwarmGraph } from './types'

// Where everything sits on the globe: pure geometry, no WebGL, so it can be tested.
//
// The globe has radius 1 and +y is north. Modules go round it from west to east in the order they feed each
// other, alternating between a northern and a southern row, so turning the globe one way reads the run from
// first to last. A module is a piece of land with its summary in the middle and its checks round the coast,
// first check at the top and then clockwise. Every dot of land belongs to the check nearest to it, so land
// lights up check by check. The Memo hangs below the south pole, where every module's line ends.

export type V3 = readonly [number, number, number]

export interface GlobeNode extends AgentNode {
  index: number
  pos: V3
  side: 'left' | 'right' | 'hub' // which side its name goes on
}
export interface GlobeModule {
  module: string
  order: number // 0 = first to run
  dir: V3 // unit vector to the middle of its land
  spread: number // angular radius of its land
  label: V3
  nodes: GlobeNode[]
}
export interface GlobeEdge {
  id: string
  kind: 'feeds' | 'dep' | 'core'
  from: V3
  to: V3
  lift: number // how far the line rises above a straight path along the surface
  fromKey: string
  toKey: string
  fromModule: string
  toModule: string
}
export interface GlobeLayout {
  nodes: GlobeNode[]
  modules: GlobeModule[]
  edges: GlobeEdge[]
  core: V3
}

const ROW_NORTH = 0.5
const ROW_SOUTH = -0.36
const CORE: V3 = [0, -1.26, 0]
const ON_LAND = 1.012 // checks stand just off the surface
const HUB_LIFT = 1.03

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const angleBetween = (a: V3, b: V3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (Math.hypot(...a) * Math.hypot(...b)))))
const at = (lon: number, lat: number): V3 => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]

/** Step `east` and `north` (radians along the surface) from the middle of a module's land. */
function step(dir: V3, east: number, north: number, radius: number): V3 {
  const reach = Math.hypot(east, north)
  const flat = Math.hypot(dir[0], dir[2])
  const e: V3 = [dir[2] / flat, 0, -dir[0] / flat]
  const n: V3 = [-dir[1] * dir[0] / flat, flat, -dir[1] * dir[2] / flat]
  const s = reach ? Math.sin(reach) / reach : 0
  const c = Math.cos(reach)
  return [0, 1, 2].map((i) => radius * (dir[i] * c + (e[i] * east + n[i] * north) * s)) as unknown as V3
}

/** Modules in the order they feed each other. Ties, and anything in a loop, keep the graph's own order. */
export function feedOrder(modules: { name: string; dependsOn?: string[] }[]): string[] {
  const known = new Set(modules.map((m) => m.name))
  const out: string[] = []
  const placed = new Set<string>()
  while (out.length < modules.length) {
    const ready = modules.filter((m) => !placed.has(m.name) && (m.dependsOn ?? []).every((d) => placed.has(d) || !known.has(d)))
    for (const m of ready.length ? ready : modules.filter((m) => !placed.has(m.name)).slice(0, 1)) { out.push(m.name); placed.add(m.name) }
  }
  return out
}

/** Unit vectors for `n` modules, west to east in two rows. */
export function moduleSpots(n: number): V3[] {
  const north = Math.ceil(n / 2)
  const south = n - north
  return Array.from({ length: n }, (_, i) => {
    const row = i >> 1
    return i % 2 === 0
      ? at((row / north) * 2 * Math.PI, ROW_NORTH)
      : at(((row + 0.5) / south) * 2 * Math.PI, ROW_SOUTH)
  })
}

export function computeGlobeLayout(graph: SwarmGraph): GlobeLayout {
  const byName = new Map(graph.modules.map((m) => [m.name, m]))
  const order = feedOrder(graph.modules)
  const spots = moduleSpots(order.length)
  let closest = Math.PI
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => { closest = Math.min(closest, angleBetween(a, b)) }))

  const nodes: GlobeNode[] = []
  const modules = order.map<GlobeModule>((name, i) => {
    const agents = Object.entries(byName.get(name)!.layers).sort(([a], [b]) => Number(a) - Number(b)).flatMap(([, list]) => list)
    const spread = Math.min(0.27 + 0.013 * agents.length, 0.45 * closest)
    const dir = spots[i]
    const coast = agents.filter((a) => !a.isSynthesis)
    const right = Math.ceil(coast.length / 2)
    const own: GlobeNode[] = []
    const add = (a: AgentNode, pos: V3, side: GlobeNode['side']) => {
      const node = { ...a, index: nodes.length, pos, side }
      nodes.push(node); own.push(node)
    }
    coast.forEach((a, j) => {
      // Even steps in height, so names beside the checks never run into each other.
      const onRight = j < right
      const [k, of] = onRight ? [j, right] : [coast.length - 1 - j, coast.length - right]
      const height = of === 1 ? 0 : 1 - (2 * k) / (of - 1)
      const width = Math.sqrt(1 - (0.86 * height) ** 2)
      add(a, step(dir, (onRight ? 1 : -1) * 0.72 * spread * width, 0.72 * spread * height, ON_LAND), onRight ? 'right' : 'left')
    })
    agents.filter((a) => a.isSynthesis).forEach((a) => add(a, step(dir, 0, 0, HUB_LIFT), 'hub'))
    return { module: name, order: i, dir, spread, label: step(dir, 0, 1.12 * spread, 1.02), nodes: own }
  })

  const hub = new Map(modules.map((m) => {
    const node = m.nodes.find((n) => n.isSynthesis)
    return [m.module, { key: node?.key ?? m.module, pos: node?.pos ?? m.dir }]
  }))
  const edges: GlobeEdge[] = []
  for (const m of modules) {
    const to = hub.get(m.module)!
    for (const n of m.nodes) {
      if (n.isSynthesis) continue
      edges.push({ id: `feeds:${n.key}`, kind: 'feeds', from: n.pos, to: to.pos, lift: 0.02, fromKey: n.key, toKey: to.key, fromModule: m.module, toModule: m.module })
    }
    for (const dep of byName.get(m.module)!.dependsOn ?? []) {
      const src = hub.get(dep)
      if (!src) continue
      edges.push({ id: `dep:${dep}->${m.module}`, kind: 'dep', from: src.pos, to: to.pos, lift: 0.03 + 0.055 * angleBetween(src.pos, to.pos), fromKey: src.key, toKey: to.key, fromModule: dep, toModule: m.module })
    }
    edges.push({ id: `core:${m.module}`, kind: 'core', from: to.pos, to: CORE, lift: 0.02, fromKey: to.key, toKey: 'core', fromModule: m.module, toModule: 'core' })
  }
  return { nodes, modules, edges, core: CORE }
}

/** Changes only when something has to be drawn elsewhere. A live run replaces the graph object all the time. */
export const shapeOf = (graph: SwarmGraph) =>
  JSON.stringify(graph.modules.map((m) => [m.name, m.dependsOn, Object.entries(m.layers).map(([l, list]) => [l, list.map((a) => [a.key, a.isSynthesis])])]))

const GOLDEN = Math.PI * (3 - Math.sqrt(5))

/** Evenly spread dots as [x, y, z, owner]: the index of the check whose land it is, or -1 for sea. */
export function globeDots(layout: GlobeLayout, count: number): Float32Array {
  const out = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * i + 1) / count
    const r = Math.sqrt(1 - y * y)
    const p: V3 = [r * Math.cos(GOLDEN * i), y, r * Math.sin(GOLDEN * i)]
    let owner = -1
    for (const m of layout.modules) {
      const away = Math.acos(Math.max(-1, Math.min(1, dot(p, m.dir)))) // both have length 1
      // A coast that is not a perfect circle, and differs from module to module.
      const turn = Math.atan2(p[1] - m.dir[1], p[0] * m.dir[2] - p[2] * m.dir[0])
      if (away > m.spread * (1 + 0.07 * Math.sin(3 * turn + m.order * 1.7) + 0.05 * Math.sin(7 * turn + m.order * 2.9))) continue
      let best = -2
      for (const n of m.nodes) { const near = dot(p, n.pos); if (near > best) { best = near; owner = n.index } }
      break
    }
    out.set([p[0], p[1], p[2], owner], i * 4)
  }
  return out
}
