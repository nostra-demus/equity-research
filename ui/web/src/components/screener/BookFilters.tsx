// Find, order and narrow the tracked-ideas list (the Activity drawer of a flow swarm). The list opens on
// one row: search, order and "Filter · N". Every filter waits in the panel behind that button, and while
// the panel is closed one line says what the list is narrowed to, with Clear (DESIGN.md §12, "Filters wait
// behind one button"). Pure client-side: the book is a handful of rows. The filter STATE
// (BookFilterState/BookSort) lives in types.ts so the Zustand store can hold it without an import
// cycle; the helpers, the predicate, and the comparator live here next to the component that uses them.

import { useId, useState } from 'react'
import type { BookFilterState, BookSort } from '../../lib/types'
import { narrowingWords, type DueRow } from '../../lib/bookDue'
import { ALL_THEMES, displayHeadline, horizonBucket, plainTheme } from '../../lib/plain'
import { daysUntil } from './ConvictionCard'

// One row of the list: a checked event (signal) joined to its thesis (if it produced one).
export type BookRow = DueRow

export const emptyBookFilters = (): BookFilterState => ({
  stage: '', themes: new Set(),
  climbing: false, cooling: false, proven: false, strong: false, needsAttention: false, hasCompanies: false,
  horizon: '', checkpoint: '', source: '', text: '',
})

export const bookFiltersActive = (f: BookFilterState): boolean =>
  !!f.stage || f.themes.size > 0 || f.climbing || f.cooling || f.proven || f.strong || f.needsAttention || f.hasCompanies ||
  !!f.horizon || !!f.checkpoint || !!f.source || !!f.text.trim()

/** The headline a row is known by. An event that came in without one (a pasted note) is named by the idea
 *  it produced, so a row is never a blank line. */
export const rowHeadline = (row: BookRow): string => displayHeadline(row.s) || (row.t ? displayHeadline(row.t) : '')

// Normalise an effective status into one of the four funnel stages (watching is the residual bucket).
export function stageOf(row: BookRow): string {
  const eff = row.t?.effective_status || row.t?.status || row.s.status || ''
  if (eff.startsWith('watchlist') || eff === 'watching') return 'watching'
  if (eff === 'provisional' || eff === 'full_machine' || eff === 'handed_off') return eff
  return eff
}

