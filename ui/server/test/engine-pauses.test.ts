import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { enginePauses, startEnginePauses, STALL_MS } from '../src/engine-pauses'
import { acquireRetainedFlockSync, releaseRetainedFlock } from '../src/singleton-lock'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-pauses-'))
const file = path.join(dir, 'engine-pauses.json')
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
function hardSums(ms: number) { const end = Date.now() + ms; while (Date.now() < end) { /* hold the engine */ } }
const io = { now: Date.now, tickMs: 50, aliveMs: 100 }

// First start: nothing to compare with, and a sign of life is written.
let stop = startEnginePauses(dir, io)
await wait(600)
assert.deepEqual(enginePauses(), [], 'an engine that answers all the time has no pause')
assert.ok(Date.parse(JSON.parse(fs.readFileSync(file, 'utf8')).alive_at) > Date.now() - 1_000)

// Its own calculation holds the engine: the function is named while it runs.
hardSums(STALL_MS + 700); await wait(300)
assert.equal(enginePauses().length, 1)
assert.equal(enginePauses()[0].kind, 'stalled')
assert.ok(enginePauses()[0].seconds >= 2 && enginePauses()[0].seconds < 5)
assert.match(enginePauses()[0].in?.[0] ?? '', /^hardSums \(engine-pauses\.test\.ts\)/)
assert.equal(enginePauses()[0].starved, undefined)

// Another program holds it: the function that waited for that program is named.
function askAnotherProgram() { spawnSync('sleep', ['4.6']); return hardSums(1) }
askAnotherProgram(); await wait(300)
assert.equal(enginePauses().length, 2, 'one pause each, newest first')
assert.match(enginePauses()[0].in?.[0] ?? '', /askAnotherProgram \(engine-pauses\.test\.ts\)/)

// So does a lock that somebody else holds.
const lock = path.join(dir, 'x.lock')
const held = acquireRetainedFlockSync(lock, { waitMs: 0, busyMessage: 'busy' })
assert.throws(() => acquireRetainedFlockSync(lock, { waitMs: 2_700, busyMessage: 'busy' }), /busy/)
releaseRetainedFlock(held); await wait(300)
assert.match(enginePauses()[0].in?.[0] ?? '', /acquireRetainedFlockSync \(singleton-lock\.ts\)/)

// A quick command never makes a pause, and the watcher leaves the engine as fast as it was.
const before = enginePauses().length
spawnSync('true'); await wait(300)
assert.equal(enginePauses().length, before)
assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).pauses[0].in.length > 0, true, 'the place is kept on disk too')

// A restart: the gap since the last sign of life is a stop, and what was recorded before is kept.
await wait(150); stop()
await wait(STALL_MS + 300)
stop = startEnginePauses(dir, io)
assert.equal(enginePauses()[0].kind, 'stopped')
assert.ok(enginePauses()[0].seconds >= 2)
assert.equal(enginePauses().length, before + 1)
stop()

// The watchdog kills an engine that does not answer: the next one still says what the last one was doing.
const victim = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
  import { startEnginePauses } from './src/engine-pauses.ts'
  startEnginePauses(${JSON.stringify(dir)}, { now: Date.now, tickMs: 50, aliveMs: 100 })
  function neverEnds() { for (;;) { /* hold the engine */ } }
  setTimeout(neverEnds, 500)
`], { cwd: path.join(import.meta.dirname, '..'), timeout: 6_000, killSignal: 'SIGKILL', encoding: 'utf8' })
assert.equal(victim.signal, 'SIGKILL', victim.stderr)
stop = startEnginePauses(dir, io)
assert.equal(enginePauses()[0].kind, 'stopped')
assert.match(enginePauses()[0].in?.[0] ?? '', /^neverEnds/)
stop()

// Killed while it waited for something that never answered: that is said, because there is no step to name.
const waiting = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
  import { spawnSync } from 'node:child_process'
  import { startEnginePauses } from './src/engine-pauses.ts'
  startEnginePauses(${JSON.stringify(dir)}, { now: Date.now, tickMs: 50, aliveMs: 100 })
  setTimeout(() => spawnSync('sleep', ['8']), 500)
`], { cwd: path.join(import.meta.dirname, '..'), timeout: 6_000, killSignal: 'SIGKILL', encoding: 'utf8' })
assert.equal(waiting.signal, 'SIGKILL', waiting.stderr)
stop = startEnginePauses(dir, io)
assert.deepEqual(enginePauses()[0].in, ['a call to the system that had not come back'])
stop()

// A damaged or unwritable record never stops the engine.
fs.writeFileSync(file, '{'); startEnginePauses(dir, io)()
startEnginePauses(path.join(dir, 'missing'), io)()
await wait(100)
fs.rmSync(dir, { recursive: true, force: true })
console.log('engine-pauses.test.ts: all checks passed')
