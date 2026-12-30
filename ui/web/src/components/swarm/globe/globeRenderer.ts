import type { GlobeEdge, GlobeNode } from '../../../lib/globe-layout'
import { EYE, type Frame, type View } from '../../../lib/globeView'
import type { GlobeColors, Rgb } from './useGlobeColors'

// Draws the globe with WebGL 2 directly: four draw calls (the sphere, its dots, the lines, the checks) and no
// 3D library. The library it replaced was an 819 KB download that had to arrive before anything showed.
//
// Everything that moves is worked out on the graphics card from a few numbers per frame. What a check is doing
// is one pixel in a small texture (`checks`), read by both the check's own mark and the dots of its land.

/** What a check's mark looks like. `core` is the glow behind the Memo. */
export const MARK = { idle: 0, ready: 1, waiting: 2, queued: 3, running: 4, done: 5, failed: 6, paused: 7, core: 8 } as const
export interface CheckLook { mark: number; lit: number; bad: number; progress: number; strong: number; dim: number; scoped: number }
export interface LineLook { alpha: number; flow: number; bright: number; grown: number }

export interface GlobeRenderer {
  setScene: (scene: { nodes: GlobeNode[]; edges: GlobeEdge[]; core: readonly [number, number, number]; dots: Float32Array }) => void
  /** Where the flat map draws the same things, in stage pixels: the globe wraps out of it and back. */
  setFlat: (node: (i: number) => { x: number; y: number }, line: (i: number) => [number, number, number, number], core: { x: number; y: number }) => void
  setColors: (c: GlobeColors) => void
  resize: (w: number, h: number, ratio: number) => void
  draw: (o: { view: View; frame: Frame; morph: number; time: number; checks: CheckLook[]; lines: LineLook[] }) => void
  dispose: () => void
}

const SEGMENTS = 40
const RADIUS = { check: 7, hub: 11, core: 34 }

