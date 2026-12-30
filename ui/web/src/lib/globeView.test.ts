// The globe's geometry and camera (lib/globe-layout.ts, lib/globeView.ts). Names, clicks and the drawing all
// go through this arithmetic, so a click lands on what is drawn only while it holds.
// Run: npx tsx src/lib/globeView.test.ts
import assert from 'node:assert/strict'
import type { AgentNode, SwarmGraph } from './types'
import { angleBetween, computeGlobeLayout, feedOrder, globeDots, moduleSpots, shapeOf } from './globe-layout'
import { facing, frameFor, fromStage, REST, seen, sharpness, shortWay, toStage, turn, zoomFor, type View } from './globeView'
import { parseCssColor } from '../components/swarm/globe/useGlobeColors'

const agent = (module: string, i: number, isSynthesis = false) => ({ key: `${module}/${i}`, module, name: `c${i}`, layer: 0, isSynthesis }) as AgentNode
const graphOf = (mods: [string, number, string[]][]): SwarmGraph => ({
  modules: mods.map(([name, n, dependsOn], order) => ({ name, order, dependsOn, agentCount: n + 1, layers: { 0: Array.from({ length: n }, (_, i) => agent(name, i)), 1: [agent(name, 99, true)] } })),
  masterSynthesizer: { name: '', description: '' }, totals: { modules: mods.length, agents: 0, specialists: 0, synthesis: 0 },
})
const near = (a: number, b: number, by: number, why: string) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} and ${b}`)

// Modules go round in the order they feed each other; a loop or an unknown name never hangs or loses one.
assert.deepEqual(feedOrder([{ name: 'c', dependsOn: ['b'] }, { name: 'b', dependsOn: ['a'] }, { name: 'a', dependsOn: [] }]), ['a', 'b', 'c'])
assert.deepEqual(feedOrder([{ name: 'x', dependsOn: ['y', 'gone'] }, { name: 'y', dependsOn: ['x'] }]).sort(), ['x', 'y'])

// No two modules share land, whatever the number of modules and checks; every check stands on its own land.
for (const count of [1, 2, 3, 5, 8, 11, 16]) {
  const layout = computeGlobeLayout(graphOf(Array.from({ length: count }, (_, i) => [`m${i}`, (i * 5) % 17, i ? [`m${i - 1}`] : []])))
  assert.equal(layout.modules.length, count)
  assert.equal(moduleSpots(count).length, count)
  layout.modules.forEach((a, i) => {
    near(Math.hypot(...a.dir), 1, 1e-9, 'a module sits on the globe')
    layout.modules.slice(i + 1).forEach((b) => assert.ok(angleBetween(a.dir, b.dir) > a.spread + b.spread, `${count} modules: ${a.module} and ${b.module} touch`))
    a.nodes.forEach((n) => assert.ok(angleBetween(n.pos, a.dir) < a.spread, `${n.key} is off its land`))
    a.nodes.forEach((n, j) => a.nodes.slice(j + 1).forEach((o) => assert.ok(angleBetween(n.pos, o.pos) > 0.02, `${n.key} and ${o.key} sit on each other`)))
  })
  layout.nodes.forEach((n, i) => assert.equal(n.index, i))
  assert.equal(layout.edges.filter((e) => e.kind === 'core').length, count, 'every module feeds the Memo')
  assert.ok(layout.edges.flatMap((e) => [...e.from, ...e.to, e.lift]).every(Number.isFinite))
}

// Land belongs to the module it is drawn in, and there is sea between the modules.
const graph = graphOf([['a', 12, []], ['b', 5, ['a']], ['c', 0, ['a', 'b']]])
const layout = computeGlobeLayout(graph)
const dots = globeDots(layout, 4000)
let sea = 0
for (let i = 0; i < dots.length; i += 4) {
  const owner = layout.nodes[dots[i + 3]]
  if (!owner) { sea++; continue }
  const land = layout.modules.find((m) => m.module === owner.module)!
  assert.ok(angleBetween([dots[i], dots[i + 1], dots[i + 2]], land.dir) < land.spread * 1.13)
}
assert.ok(sea > 2000 && sea < 3900, `${sea} of 4000 dots are sea`)
assert.equal(new Set([...dots].filter((_, i) => i % 4 === 3 && dots[i] >= 0)).size, layout.nodes.length, 'every check has land to light')

// A live run replaces the graph over and over; the drawing is rebuilt only when something has to move.
const same = graphOf([['a', 12, []], ['b', 5, ['a']], ['c', 0, ['a', 'b']]])
same.modules[0].depsComplete = true
assert.equal(shapeOf(same), shapeOf(graph))
assert.notEqual(shapeOf(graphOf([['a', 13, []], ['b', 5, ['a']], ['c', 0, ['a', 'b']]])), shapeOf(graph))
assert.notEqual(shapeOf(graphOf([['a', 12, []], ['b', 5, []], ['c', 0, ['a', 'b']]])), shapeOf(graph))

// A click finds the place that was drawn there, from any angle and at any zoom.
const frame = frameFor(1200, 800, 40)
for (const view of [REST, { yaw: 2.2, pitch: -0.7, zoom: 1.8 }, { yaw: -9, pitch: 1.05, zoom: 0.8 }] as View[]) {
  const f = frameFor(1200, 800, 40, view.zoom)
  for (const m of layout.modules) {
    const v = turn(m.dir, view)
    if (seen(v) < 0.9) continue
    const p = toStage(v, f)
    assert.ok(angleBetween(fromStage(p.x, p.y, view, f)!, m.dir) < 1e-6, 'there and back')
  }
}
assert.equal(fromStage(5, 5, REST, frame), null, 'off the globe is nowhere')

// Flying to a module puts it in the middle, and its land leaves room for names on both sides.
for (const m of layout.modules) {
  const view = { ...facing(m.dir), zoom: 1 }
  const p = toStage(turn(m.dir, view), frame)
  near(p.x, frame.cx, 1e-6, 'centred across'); near(p.y, frame.cy, 1e-6, 'centred down')
  assert.equal(seen(turn(m.dir, view)), 1)
  for (const [w, h] of [[1470, 805], [1000, 600], [2560, 1300]]) {
    const zoom = zoomFor(m.spread, w, h, 50)
    assert.ok(Math.sin(m.spread) * frameFor(w, h, 50, zoom).s * 4 / 3 <= Math.max(w / 2 - 170, 110), `${w} wide leaves room for names`)
  }
}
assert.ok(seen(turn([0, 0, -1], { yaw: 0, pitch: 0, zoom: 1 })) < 0.01, 'the far side is hidden')
for (const [from, to] of [[0, 6], [6.1, 0.1], [-20, 3], [3, -20]]) {
  const way = shortWay(from, to)
  assert.ok(Math.abs(way - from) <= Math.PI + 1e-9); near(Math.cos(way), Math.cos(to), 1e-9, 'same angle'); near(Math.sin(way), Math.sin(to), 1e-9, 'same angle')
}
// The whole globe and the Memo fit above whatever is docked at the foot of the stage.
for (const [w, h, dock] of [[1470, 805, 50], [1920, 1000, 90], [900, 560, 50]]) {
  const f = frameFor(w, h, dock)
  const memo = toStage(turn(layout.core, REST), f)
  assert.ok(f.cy - f.s * 1.04 > 40 && memo.y + 36 < h - dock, `${w}x${h}: ${memo.y}`)
  assert.ok(f.s * 2 < w)
}

// Sharpness: a fast machine keeps every pixel, a slow one gives some up, and a machine that is slow for
// another reason gets them back.
const drive = (cost: (ratio: number) => number) => { const s = sharpness(2); for (let i = 0; i < 600; i++) s.frame(cost(s.value)); return s.value }
assert.equal(drive(() => 16.7), 2)
assert.ok(drive((ratio) => 12 + 12 * ratio * ratio) < 1.5, 'slow because of pixels')
assert.equal(drive(() => 33.3), 2, 'slow whatever we draw')

// The browser hands back registered colors in more than one spelling.
assert.deepEqual(parseCssColor('rgb(255, 0, 51)'), [1, 0, 0.2])
assert.deepEqual(parseCssColor('color(srgb 0.5 0.25 1)'), [0.5, 0.25, 1])
assert.deepEqual(parseCssColor('#ff0033'), [1, 0, 0.2])
console.log('globe: layout, camera, sharpness and colors hold')