// The whole filter predicate over a joined row. Used for live AND archived rows.
export function matchesBookFilters(row: BookRow, f: BookFilterState): boolean {
  const { s, t } = row
  const c = t?.conviction
  if (f.stage && stageOf(row) !== f.stage) return false
  if (f.themes.size > 0 && !(s.event_types || []).some((e) => f.themes.has(e))) return false
  if (f.climbing && !(c?.validated && c.upgrade_velocity > 0)) return false
  if (f.cooling && !(c?.validated && c.upgrade_velocity < 0)) return false
  if (f.proven && !((c?.progress_confirmed ?? 0) > 0)) return false
  if (f.strong && !((c?.edge_score_live ?? t?.edge_score ?? 0) >= 80)) return false
  if (f.needsAttention) {
    const overdue = c?.next_checkpoint?.due_at ? (daysUntil(c.next_checkpoint.due_at) ?? 1) < 0 : false
    if (!(c?.stale || c?.insufficient || overdue)) return false
  }
  if (f.hasCompanies && !((t?.candidate_count ?? 0) > 0)) return false
  if (f.horizon && horizonBucket(t?.horizon) !== f.horizon) return false
  if (f.checkpoint) {
    const d = daysUntil(c?.next_checkpoint?.due_at ?? null)
    if (d == null) return false
    if (f.checkpoint === 'overdue' && !(d < 0)) return false
    if (f.checkpoint === 'soon' && !(d >= 0 && d <= 7)) return false
    if (f.checkpoint === 'month' && !(d >= 0 && d <= 30)) return false
  }
  if (f.source && (s.source_name || '') !== f.source) return false
  if (f.text.trim()) {
    const q = f.text.trim().toLowerCase()
    const hay = `${s.headline || ''} ${rowHeadline(row)} ${(t?.candidates || []).map((cand) => `${cand.company_name} ${cand.ticker}`).join(' ')}`.toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

// The sort comparator. Missing keys always fall to the bottom (a not-yet-tested row has no rank/
// velocity); every mode shares a stable tie-break (rank → newest → id) so rows don't jitter on the
// 30s board refresh. `rank` reproduces the panel's original default order.
export function bookComparator(sort: BookSort): (a: BookRow, b: BookRow) => number {
  const procOf = (r: BookRow) => r.s.processed_at || ''
  const tiebreak = (a: BookRow, b: BookRow): number => {
    const ra = a.t?.conviction?.rank_score, rb = b.t?.conviction?.rank_score
    if (ra != null && rb != null && ra !== rb) return rb - ra
    if (ra != null && rb == null) return -1
    if (rb != null && ra == null) return 1
    const pa = procOf(a), pb = procOf(b)
    if (pa !== pb) return pa < pb ? 1 : -1
    return (a.s.signal_id || '') < (b.s.signal_id || '') ? 1 : -1
  }
  if (sort === 'newest') {
    return (a, b) => { const pa = procOf(a), pb = procOf(b); return pa !== pb ? (pa < pb ? 1 : -1) : tiebreak(a, b) }
  }
  if (sort === 'checkpoint') {
    const due = (r: BookRow) => { const d = r.t?.conviction?.next_checkpoint?.due_at; const t = d ? new Date(d).getTime() : NaN; return isNaN(t) ? Infinity : t }
    return (a, b) => { const da = due(a), db = due(b); return da !== db ? da - db : tiebreak(a, b) }
  }
  const key = (r: BookRow): number => {
    const c = r.t?.conviction
    switch (sort) {
      case 'edge': { const v = c?.edge_score_live ?? r.t?.edge_score; return v == null ? -Infinity : v }
      case 'velocity': return !c || !c.validated ? -Infinity : c.upgrade_velocity
      case 'proven': { const v = c?.proximity_pct; return v == null ? -Infinity : v }
      // orthogonal surfacing rails — NOT collapsed into one score (see CLAUDE.md §16): the analyst picks the
      // lens and finds the convergence (fresh + serious + under-reacted). Each reads a signal already computed
      // upstream but never previously used to order the book.
      case 'materiality': { const v = r.s.materiality_score; return v == null ? -Infinity : v }
      case 'novelty': { const v = r.s.novelty_score; return v == null ? -Infinity : v }
      case 'underradar': {
        // high novelty AND low materiality — the "nobody's noticed it yet" profile. novelty is 0–1, materiality
        // 0–100; put both on a 0–100 scale so the composite is legible.
        const nov = r.s.novelty_score
        if (nov == null) return -Infinity
        return nov * 100 - (r.s.materiality_score ?? 50)
      }
      case 'mispricing': {
        // the biggest under-reaction among this idea's candidates: |implied move| ≫ |observed move|.
        let best = -Infinity
        for (const cand of r.t?.candidates || []) {
          if (cand.gap_read === 'underpriced_candidate' && cand.implied_move_pct != null && cand.observed_move_pct != null) {
            best = Math.max(best, Math.abs(cand.implied_move_pct) - Math.abs(cand.observed_move_pct))
          }
        }
        return best
      }
      case 'rank':
      default: { const v = c?.rank_score; return v == null ? -Infinity : v }
    }
  }
  return (a, b) => { const ka = key(a), kb = key(b); return ka !== kb ? kb - ka : tiebreak(a, b) }
}

const CHIPS: { key: 'climbing' | 'cooling' | 'proven' | 'strong' | 'needsAttention' | 'hasCompanies'; label: string; title: string }[] = [
  { key: 'climbing', label: 'Climbing', title: 'Idea strength rising on the last check' },
  { key: 'cooling', label: 'Cooling', title: 'Idea strength falling on the last check' },
  { key: 'proven', label: 'Has proof', title: 'At least one proof point has come back our way' },
  { key: 'strong', label: 'Strong ≥80', title: 'Idea strength of 80 or higher' },
  { key: 'needsAttention', label: 'Needs attention', title: 'A check is overdue, frozen, or waiting on a source' },
  { key: 'hasCompanies', label: 'Has companies', title: 'At least one company has been named' },
]
const SORTS: { key: BookSort; label: string }[] = [
  { key: 'checkpoint', label: 'Check date' },
  { key: 'rank', label: 'Conviction' },
  { key: 'edge', label: 'Strongest idea' },
  { key: 'velocity', label: 'Climbing fastest' },
  { key: 'materiality', label: 'Most material' },
  { key: 'novelty', label: 'Most novel' },
  { key: 'underradar', label: 'Under the radar' },
  { key: 'mispricing', label: 'Biggest mispricing' },
  { key: 'proven', label: 'Most proven' },
  { key: 'newest', label: 'Newest checked' },
]
const HORIZONS: { key: string; label: string }[] = [
  { key: 'short', label: 'days–weeks' },
  { key: 'medium', label: 'weeks–3 months' },
  { key: 'long', label: '3 months+' },
]
const CHECKPOINTS: { key: string; label: string }[] = [
  { key: 'overdue', label: 'check overdue' },
  { key: 'soon', label: 'due ≤ 7 days' },
  { key: 'month', label: 'due ≤ 30 days' },
]

// The stage of an idea, as one pick: an overview and a quick filter. Counts come straight from the board;
// a stage with nothing in it is shown but cannot be picked. Picking the stage that is on goes back to All.
function StagePick({ counts, stage, onStage }: { counts: Record<string, number>; stage: string; onStage: (s: string) => void }) {
  const segs = [
    { key: '', label: 'All', n: counts.signals_total ?? 0 },
    { key: 'provisional', label: 'Early', n: counts.provisional ?? 0 },
    { key: 'full_machine', label: 'Strong', n: counts.full_machine ?? 0 },
    { key: 'handed_off', label: 'Sent', n: counts.handed_off ?? 0 },
  ]
  return (
    <div className="seg bookpanel__stage" role="group" aria-label="Filter by stage">
      {segs.map((s) => (
        <button
          key={s.key || 'all'}
          type="button"
          className={`seg__btn${stage === s.key ? ' seg__btn--on' : ''}`}
          disabled={s.key !== '' && s.n === 0}
          aria-pressed={stage === s.key}
          onClick={() => onStage(stage === s.key ? '' : s.key)}
        >
          {s.label} <span className="bookpanel__n">{s.n}</span>
        </button>
      ))}
    </div>
  )
}

export function BookFilters({
  value, onChange, sort, onSortChange, sources, themesAvailable, counts,
}: {
  value: BookFilterState
  onChange: (f: BookFilterState) => void
  sort: BookSort
  onSortChange: (s: BookSort) => void
  sources: string[]
  themesAvailable: boolean
  counts: Record<string, number>
}) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const set = (patch: Partial<BookFilterState>) => onChange({ ...value, ...patch })
  const toggleChip = (key: (typeof CHIPS)[number]['key']) => {
    if (key === 'climbing') return set({ climbing: !value.climbing, cooling: false })
    if (key === 'cooling') return set({ cooling: !value.cooling, climbing: false })
    set({ [key]: !value[key] } as Partial<BookFilterState>)
  }
  const toggleTheme = (t: string) => {
    const themes = new Set(value.themes)
    themes.has(t) ? themes.delete(t) : themes.add(t)
    set({ themes })
  }
  // what the panel is doing to the list, in words. The search box shows its own text, so Clear leaves it.
  const narrowing = narrowingWords(value)
  const clearPanel = () => onChange({ ...emptyBookFilters(), text: value.text })
  return (
    <div className="bookfind">
      <div className="bookfind__row">
        <input
          type="search"
          className="bookfind__search"
          value={value.text}
          placeholder="Search headline or company"
          aria-label="Search the ideas by headline or company"
          onChange={(e) => set({ text: e.target.value })}
        />
        <select className="bookfind__order" aria-label="Order of the list" title="Order of the list" value={sort} onChange={(e) => onSortChange(e.target.value as BookSort)}>
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        <button type="button" className={`bookfind__filterbtn${narrowing.length ? ' bookfind__filterbtn--on' : ''}`} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
          Filter{narrowing.length ? ` · ${narrowing.length}` : ''}
        </button>
      </div>
      {!open && narrowing.length > 0 && (
        <div className="bookfind__narrowed">
          <span>Only {narrowing.join(', ')}</span>
          <button type="button" onClick={clearPanel}>Clear</button>
        </div>
      )}
      {open && (
        <div className="bookpanel" id={panelId}>
          <div className="bookpanel__row">
            <span className="bookpanel__label">Stage</span>
            <StagePick counts={counts} stage={value.stage} onStage={(stage) => set({ stage })} />
          </div>
          {themesAvailable && (
            <div className="bookpanel__row">
              <span className="bookpanel__label">Theme</span>
              <div className="bookpanel__chips">
                {ALL_THEMES.map((t) => (
                  <button key={t} type="button" className={`chip ffilters__theme${value.themes.has(t) ? ' ffilters__theme--on' : ''}`} aria-pressed={value.themes.has(t)} onClick={() => toggleTheme(t)} title="Show only this theme (click again to clear)">
                    {plainTheme(t)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="bookpanel__row">
            <span className="bookpanel__label">State</span>
            <div className="bookpanel__chips">
              {CHIPS.map((ch) => (
                <button key={ch.key} type="button" className={`chip ffilters__theme${value[ch.key] ? ' ffilters__theme--on' : ''}`} aria-pressed={value[ch.key]} onClick={() => toggleChip(ch.key)} title={ch.title}>
                  {ch.label}
                </button>
              ))}
            </div>
          </div>
          <div className="bookpanel__row">
            <span className="bookpanel__label">More</span>
            <div className="bookpanel__chips">
              <select className="ffilters__sel" value={value.horizon} onChange={(e) => set({ horizon: e.target.value })} aria-label="Time horizon of the idea" title="Time horizon of the idea">
                <option value="">any horizon</option>
                {HORIZONS.map((h) => (
                  <option key={h.key} value={h.key}>{h.label}</option>
                ))}
              </select>
              <select className="ffilters__sel" value={value.checkpoint} onChange={(e) => set({ checkpoint: e.target.value })} aria-label="When the next check is due" title="When the next check is due">
                <option value="">any next check</option>
                {CHECKPOINTS.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
              {sources.length > 1 && (
                <select className="ffilters__sel" value={value.source} onChange={(e) => set({ source: e.target.value })} aria-label="News source" title="News source">
                  <option value="">all sources</option>
                  {sources.map((src) => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              )}
              {narrowing.length > 0 && <button type="button" className="bookpanel__clear" onClick={clearPanel}>Clear</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
