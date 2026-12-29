// Which view the stage is showing. "answer" is what a finished call says. "constellation" and "globe" are
// the same map of the checks behind it, flat or wrapped on a sphere; on screen they are one tab, "How it
// ran". Watchlist, portfolio and tasks are cross-company lists: a place you go, not a view of one company.
//
// Everything here is pure so it can be tested without a DOM. It needs testing: both the stored-value reader
// and the WebGL probe used to be one-liners that silently swallowed a third value.

export type RunView = 'constellation' | 'globe'
export type ResearchView = 'answer' | RunView | 'watchlist' | 'portfolio' | 'tasks'

const RUN_VIEWS: readonly unknown[] = ['constellation', 'globe']
/** Research-only: the other swarms on this stage have no such list. */
const CROSS_COMPANY: readonly unknown[] = ['watchlist', 'portfolio', 'tasks']

export const isRunView = (v: unknown): v is RunView => RUN_VIEWS.includes(v)
export const isCrossCompany = (v: ResearchView): boolean => CROSS_COMPANY.includes(v)
export const isResearchView = (v: unknown): v is ResearchView => v === 'answer' || isRunView(v) || CROSS_COMPANY.includes(v)

/**
 * Flat or globe is the only choice kept between visits. Where a visit LANDS is never stored: it is always
 * the answer. A list someone opened once must not become the app's home screen, and neither must the map.
 * An allow-list, not a two-way guess: anything unknown opens flat, the cheaper scene to paint.
 */
export function storedRunView(raw: unknown): RunView {
  return isRunView(raw) ? raw : 'constellation'
}

/** Only the globe needs WebGL, so only the globe may be coerced away from it. */
export function coerceViewForWebgl<V extends ResearchView>(view: V, webglOK: boolean): V | 'constellation' {
  return !webglOK && view === 'globe' ? 'constellation' : view
}

/**
 * The view actually rendered. The choice is one preference shared by every swarm on this stage, so it falls
 * back where it cannot be shown: a cross-company list outside research, and an answer that does not exist
 * (nothing picked, no finished call, or a run under way). Deliberately NOT written back to the store, so
 * the choice survives the detour: when the run finishes, the answer comes up by itself.
 */
export function effectiveResearchView(view: ResearchView, at: { isResearch: boolean; hasAnswer: boolean; runView: RunView }): ResearchView {
  const wanted = isCrossCompany(view) && !at.isResearch ? 'answer' : view
  return wanted === 'answer' && !at.hasAnswer ? at.runView : wanted
}
