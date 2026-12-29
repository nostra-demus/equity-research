// Keeps an open tab on the version the engine is serving, so nobody has to know that a release happened.
//
// The engine stamps the page it serves with an id (`__WEB_BUILD__`) and repeats the current id on every
// health answer. When the two differ this tab is running an old copy, and it reloads itself at a moment the
// person cannot lose anything by it. Until then the Status menu offers the reload. No id on either side (dev
// server, static showcase, an older engine) turns all of this off.
import { writesInFlight } from './performance'

export const IDLE_MS = 3 * 60_000
export const GONE_MS = 30 * 60_000 // past this, a page left open no longer holds the reload off
const AWAY_MS = 60_000 // hidden at least this long counts as having left
const RETURN_MS = 5_000 // how long after coming back a reload still reads as the page waking up
const PLACE_KEY = 'nsw.reload.place'
const TRIED_KEY = 'nsw.reload.for'
const PLACE_MAX_AGE_MS = 60_000

/** `tickerSwarm` owns the ticker: a company stays selected behind the screener. `tab` is the open wire tab. */
export interface Place { swarm: string; ticker: string | null; tickerSwarm: string; runRoot: string | null; signal: string | null
  view: string | null; tab: Record<string, unknown>; activityOpen: boolean }

/** True when the engine serves a different page from the one this tab loaded. */
export function isNewerVersion(served: unknown, loaded: unknown = (globalThis as { __WEB_BUILD__?: unknown }).__WEB_BUILD__): served is string {
  return typeof served === 'string' && served !== '' && typeof loaded === 'string' && loaded !== '' && served !== loaded
}

/** Work under way: a reload would cut it off, however long the person has been gone. */
export function isBusy(state: Record<string, unknown>): boolean {
  return ['launchPending', 'uploading', 'chatStreaming', 'newsChatStreaming', 'intakeAnalyzing'].some((key) => !!state[key])
}

// A reload brings these back by itself: they are part of the saved place. Every other `…Open` flag in the store
// is something the person has in front of them, so a panel added later holds the reload off without wiring here.
// A choice that lives only inside a component (a filter, a sub-tab, a picked row) marks its element
// `data-holds-reload` instead.
const COMES_BACK = new Set(['ideasOpen', 'calendarOpen', 'activityOpen'])

/** Something on screen that a reload would close. */
export function hasSomethingOpen(state: Record<string, unknown>): boolean {
  return ['openOutput', 'launchConfirm', 'resumeConfirm', 'readinessGate', 'warp', 'selectedNodeKey',
    'scSelectedEvent', 'scFocusedCompany', 'scThesisDetail', 'selectedTheme'].some((key) => !!state[key])
    || (state.watchComposer as { open?: boolean } | null | undefined)?.open === true
    || Object.keys(state).some((key) => key.endsWith('Open') && state[key] === true && !COMES_BACK.has(key))
}

export interface Presence { hidden: boolean; lastInputAt: number; returnedAt: number }

/** Is this a moment the person would not notice? The tab is hidden, they are only now coming back to it, or it
 *  sits untouched. With something open that takes a much longer absence. */
export function isGoodMoment(p: Presence, somethingOpen: boolean, now = Date.now()): boolean {
  const untouched = now - p.lastInputAt
  if (somethingOpen) return untouched >= GONE_MS
  return p.hidden || untouched >= IDLE_MS || (now - p.returnedAt < RETURN_MS && p.lastInputAt < p.returnedAt)
}

const presence: Presence = { hidden: false, lastInputAt: Date.now(), returnedAt: 0 }
const typedIn = new Set<HTMLElement>()
const typedText = (): boolean => [...typedIn].some((el) => el.isConnected
  && ('value' in el ? String(el.value) : el.textContent ?? '').trim() !== '')

let watching = false
export function watchPresence(): void {
  if (watching) return
  watching = true
  presence.hidden = document.hidden
  let hiddenAt = Date.now()
  const touched = () => { presence.lastInputAt = Date.now() }
  const passive = { capture: true, passive: true }
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) window.addEventListener(type, touched, passive)
  // Crossing the page on the way back to it is not using it, so moving the pointer counts only after that.
  window.addEventListener('pointermove', () => { if (Date.now() - presence.returnedAt >= RETURN_MS) touched() }, passive)
  window.addEventListener('input', (event) => {
    for (const el of typedIn) if (!el.isConnected) typedIn.delete(el)
    const el = event.target
    if (el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)
      || (el instanceof HTMLInputElement && !/^(checkbox|radio|range|color|file)$/.test(el.type))) typedIn.add(el)
  }, passive)
  document.addEventListener('visibilitychange', () => {
    presence.hidden = document.hidden
    if (document.hidden) hiddenAt = Date.now()
    else if (Date.now() - hiddenAt >= AWAY_MS) presence.returnedAt = Date.now()
    else touched()
  }, true)
}

/** Reload onto `served` if nobody would notice. Once per version: a page that still comes back old (a cache in
 *  between) must never turn into a reload loop. */
export function reloadIfUnnoticed(served: string, state: Record<string, unknown>, place: Place): boolean {
  if (isBusy(state) || writesInFlight() > 0 || typedText()) return false
  if (!isGoodMoment(presence, hasSomethingOpen(state) || !!document.querySelector('[role="dialog"], dialog[open], [data-holds-reload]'))) return false
  try {
    if (sessionStorage.getItem(TRIED_KEY) === served) return false
    sessionStorage.setItem(TRIED_KEY, served)
  } catch { return false } // without that memory a loop cannot be ruled out
  reloadNow(place)
  return true
}

export function reloadNow(place: Place): void {
  try { sessionStorage.setItem(PLACE_KEY, JSON.stringify({ ...place, at: Date.now() })) } catch { /* it opens on the front page */ }
  location.reload()
}

/** Where the person was before this tab reloaded itself. Read once; null on an ordinary visit. */
export function takeSavedPlace(now = Date.now()): Place | null {
  try {
    const raw = sessionStorage.getItem(PLACE_KEY)
    sessionStorage.removeItem(PLACE_KEY)
    const p = raw ? JSON.parse(raw) : null
    if (!p || typeof p.swarm !== 'string' || !(now - p.at < PLACE_MAX_AGE_MS)) return null
    const text = (v: unknown) => (typeof v === 'string' && v ? v : null)
    return { swarm: p.swarm, ticker: text(p.ticker), tickerSwarm: text(p.tickerSwarm) ?? p.swarm, runRoot: text(p.runRoot), signal: text(p.signal),
      view: text(p.view), tab: p.tab && typeof p.tab === 'object' ? p.tab : {}, activityOpen: p.activityOpen === true }
  } catch { return null }
}