// `turn`, `toStage` and `seen` say the same as lib/globeView.ts.
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uStage; uniform vec3 uFrame; uniform vec4 uTurn; uniform float uMorph, uTime, uRatio, uZoom, uGlow;
uniform vec3 uAccent, uBright, uDeep, uBad, uFaint, uSea, uScoped;
const float D = ${EYE.toFixed(1)};
`
const PLACE = `
vec3 turn(vec3 p) {
  float z = -p.x * uTurn.y + p.z * uTurn.x;
  return vec3(p.x * uTurn.x + p.z * uTurn.y, p.y * uTurn.z - z * uTurn.w, p.y * uTurn.w + z * uTurn.z);
}
vec3 toStage(vec3 v) { float k = D / (D - v.z); return vec3(uFrame.x + v.x * uFrame.z * k, uFrame.y - v.y * uFrame.z * k, k); }
float seen(vec3 v) {
  float pass = D * length(v.xy) / length(vec3(v.xy, v.z - D));
  return max(smoothstep(1. / D - .06, 1. / D + .06, v.z), smoothstep(.985, 1., pass));
}
vec4 clip(vec2 px) { return vec4(px.x / uStage.x * 2. - 1., 1. - px.y / uStage.y * 2., 0., 1.); }
`
// Light adds up on a dark page and covers on a light one: uGlow says how much of a color is light.
const INK = `
vec4 ink(vec3 color, float a) { return vec4(color * a, a * (1. - uGlow)); }
out vec4 outColor;
`

const SPHERE_VERT = `${COMMON}${PLACE}
out vec2 vAt;
void main() {
  vAt = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 1.5;
  gl_Position = clip(uFrame.xy + vec2(vAt.x, -vAt.y) * uFrame.z * uMorph);
}`
const SPHERE_FRAG = `${COMMON}${INK}
in vec2 vAt;
void main() {
  float d2 = D * D, a = dot(vAt, vAt) + d2, disc = d2 * d2 - a * (d2 - 1.);
  float rim = D / sqrt(d2 - 1.), away = length(vAt) - rim, px = 1.2 / uFrame.z;
  float inside = smoothstep(px, -px, away);
  vec3 body = uSea;
  float edge = 0.;
  if (disc > 0.) {
    float t = (d2 - sqrt(disc)) / a;
    vec3 n = vec3(vAt * t, D - D * t);
    float toEye = dot(n, normalize(vec3(-n.xy, D - n.z)));
    float sun = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.);
    edge = pow(1. - toEye, 3.2);
    body = mix(body, uDeep, uGlow > .5 ? .05 + .11 * sun : .03);
    body = mix(body, uAccent, edge * (uGlow > .5 ? .62 * (.35 + .65 * sun) : .34));
  }
  float air = exp(-max(away, 0.) * 13.) * (.55 + .45 * clamp(dot(normalize(vAt + 1e-5), normalize(vec2(-.6, .75))), -1., 1.));
  vec4 sky = ink(uAccent, air * (uGlow > .5 ? .5 : .22) * (1. - smoothstep(.2, .46, away)));
  outColor = mix(sky, vec4(body, 1.), inside) * uMorph;
}`

const DOT_VERT = `${COMMON}${PLACE}
layout(location = 0) in vec4 aDot;
uniform sampler2D uChecks;
out vec4 vInk; out float vEdge;
void main() {
  vec3 v = turn(aDot.xyz);
  vec3 at = toStage(v * uMorph);
  bool land = aDot.w >= 0.;
  vec4 look = land ? texelFetch(uChecks, ivec2(int(aDot.w), 0), 0) : vec4(0.);
  vec4 more = land ? texelFetch(uChecks, ivec2(int(aDot.w), 1), 0) : vec4(0.);
  float lit = look.r, bad = look.b;
  int mark = int(look.g * 255. + .5);
  if (mark == ${MARK.running}) lit *= .62 + .38 * sin(uTime * 3.2 - aDot.y * 9.);
  vec3 color = mix(mix(uFaint, uDeep, land ? .55 : 0.), mix(uAccent, uBright, more.r * .6), lit);
  color = mix(color, uBad, bad);
  float a = land ? mix(.5, .92, max(lit, bad)) : .3;
  a *= 1. + .35 * more.r - .55 * more.g;
  float size = (land ? mix(1.3, 1.95, max(lit, bad)) : .9) * at.z * pow(uZoom, .75);
  // Dots crowd together towards the rim, so each gives less light there. Up close they step back for the names.
  a *= mix(.09, mix(.4, 1., clamp(v.z * 1.5, 0., 1.)), seen(v)) * mix(1., .45, smoothstep(1.15, 1.6, uZoom)) * uMorph * uMorph;
  vInk = vec4(color, a);
  gl_Position = clip(at.xy);
  gl_PointSize = (size + .8) * 2. * uRatio * .72;
  vEdge = gl_PointSize;
}`
const DOT_FRAG = `${COMMON}${INK}
in vec4 vInk; in float vEdge;
void main() {
  float r = length(gl_PointCoord * 2. - 1.);
  outColor = ink(vInk.rgb, vInk.a * smoothstep(1., 1. - 2.4 / vEdge, r));
}`

const LINE_VERT = `${COMMON}${PLACE}
layout(location = 0) in vec3 aFrom; layout(location = 1) in vec3 aTo; layout(location = 2) in vec4 aFlat;
layout(location = 3) in vec2 aRise; layout(location = 4) in vec4 aLook;
out float vT, vSide, vSeen, vPhase, vLong; out vec4 vLook;
vec3 path(float t) {
  float ra = length(aFrom), rb = length(aTo);
  vec3 a = aFrom / ra, b = aTo / rb;
  float w = acos(clamp(dot(a, b), -.9995, .9995));
  vec3 p = (sin((1. - t) * w) * a + sin(t * w) * b) / sin(w);
  return turn(normalize(p) * (mix(ra, rb, t * t) + aRise.x * sin(3.14159265 * t)));
}
vec2 place(float t, out vec3 v) { v = path(t); return mix(mix(aFlat.xy, aFlat.zw, t), toStage(v).xy, uMorph); }
void main() {
  float t = float(gl_VertexID >> 1) / ${SEGMENTS}.;
  vSide = float(gl_VertexID & 1) * 2. - 1.;
  vec3 v, w;
  vec2 here = place(t, v), next = place(t + .012, w), way = next - here;
  vec2 across = length(way) > 1e-4 ? normalize(vec2(-way.y, way.x)) : vec2(0.);
  float width = mix(1.5, 4.6, aLook.z) * pow(uZoom, .4);
  vT = t; vLook = aLook; vPhase = aRise.y; vLong = max(distance(aFrom, aTo) * 5., 1.);
  vSeen = mix(1., mix(.1, 1., seen(v)), uMorph);
  gl_Position = clip(here + across * vSide * width);
}`
// A line brightens towards what it feeds. While it is live, or pointed at, light also runs along it.
const LINE_FRAG = `${COMMON}${INK}
in float vT, vSide, vSeen, vPhase, vLong; in vec4 vLook;
void main() {
  if (vT > vLook.w) discard;
  float thin = mix(1., .34, vLook.z), off = abs(vSide);
  float core = 1. - smoothstep(thin * .35, thin, off);
  float halo = vLook.z * .3 * pow(1. - off, 2.);
  float run = fract(vT * vLong - uTime * .9 + vPhase);
  float light = mix(.22 + .78 * vT * vT, .3 + 1.2 * pow(run, 5.), vLook.y);
  float tip = vLook.w < 1. ? 1.6 * exp(-(vLook.w - vT) * 14.) : 0.;
  outColor = ink(mix(uAccent, uBright, clamp(vLook.z + tip, 0., 1.)), (core + halo) * (light + tip) * vLook.x * vSeen);
}`

const CHECK_VERT = `${COMMON}${PLACE}
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aFlat; layout(location = 2) in float aSize;
uniform sampler2D uChecks;
out vec2 vAt; out float vR, vSeen; flat out vec4 vLook, vMore; flat out int vMark;
void main() {
  vec3 v = turn(aPos), at = toStage(v);
  vLook = texelFetch(uChecks, ivec2(gl_InstanceID, 0), 0);
  vMore = texelFetch(uChecks, ivec2(gl_InstanceID, 1), 0);
  vMark = int(vLook.g * 255. + .5);
  vR = aSize * mix(1., at.z * pow(uZoom, .55), uMorph) * (1. + .22 * vMore.r);
  float room = vR * (vMark == ${MARK.core} ? 4.5 : 2.6) + 2.;
  vAt = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * room;
  vSeen = mix(1., mix(.14, 1., seen(v)), uMorph);
  gl_Position = clip(mix(aFlat, at.xy, uMorph) + vAt);
}`
const CHECK_FRAG = `${COMMON}${INK}
in vec2 vAt; in float vR, vSeen; flat in vec4 vLook, vMore; flat in int vMark;
float disc(float d, float r) { return 1. - smoothstep(r - .7, r + .7, d); }
float ring(float d, float r, float w) { return 1. - smoothstep(w * .5 - .4, w * .5 + .8, abs(d - r)); }
void main() {
  float d = length(vAt), turnAt = fract(atan(vAt.x, -vAt.y) / 6.2831853 + 1.);
  float lit = vLook.r, progress = vLook.a, strong = vMore.r, fade = 1. - .72 * vMore.g;
  if (vMark == ${MARK.core}) { outColor = ink(uAccent, lit * .55 * exp(-pow(d / vR, 2.) * .55) * vSeen); return; }
  vec4 o = vec4(0.);
  // A mark covers the dots under it, so its state reads on any land.
  float plate = disc(d, vR);
  o = vec4(uSea, 1.) * plate * (vMark == ${MARK.waiting} ? .55 : .86);
  vec3 color = uFaint; float edge = 1.4, dash = 1., heart = 0., glow = 0.;
  if (vMark == ${MARK.ready}) { color = uDeep; heart = .34; }
  else if (vMark == ${MARK.idle}) { color = mix(uFaint, uDeep, .4); heart = .26; }
  else if (vMark == ${MARK.waiting}) { color = mix(uFaint, uDeep, .75); edge = 1.8; dash = step(.42, fract(turnAt * 9.)); }
  else if (vMark == ${MARK.queued}) { color = uAccent; glow = .35 + .3 * sin(uTime * 3.7); }
  else if (vMark == ${MARK.running}) { color = uDeep; glow = .9; heart = .3 + .1 * sin(uTime * 5.); }
  else if (vMark == ${MARK.done}) { color = uAccent; heart = .5; glow = .5 * lit; }
  else if (vMark == ${MARK.failed}) { color = uBad; heart = .4; glow = .5; }
  else if (vMark == ${MARK.paused}) { heart = .3; }
  if (vMark == ${MARK.done}) color = mix(uDeep, color, lit);
  color = mix(color, uBright, strong * (vMark == ${MARK.failed} ? 0. : .75));
  glow += strong * .5;
  o += ink(color, glow * .62 * exp(-pow(max(d - vR * .6, 0.) / (vR * .62), 2.)));
  if (vMark == ${MARK.running}) {
    float wave = fract(uTime * .75);
    o += ink(uAccent, ring(d, vR * (1. + 1.4 * wave), 1.6) * (1. - wave) * .8);
  }
  float line = ring(d, vR - .7, edge + strong * .8) * dash, dotR = disc(d, vR * heart) * step(.01, heart);
  o = mix(o, vec4(color, 1.), max(line, dotR));
  if (vMark == ${MARK.running}) o = mix(o, vec4(uBright, 1.), ring(d, vR - .7, 2.6) * step(turnAt, progress));
  if (vMore.b > .5) o = mix(o, vec4(uScoped, 1.), ring(d, vR + 3.4, 1.6));
  outColor = o * vSeen * fade;
}`

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const p = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const why = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join('\n')
    throw new Error(`globe shader: ${gl.getProgramInfoLog(p)}\n${why}`)
  }
  const at = new Map<string, WebGLUniformLocation | null>()
  return { p, u: (name: string) => { if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name)); return at.get(name)! } }
}

/** Null when this browser cannot draw it; the caller then shows the flat map. */
export function createGlobeRenderer(canvas: HTMLCanvasElement): GlobeRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true })
  if (!gl) return null
  const programs = {
    sphere: program(gl, SPHERE_VERT, SPHERE_FRAG),
    dots: program(gl, DOT_VERT, DOT_FRAG),
    lines: program(gl, LINE_VERT, LINE_FRAG),
    checks: program(gl, CHECK_VERT, CHECK_FRAG),
  }
  type Buffer = { id: WebGLBuffer; put: (data: Float32Array, dynamic?: boolean) => void }
  const buffer = (): Buffer => {
    const id = gl.createBuffer()!
    return { id, put: (data, dynamic) => { gl.bindBuffer(gl.ARRAY_BUFFER, id); gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW) } }
  }
  const b = { dots: buffer(), line: buffer(), lineFlat: buffer(), lineLook: buffer(), check: buffer(), checkFlat: buffer() }
  /** `parts` are [location, floats] in the order they sit in the buffer. */
  const attach = (from: Buffer, parts: [number, number][], each: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, from.id)
    const stride = parts.reduce((n, [, size]) => n + size, 0) * 4
    let offset = 0
    for (const [loc, size] of parts) {
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset)
      gl.vertexAttribDivisor(loc, each)
      offset += size * 4
    }
  }
  const array = (bind: () => void) => { const id = gl.createVertexArray()!; gl.bindVertexArray(id); bind(); gl.bindVertexArray(null); return id }
  const arrays = {
    none: array(() => {}),
    dots: array(() => attach(b.dots, [[0, 4]], 0)),
    lines: array(() => { attach(b.line, [[0, 3], [1, 3], [3, 2]], 1); attach(b.lineFlat, [[2, 4]], 1); attach(b.lineLook, [[4, 4]], 1) }),
    checks: array(() => { attach(b.check, [[0, 3], [2, 1]], 1); attach(b.checkFlat, [[1, 2]], 1) }),
  }
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  let counts = { dots: 0, lines: 0, checks: 0 }
  let pixels = new Uint8Array(0)
  let looks = new Float32Array(0)
  let colors: GlobeColors | null = null
  let stage = { w: 1, h: 1, ratio: 1 }

  return {
    setScene({ nodes, edges, core, dots }) {
      counts = { dots: dots.length / 4, lines: edges.length, checks: nodes.length + 1 }
      b.dots.put(dots)
      b.line.put(new Float32Array(edges.flatMap((e, i) => [...e.from, ...e.to, e.lift, (i * 0.618034) % 1])))
      b.check.put(new Float32Array([...nodes.flatMap((n) => [...n.pos, n.isSynthesis ? RADIUS.hub : RADIUS.check]), ...core, RADIUS.core]))
      b.lineFlat.put(new Float32Array(edges.length * 4))
      b.checkFlat.put(new Float32Array(counts.checks * 2))
      pixels = new Uint8Array(counts.checks * 8)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, counts.checks, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      looks = new Float32Array(edges.length * 4)
    },
    setFlat(node, line, core) {
      b.checkFlat.put(new Float32Array(Array.from({ length: counts.checks }, (_, i) => (i < counts.checks - 1 ? node(i) : core)).flatMap((p) => [p.x, p.y])))
      b.lineFlat.put(new Float32Array(Array.from({ length: counts.lines }, (_, i) => line(i)).flat()))
    },
    setColors(c) { colors = c },
    resize(w, h, ratio) {
      stage = { w, h, ratio }
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio)
      gl.viewport(0, 0, canvas.width, canvas.height)
    },
    draw({ view, frame, morph, time, checks, lines }) {
      if (!colors || gl.isContextLost()) return
      const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
      const half = counts.checks * 4
      checks.forEach((c, i) => {
        pixels.set([byte(c.lit), c.mark, byte(c.bad), byte(c.progress)], i * 4)
        pixels.set([byte(c.strong), byte(c.dim), byte(c.scoped), 0], half + i * 4)
      })
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, counts.checks, 2, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      lines.forEach((l, i) => looks.set([l.alpha, l.flow, l.bright, l.grown], i * 4))
      b.lineLook.put(looks, true)

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const use = ({ p, u }: ReturnType<typeof program>, vertices: WebGLVertexArrayObject) => {
        gl.useProgram(p); gl.bindVertexArray(vertices)
        gl.uniform2f(u('uStage'), stage.w, stage.h)
        gl.uniform3f(u('uFrame'), frame.cx, frame.cy, frame.s)
        gl.uniform4f(u('uTurn'), Math.cos(view.yaw), Math.sin(view.yaw), Math.cos(view.pitch), Math.sin(view.pitch))
        for (const [name, v] of [['uMorph', morph], ['uTime', time], ['uRatio', stage.ratio], ['uZoom', view.zoom], ['uGlow', colors!.dark ? 1 : 0]] as const) gl.uniform1f(u(name), v)
        const rgb: [string, Rgb][] = [['uAccent', colors!.accent], ['uBright', colors!.bright], ['uDeep', colors!.deep], ['uBad', colors!.bad], ['uFaint', colors!.faint], ['uSea', colors!.sea], ['uScoped', colors!.scoped]]
        for (const [name, v] of rgb) gl.uniform3f(u(name), ...v)
      }
      use(programs.sphere, arrays.none)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      use(programs.dots, arrays.dots)
      gl.drawArrays(gl.POINTS, 0, counts.dots)
      use(programs.lines, arrays.lines)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, counts.lines)
      use(programs.checks, arrays.checks)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, counts.checks)
    },
    // The canvas is made for one visit and thrown away with it, so its graphics memory goes at once.
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
