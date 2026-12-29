// The themes desk — the front page of a swarm whose manifest declares `theme_board:` (ui/web/DESIGN.md
// "Themes desk"). One reading surface: the themes sit in the left bar, the reader studies one at a time,
// and the companies the sources name are inside each theme. It replaces the old tabbed workspace as what
// the stage OPENS on; none of that machinery is deleted — an event, a company or a check the reader
// opens still takes the stage (the "work" view below), with one link back.
//
// The desk only READS the published board (GET /api/swarm/theme-board). It launches nothing: a theme is
// not a signal and cannot be run, promoted or locked.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../../lib/api'
import { useStore } from '../../lib/store'
import type { WireConfig } from '../../lib/wire'
import { boardAgeDays, boardCounts, sourceGroups } from '../../lib/themeDesk'
import {
  CATEGORY_LABEL, CONSENSUS_LABEL, formatLooseDate, themeTally, type InvestorTheme, type ThemeBoard, type ThemeBoardRead, type TrustedSource,
} from '../../../../shared/theme-board'
import { WireProvider } from '../wire/WireContext'
import { AgreementBar } from './AgreementBar'
import { CompanyView } from './CompanyView'
import { EventDetail } from './EventDetail'
import { HypeCycleView } from './HypeCycleView'
import { ThemeReader } from './ThemeReader'
import { ThemeSourcesView } from './ThemeSourcesView'
import './themedesk.css'

const REFRESH_MS = 5 * 60_000
/** A board older than this is still shown, with a plain note that it is due a refresh. */
const STALE_DAYS = 14

type Pane = { kind: 'theme'; id: string } | { kind: 'hype' } | { kind: 'sources' }

const paneKey = (swarmId: string) => `themedesk.pane.${swarmId}`
function savedPane(swarmId: string): Pane | null {
  try {
    const raw = sessionStorage.getItem(paneKey(swarmId))
    const v = raw ? JSON.parse(raw) : null
    if (v?.kind === 'hype' || v?.kind === 'sources') return { kind: v.kind }
    if (v?.kind === 'theme' && typeof v.id === 'string') return { kind: 'theme', id: v.id }
  } catch { /* private mode or a damaged entry — fall through to the first theme */ }
  return null
}

