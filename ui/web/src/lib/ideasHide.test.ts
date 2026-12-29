// Hiding several ideas at once (the "Gone stale" group's one click). Run: npx tsx src/lib/ideasHide.test.ts
import assert from 'node:assert/strict'
import { api } from './api'
import { useStore } from './store'
import type { BoardSignal, ScreenerBoard } from './types'

const originalHide = api.hideSignal
const originalBoard = api.screenerBoard
const before = useStore.getState()

const board = (hidden: string[]): ScreenerBoard => ({
  generated_at: null, inbox: [], theses: [], handoffs: [], ideas: [], counts: {}, resumable: [],
  signals: ['a', 'b', 'c'].map((id) => ({ signal_id: id, hidden: hidden.includes(id) }) as BoardSignal),
}) as ScreenerBoard
const hiddenNow = () => (useStore.getState().scBoard?.signals || []).filter((s) => s.hidden).map((s) => s.signal_id)

try {
  useStore.setState({ activeSwarm: 'screener', staticMode: false, health: 'online', scBoard: board([]) })

  // 1. A board refresh that lands part-way (the engine has hidden one idea so far) must not put the
  //    ideas still waiting their turn back on the list.
  const seenByCall: string[][] = []
  api.hideSignal = async (id) => {
    seenByCall.push(hiddenNow())
    if (id === 'a') useStore.setState({ scBoard: board(['a']) }) // the engine's half-done view arrives
    return { ok: true }
  }
  api.screenerBoard = async () => board(['a', 'b', 'c'])
  await useStore.getState().hideIdeas(['a', 'b', 'c'])
  assert.deepEqual(seenByCall, [['a', 'b', 'c'], ['a', 'b', 'c'], ['a', 'b', 'c']],
    'every idea asked for stays hidden on screen while the engine works through them')
  assert.deepEqual(hiddenNow(), ['a', 'b', 'c'])

  // 2. With no refresh in between, the board is set once (the first, optimistic mark), not once per idea.
  useStore.setState({ scBoard: board([]) })
  let boardSets = 0
  let counting = true
  const stop = useStore.subscribe((s, prev) => { if (counting && s.scBoard !== prev.scBoard) boardSets += 1 })
  api.hideSignal = async () => ({ ok: true })
  api.screenerBoard = async () => { counting = false; return board(['a', 'b', 'c']) } // the closing refresh is not counted
  await useStore.getState().hideIdeas(['a', 'b', 'c'])
  stop()
  assert.equal(boardSets, 1, 'hiding three ideas redraws the list once, not once per idea')

  // 3. One that fails goes back on the list; the others stay hidden.
  useStore.setState({ scBoard: board([]) })
  api.hideSignal = async (id) => {
    if (id === 'b') throw new Error('engine said no')
    return { ok: true }
  }
  let afterFailure: string[] = []
  api.screenerBoard = async () => { afterFailure = hiddenNow(); return board(['a', 'c']) }
  await useStore.getState().hideIdeas(['a', 'b', 'c'])
  assert.deepEqual(afterFailure, ['a', 'c'], 'the idea the engine refused is shown again')
  assert.equal(useStore.getState().toast?.msg, 'Could not hide 1 of 3 ideas')

  console.log('ideas hide: steady through a part-way refresh, one redraw, and a refused idea comes back')
} finally {
  api.hideSignal = originalHide
  api.screenerBoard = originalBoard
  useStore.setState({ activeSwarm: before.activeSwarm, staticMode: before.staticMode, health: before.health, scBoard: before.scBoard, toast: before.toast })
}
