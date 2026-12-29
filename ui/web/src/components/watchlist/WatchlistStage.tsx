import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../../lib/store'
import { WatchDetail } from './WatchDetail'
import { WatchInbox } from './WatchInbox'
import { ABSENT_PRICE_COPY, localDay } from '../../lib/format'
import { LEVEL_AT, barSpan, byCloseness, closeness, lookWords } from '../../lib/watchDistance'
import { NEEDS_YOU, researchSaysBuy, rowSignal, rowStatus } from '../../lib/watchStatus'
import { pricePrefill } from '../../lib/watchlistView'
import type { WatchRow } from '../../lib/types'

// The watchlist stage: one table of names — the ones that need you first — and one panel for the name picked.
//
// Unlike the constellation and the globe it is not a rendering of one company's swarm — it is a
// cross-company list. That is why App.tsx hides the company-scoped docks while it is showing: a document
// pool or a verdict banner belonging to whichever company happened to be selected, sitting beside a list of
// other names, would be worse than absent.
//
// A row answers two questions: how far is the price from the one being waited for, and when did anyone last look.
// The names closest to a price come first. A signal appears only on a name something happened to: a label on
// every row would tell none of them apart. The table and the panel scroll on their own, and the messages open
// from the header on demand, so the names always get the screen.
export function WatchlistStage() {
  const read = useStore((s) => s.watchlist)
  const loading = useStore((s) => s.watchlistLoading)
  const error = useStore((s) => s.watchlistError)
  const load = useStore((s) => s.loadWatchlist)
  const showArchived = useStore((s) => s.watchlistShowArchived)
  const setShowArchived = useStore((s) => s.setWatchlistShowArchived)
  const staticMode = useStore((s) => s.staticMode)
  const openComposer = useStore((s) => s.openWatchComposer)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => { void load() }, [load])

  const source = showArchived ? read?.archived ?? [] : read?.rows ?? []
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const hit = (r: WatchRow) =>
      !needle ||
      r.ticker.toLowerCase().includes(needle) ||
      (r.company_name ?? '').toLowerCase().includes(needle) ||
      r.why.toLowerCase().includes(needle) ||
      r.tags.some((t) => t.includes(needle))
    return byCloseness(source.filter(hit))
  }, [source, q])
  // The table's two groups: what needs you, then everything being watched quietly. Archived names are one group.
  const groups = useMemo(() => {
    if (showArchived) return rows.length ? [{ key: 'archived', label: 'Archived', rows }] : []
    return [
      { key: 'need', label: 'Needs you', rows: rows.filter((r) => NEEDS_YOU.has(rowStatus(r))) },
      { key: 'rest', label: 'Watching', rows: rows.filter((r) => !NEEDS_YOU.has(rowStatus(r))) },
    ].filter((g) => g.rows.length > 0)
  }, [rows, showArchived])
  // The panel follows the picked name while it is on screen; otherwise it shows the most urgent one, so the
  // first thing on the screen is also the first thing explained.
  const selected = useMemo(() => rows.find((r) => r.listing_key === picked) ?? rows[0] ?? null, [rows, picked])
  // PIN WHAT IS ON SCREEN. Until something is clicked the panel falls back to rows[0], which re-sorting moves
  // — so acknowledging a condition on the default-selected name dropped it out of "Needs you" and swapped the
  // panel (and the Undo that reverses it) for another company's. Naming it makes the fallback stick.
  //
  // WHENEVER it disagrees, not only when it is null: a picked name that leaves the list (the archived toggle,
  // a search) leaves a stale key behind, the panel silently falls back, and the same swap returns.
  useEffect(() => {
    if (selected && picked !== selected.listing_key) setPicked(selected.listing_key)
  }, [picked, selected])
  const needYou = rows.filter((r) => NEEDS_YOU.has(rowStatus(r))).length
  // EACH NAME COUNTED ONCE. A name that is both researched and yours used to be counted in both halves, so
  // "7 from research · 6 yours" stood over ten names and neither number could be checked against the list.
  const engineOnly = read?.rows.filter((r) => r.origin === 'engine').length ?? 0
  const mineOnly = read?.rows.filter((r) => r.origin === 'manual').length ?? 0
  const bothCount = read?.rows.filter((r) => r.origin === 'both').length ?? 0

  return (
    <div className="wl" data-holds-reload={showArchived || (selected && selected !== rows[0]) || undefined}>
      <div className="wl__head">
        <div className="wl__titleblock">
          <div className="wl__title">{showArchived ? 'Archived' : 'Watchlist'}</div>
          <div className="wl__count" title={showArchived ? undefined : `${engineOnly} from research, ${mineOnly} yours${bothCount > 0 ? `, ${bothCount} both` : ''}`}>
            {source.length} {source.length === 1 ? 'name' : 'names'}{!showArchived && source.length > 1 && ', closest to a buy price first'}
            {!showArchived && needYou > 0 && <> · <b>{needYou} {needYou === 1 ? 'needs' : 'need'} you</b></>}
            {read && !read.quotes_enabled && (staticMode ? <> · read-only snapshot, no live prices</> : <> · prices are off in this engine</>)}
            {read?.unreadable.length ? <> · {read.unreadable.length} entr{read.unreadable.length === 1 ? 'y' : 'ies'} could not be read</> : null}
          </div>
        </div>
        <span className="wl__spacer" />
        <input
          className="fld fld--search"
          placeholder="Search…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search the watchlist"
        />
        {!showArchived && <WatchInbox onPick={setPicked} />}
        <button className="btn btn--ghost" onClick={() => setShowArchived(!showArchived)}>
          {showArchived ? '← Watchlist' : `Archived (${read?.archived.length ?? 0})`}
        </button>
        <button className="btn btn--ghost" title="Check every price now" disabled={loading} onClick={() => void load(true)}>
          {loading ? 'Checking…' : 'Refresh ↻'}
        </button>
        <button className="btn btn--amber" onClick={() => openComposer(null)} title="Add a name — including one the engine has never researched">+ Add</button>
      </div>

      <div className="wl__list">
        {staticMode && !rows.length ? (
          <div className="wl__empty">Nothing on the watchlist in this snapshot.</div>
        ) : error ? (
          <div className="wl__empty">
            Could not load the watchlist ({error}).{' '}
            <button className="btn btn--mini" onClick={() => void load(true)}>Try again</button>
          </div>
        ) : loading && !read ? (
          <div className="wlist__loading" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <div key={i} className="winbox__skel" />)}
          </div>
        ) : !rows.length ? (
          <div className="wl__empty">
            {showArchived
              ? 'Nothing archived. Names you hide from the watchlist are kept here and can be restored.'
              : q
                ? `No names match “${q.trim()}”.`
                : 'Nothing on the watchlist yet. Research that ends in Watchlist puts a name here on its own, and you can add your own.'}
          </div>
        ) : (
          <div className="wlist">
            <div className="wlist__main">
              {/* The column labels, kept in view while the names scroll under them. Each row's own text carries its
                  labels too, so this row is for the eye only. */}
              <div className="wlist__cols" aria-hidden="true">
                <span>Name</span>
                <span>How far from the buy price</span>
                <span>Last looked at</span>
              </div>
              {groups.map((g) => (
                <section key={g.key} className="wlist__group" aria-label={`${g.label}: ${g.rows.length}`}>
                  {groups.length > 1 && <h3 className="wlist__grouphead">{g.label}<span>{g.rows.length}</span></h3>}
                  <ul className="wlist__rows">
                    {g.rows.map((r) => (
                      <WatchListRow key={r.listing_key} row={r} selected={selected?.listing_key === r.listing_key} onSelect={setPicked} canEdit={!staticMode && !showArchived} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <WatchDetail row={selected} />
          </div>
        )}
      </div>
    </div>
  )
}

/** One name as a table row: who, how far the price is from the one it waits for, and the last look at it. The
 *  whole row picks the name; "Set one" sits on top of it as its own button. */
function WatchListRow({ row, selected, onSelect, canEdit }: { row: WatchRow; selected: boolean; onSelect: (key: string) => void; canEdit: boolean }) {
  const openComposer = useStore((s) => s.openWatchComposer)
  const signal = rowSignal(row)
  const near = closeness(row)
  const look = lookWords(row, localDay(new Date().toISOString()))
  const unread = row.watch?.unread ?? 0
  const bar = near?.gap == null ? null : barSpan(near.gap)
  return (
    <li className={`wrow${selected ? ' is-sel' : ''}${near?.tone === 'good' ? ' is-good' : ''}`}>
      <button type="button" className="wrow__who" aria-pressed={selected} onClick={() => onSelect(row.listing_key)}>
        <b>{row.ticker}</b>
        <span className="wrow__co">{row.company_name ?? ''}</span>
        {unread > 0 && <i className="wrow__dot" title={`${unread} unread ${unread === 1 ? 'message' : 'messages'}`} aria-label={`${unread} unread messages`} />}
      </button>
      <span className="wrow__far">
        {bar && near && (
          <span className="wrow__track" aria-hidden>
            <i className={`is-${near.tone}`} style={{ left: `${bar.left}%`, width: `${bar.width}%` }} />
            <em style={{ left: `${LEVEL_AT}%` }} />
          </span>
        )}
        <span className={`wrow__words${near ? ` is-${near.tone}` : ' is-none'}`} title={!row.quote && row.quote_reason ? ABSENT_PRICE_COPY[row.quote_reason] : undefined}>
          {near ? near.words : researchSaysBuy(row) ? 'The research says buy, so only its warnings are watched' : 'No buy price set'}
          {!near && canEdit && !researchSaysBuy(row) && (
            <button type="button" className="wrow__set" onClick={() => openComposer(pricePrefill(row), row.entry_id)}>Set one</button>
          )}
        </span>
        {signal.tone !== 'grey' && signal.tone !== 'off' && <span className={`wst wst--${signal.tone}`} title={signal.meaning}>{signal.label}</span>}
      </span>
      <span className="wrow__look" title={look.what}>{look.on} <span className={look.late ? 'is-late' : undefined}>{look.then}</span></span>
    </li>
  )
}