export function ThemeDesk({ swarmId, refreshCommand, config, checks }: {
  swarmId: string
  /** The command that rebuilds the board, as the manifest declares it (shown to the reader; never run from here). */
  refreshCommand: string | null
  config: WireConfig
  /** The swarm's existing run view — shown when the reader opens an event check. */
  checks: ReactNode
}) {
  const [read, setRead] = useState<ThemeBoardRead | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [loadedAt, setLoadedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  const pending = useRef(false)

  const load = useCallback(async (background: boolean) => {
    if (pending.current) return
    if (background && document.visibilityState === 'hidden') return
    pending.current = true
    if (!background) setBusy(true)
    try {
      const next = await api.themeBoard(swarmId)
      if (!alive.current) return
      if (next === null) throw new Error('This engine is not serving a themes board. Reload the page.')
      if (next.state === 'ok') {
        setRead(next)
        setFailure(null)
        setLoadedAt(Date.now())
      } else {
        // A refresh never swaps a board the reader is on for a failure state: only a board that reads
        // cleanly replaces it. A missing / refused answer takes the screen only when nothing is on it yet.
        setRead((prev) => (prev?.state === 'ok' ? prev : next))
        setFailure(next.state === 'missing' ? 'The board is not published at the moment.' : 'The newest board did not pass its checks.')
      }
    } catch (e) {
      if (!alive.current) return
      // Keep a board that is on screen; an older "not published" / "refused" answer gives way to the newest truth.
      setRead((prev) => (prev?.state === 'ok' ? prev : null))
      setFailure(e instanceof Error ? e.message : 'The themes board could not be loaded.')
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }, [swarmId])

  useEffect(() => {
    alive.current = true
    void load(false)
    const timer = setInterval(() => void load(true), REFRESH_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') void load(true) }
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive.current = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [load])

  // ---- the "work" view: an opened event, a focused company or an opened check takes the stage ----
  // The desk keeps no navigation state of its own. It reads the store's, with the same precedence the
  // tabbed stage uses (company, then event, then the landing, then the run view), and the themes stand
  // where that stage puts its landing. So the signal the bootstrap selects by itself stays behind the
  // themes, an explicit open (a replay, a resumed conversation) takes the stage, and closing an event
  // returns to wherever the reader opened it from.
  const signal = useStore((s) => s.scSelectedSignal)
  const event = useStore((s) => s.scSelectedEvent)
  const focusedCompany = useStore((s) => s.scFocusedCompany)
  const landing = useStore((s) => s.ideasOpen || s.calendarOpen || s.themesView !== null)
  const checkRunning = useStore((s) => Object.values(s.scRuntime).some((r) => r.status === 'running' || r.status === 'queued'))
  const working = !!focusedCompany || !!event || (!!signal && !landing)
  // Back to the landing: the store's own action closes the open event and company with it.
  const backToThemes = () => useStore.getState().openIdeas()
  const openChecks = () => {
    const s = useStore.getState()
    if (s.calendarOpen) s.closeCalendar()
    if (s.themesView !== null) s.closeThemes()
    s.closeIdeas()
  }

  if (working) {
    return (
      <WireProvider value={config}>
        <div className="tdesk tdesk--work">
          <div className="tdesk__workbar">
            <button type="button" className="tdesk__back" onClick={backToThemes}>← Themes</button>
            <span className="tdesk__workhint">{focusedCompany ? 'Company' : event ? 'Event' : 'Event check'}</span>
          </div>
          <div className="tdesk__workbody">
            {focusedCompany ? <CompanyView /> : event ? <EventDetail it={event} /> : checks}
          </div>
        </div>
      </WireProvider>
    )
  }

  if (read?.state === 'ok') {
    return (
      <Desk
        swarmId={swarmId} board={read.board} trusted={read.trusted} refreshCommand={read.refresh_command ?? refreshCommand}
        loadedAt={loadedAt} refreshFailure={failure} onRetry={() => void load(false)} busy={busy}
        onOpenChecks={signal ? openChecks : null} checkRunning={checkRunning}
      />
    )
  }

  // Nothing readable yet: loading, not published, refused by its checks, or unreachable.
  const command = read?.refresh_command ?? refreshCommand
  return (
    <div className="tdesk tdesk--blank">
      {read === null && !failure ? <DeskSkeleton /> : (
        <div className="tdesk__notice" role={read?.state === 'invalid' || (!read && failure) ? 'alert' : 'status'}>
          {read?.state === 'missing' ? (
            <>
              <h2>No themes board has been published yet</h2>
              <p>The board is built by reading the free outlooks of the investors on the trusted list.{command ? <> Run <code>{command}</code> to build it.</> : null}</p>
            </>
          ) : read?.state === 'invalid' ? (
            <>
              <h2>The published themes board did not pass its checks</h2>
              <p>It is not shown, because a board that breaks its own rules could put a claim under the wrong source.{command ? <> Run <code>{command}</code> to rebuild it.</> : null}</p>
              <ul className="tdesk__errors">{read.errors.slice(0, 8).map((e, i) => <li key={i}>{e}</li>)}</ul>
              {read.errors.length > 8 && <p className="tdesk__muted">and {read.errors.length - 8} more.</p>}
            </>
          ) : (
            <>
              <h2>The themes board could not be loaded</h2>
              <p>{failure}</p>
            </>
          )}
          <button type="button" className="btn" disabled={busy} onClick={() => void load(false)}>{busy ? 'Checking…' : 'Try again'}</button>
        </div>
      )}
    </div>
  )
}

/** The desk's loading frame, for the stage to hold while it is still learning that the desk is coming. */
export function ThemeDeskPending() {
  return <div className="tdesk tdesk--blank"><DeskSkeleton /></div>
}

function DeskSkeleton() {
  return (
    <div className="tdesk__skeleton" role="status" aria-label="Loading the themes board">
      <div className="tdesk__skelbar">{Array.from({ length: 9 }, (_, i) => <span key={i} />)}</div>
      <div className="tdesk__skelmain"><span /><span /><span /><span /></div>
    </div>
  )
}

function Desk({ swarmId, board, trusted, refreshCommand, loadedAt, refreshFailure, onRetry, busy, onOpenChecks, checkRunning }: {
  swarmId: string
  board: ThemeBoard
  trusted: TrustedSource[]
  refreshCommand: string | null
  loadedAt: number | null
  refreshFailure: string | null
  onRetry: () => void
  busy: boolean
  onOpenChecks: (() => void) | null
  /** A check is queued or running on the selected signal: the link says so. */
  checkRunning: boolean
}) {
  const [pane, setPaneState] = useState<Pane>(() => savedPane(swarmId) ?? { kind: 'theme', id: board.themes[0]?.theme_id ?? '' })
  const setPane = useCallback((next: Pane) => {
    setPaneState(next)
    try { sessionStorage.setItem(paneKey(swarmId), JSON.stringify(next)) } catch { /* private mode */ }
  }, [swarmId])
  const mainRef = useRef<HTMLDivElement>(null)

  const groups = useMemo(() => sourceGroups(board, trusted), [board, trusted])
  const counts = useMemo(() => boardCounts(groups), [groups])
  const tallies = useMemo(() => new Map(board.themes.map((t) => [t.theme_id, themeTally(t, board.sources)])), [board])
  const numbers = useMemo(() => new Map(board.themes.map((t, i) => [t.theme_id, i + 1])), [board])

  // A refreshed board may have dropped the theme on screen — fall back to the first one rather than a blank pane.
  const index = pane.kind === 'theme' ? board.themes.findIndex((t) => t.theme_id === pane.id) : -1
  const theme: InvestorTheme | null = pane.kind === 'theme' ? board.themes[index] ?? board.themes[0] ?? null : null
  const themeIndex = theme ? board.themes.indexOf(theme) : -1

  const paneId = pane.kind === 'theme' ? theme?.theme_id ?? '' : pane.kind
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }) }, [paneId])

  const openTheme = useCallback((id: string) => setPane({ kind: 'theme', id }), [setPane])
  const age = boardAgeDays(board.as_of)

  return (
    <div className="tdesk">
      <nav className="tdesk__bar" aria-label="Investor themes">
        <header className="tdesk__barhead">
          <h1>Investor themes</h1>
          <p>What the largest investors and banks expect over the {board.horizon}.</p>
          <p className="tdesk__asof">
            As of {formatLooseDate(board.as_of)} · {counts.read} of {counts.listed} sources read
          </p>
          {age !== null && age > STALE_DAYS && (
            <p className="tdesk__stale" role="status">This board is {age} days old.{refreshCommand ? <> Refresh it with <code>{refreshCommand}</code>.</> : null}</p>
          )}
          {refreshFailure && (
            <p className="tdesk__stale" role="status" title={refreshFailure}>
              A newer board could not be loaded. Showing the one loaded{loadedAt ? ` at ${new Date(loadedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ' earlier'}.{' '}
              <button type="button" className="tdesk__inline" disabled={busy} onClick={onRetry}>{busy ? 'Checking…' : 'Try again'}</button>
            </p>
          )}
        </header>

        <div className="tdesk__views">
          <button type="button" className="tdesk__view" aria-current={pane.kind === 'hype' ? 'page' : undefined} onClick={() => setPane({ kind: 'hype' })}>
            <span className="tdesk__viewicon" aria-hidden>
              <svg viewBox="0 0 24 14" width="24" height="14"><path d="M1 13 C4 13 5 1 7.5 1 S10 10 13 10.5 S18 6 23 5.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </span>
            <span>All themes on the hype cycle</span>
          </button>
          <button type="button" className="tdesk__view" aria-current={pane.kind === 'sources' ? 'page' : undefined} onClick={() => setPane({ kind: 'sources' })}>
            <span className="tdesk__viewicon" aria-hidden>
              <svg viewBox="0 0 24 14" width="24" height="14"><path d="M3 2.5h18M3 7h18M3 11.5h12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </span>
            <span>Sources we read</span>
          </button>
        </div>

        <div className="tdesk__listhead" id="tdesk-list-label">{board.themes.length} themes</div>
        <ol className="tdesk__list" aria-labelledby="tdesk-list-label">
          {board.themes.map((t, i) => {
            const tally = tallies.get(t.theme_id)!
            const current = pane.kind === 'theme' && theme?.theme_id === t.theme_id
            return (
              <li key={t.theme_id}>
                <button type="button" className="tdesk__item" aria-current={current ? 'page' : undefined} onClick={() => openTheme(t.theme_id)}>
                  <span className="tdesk__num" aria-hidden>{i + 1}</span>
                  <span className="tdesk__itemtext">
                    <span className="tdesk__itemtitle">{t.title}</span>
                    <span className="tdesk__lean">
                      <AgreementBar tally={tally} size="mini" />
                      <span className={`tdesk__label tdesk__label--${t.consensus}`}>{CONSENSUS_LABEL[t.consensus]}</span>
                    </span>
                    <span className="tdesk__itemmeta">
                      <span>{tally.sources} {tally.sources === 1 ? 'source' : 'sources'}</span>
                      <span>{CATEGORY_LABEL[t.category]}</span>
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        {onOpenChecks && (
          <div className="tdesk__barfoot">
            <button type="button" className="tdesk__inline" onClick={onOpenChecks}>{checkRunning ? 'A check is running. Open it ▸' : 'Open the event check ▸'}</button>
          </div>
        )}
      </nav>

      <div className="tdesk__main" ref={mainRef} tabIndex={-1}>
        {pane.kind === 'hype' ? (
          <HypeCycleView board={board} numbers={numbers} tallies={tallies} onOpenTheme={openTheme} />
        ) : pane.kind === 'sources' ? (
          <ThemeSourcesView board={board} groups={groups} counts={counts} refreshCommand={refreshCommand} />
        ) : theme ? (
          <ThemeReader
            key={theme.theme_id} board={board} theme={theme} number={themeIndex + 1} tally={tallies.get(theme.theme_id)!} numbers={numbers} tallies={tallies}
            previous={board.themes[themeIndex - 1] ?? null} next={board.themes[themeIndex + 1] ?? null}
            onOpenTheme={openTheme} onOpenHype={() => setPane({ kind: 'hype' })} onOpenSources={() => setPane({ kind: 'sources' })}
          />
        ) : (
          <div className="tdesk__notice" role="status"><h2>The board has no themes</h2><p>{board.method}</p></div>
        )}
      </div>
    </div>
  )
}
