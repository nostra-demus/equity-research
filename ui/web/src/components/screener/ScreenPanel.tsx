// The Screening panel (ui/web/DESIGN.md §10b): beside an open theme, every listed company in it, run through the
// investor's own framework as a funnel. Each step says how many are left and how many it dropped. A click on a
// step opens its choices and lists the companies left there. Full screen puts the funnel beside a sortable table.
//
// The panel starts no run and rates nothing. The numbers are the server's; the steps and the counting are
// lib/themeScreen.ts. A company is never dropped because a number is missing, unless the reader asks for that.

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { api } from '../../lib/api'
import { useOpenResearch } from '../../lib/useOpenResearch'
import {
  LINK_LABEL, NEWS_STATE, NONE_NOW, SOURCE_NAME, STEPS, addStep, answersFor, barWords, barsOf, clock, flipStep, freshPicks, freshSettings, googleFinance, hasLinks, inMarket, keepUnknown, levelWords, linkIn, linkNow, marketsIn, missingMarket, money, newsGap, notKnown, noteOf, pickGroups, pickOnly, pickSubsector, placeOn, readLevel, readSettings, reasonFor, removeStep, runFunnel, oldPrices, scorecard, setStep, sharePrice, signOf,
  sortCompanies, sourcesOf, spanWords, splitKnown, spread, stepsOf, subsectorName, subsectorsIn, toAdd, toCsv, tooOld, tradesIn, undercutHere, verdictOf, wordsFor,
  type Picks, type Reason, type Settings, type SortKey, type Stage, type Step, type StepId, type Verdict,
} from '../../lib/themeScreen'
import { fullDay, keptElsewhere, removedBy } from '../../lib/themeScreen'
import { sourceNames } from '../../lib/themeDesk'
import { CompanySources } from './CompanySources'
import { LINK_KINDS, type LinkKind, type MoreId, type ScreenCompany, type ScreenGroup, type ScreenLink, type ScreenNews, type ScreenNewsRead, type ThemeScreenRead } from '../../../../shared/theme-screen'
import { HYPE_PHASE_LABEL, type InvestorTheme, type ThemeSource } from '../../../../shared/theme-board'
import { HypeMiniCurve } from './HypeReadings'
import { ScreenData } from './ScreenData'
import { ImpactCard, ImpactHead } from './ThemeImpact'
import { readImpact } from '../../../../shared/theme-impact'
import './screenpanel.css'

type Loaded = Extract<ThemeScreenRead, { state: 'ok' }>
/** Rows drawn at once. The rest come on request, so a theme with a thousand companies opens as fast as a small one. */
const PAGE = 60
/** While the engine is still reading its first numbers. */
const RETRY_MS = 6_000
/** An open panel asks again this often. The filings and the news can arrive after the companies: until they do it
 *  asks sooner, each time after twice the wait, so a source that never answers does not keep the page busy. */
const REFRESH_MS = 10 * 60_000
const FIRST_GAP_MS = 15_000
const FIRST_FAIL_MS = 3_000
/** Why a request brought nothing, in the reader's words. */
const whyNot = (error: unknown) => {
  const { status, name } = (error ?? {}) as { status?: number; name?: string }
  return status === 429 ? 'Too many requests in a minute' : status ? `The server answered with an error (${status})` : name === 'TimeoutError' ? 'The server did not answer in 20 seconds' : 'The server could not be reached'
}
/** Below this width the panel would cover the theme, so it starts closed there. */
const ROOMY = '(min-width: 1320px)'

const store = {
  read(key: string): unknown { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } },
  write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode: the choice lasts until the page closes */ } },
}
/** Sector choices are kept by the row's own words: a refreshed board may put the same row in another place. */
const rowName = (g: ScreenGroup) => `${g.side}:${g.label}`
function readPicks(kept: unknown, groups: ScreenGroup[]): Picks {
  const v = kept as { off?: unknown; on?: unknown; out?: unknown; chain?: unknown } | null
  const fresh = freshPicks(groups)
  if (!v) return fresh
  const has = (list: unknown, g: ScreenGroup) => Array.isArray(list) && list.includes(rowName(g))
  const left = (g: ScreenGroup): string[] => { const list = (v.out as Record<string, unknown> | undefined)?.[rowName(g)]; return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [] }
  const on = groups.flatMap((g, i) => (has(v.on, g) || !has(v.off, g) && fresh.groups.includes(i) ? [i] : []))
  return { groups: on, out: Object.fromEntries(on.flatMap((i) => (left(groups[i]).length ? [[i, left(groups[i])]] : []))), chain: v.chain === 'direct' || v.chain === 'suppliers' ? v.chain : 'all' }
}
const namedPicks = (groups: ScreenGroup[], picks: Picks) => {
  const names = (on: boolean) => groups.flatMap((g, i) => (picks.groups.includes(i) === on ? [rowName(g)] : []))
  return { on: names(true), off: names(false), out: Object.fromEntries(Object.entries(picks.out).map(([i, list]) => [rowName(groups[Number(i)]), list])), chain: picks.chain }
}

const MARK: Record<Verdict | 'mixed', { glyph: string; word: string }> = { mixed: { glyph: '◆', word: 'mixed' }, pass: { glyph: '✓', word: 'passes' }, fail: { glyph: '✕', word: 'fails' }, unknown: { glyph: '–', word: 'not known' } }
const NEWS_SIGN: Partial<Record<string, [string, string]>> = { positive: ['▲', 'Good: '], negative: ['▼', 'Bad: '], mixed: ['◆', 'Mixed: '] }
const SIDE_GLYPH = { beneficiary: '▲', harmed: '▼', supplier: '◆' } as const
const dayMonth = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
/** Two exchanges can use one ticker for two companies (RIL in Mumbai and in New York), so a row is both. */
const rowOf = (c: ScreenCompany) => `${c.ticker} ${c.name}`
const count = (n: number) => n.toLocaleString('en-US')
/** The two parts of a list. A company with no answer at a filter stays in the list, and never among those that passed. */
const PASSED = 'Passed every filter that is on'
/** With a step open the list is of those left there, and the filters after it have not been asked yet. */
const PASSED_SO_FAR = 'Passed the filters so far'
const KEPT = 'Kept, something not known'
type Sources = readonly Pick<ThemeSource, 'source_id' | 'name'>[]

export function ScreenPanel({ swarmId, theme, sources }: { swarmId: string; theme: InvestorTheme; sources: Sources }) {
  const [open, setOpenState] = useState(() => { const v = store.read('screening.open'); return typeof v === 'boolean' ? v && matchMedia(ROOMY).matches : matchMedia(ROOMY).matches })
  const [full, setFull] = useState(false)
  const [read, setRead] = useState<{ theme: string; value: ThemeScreenRead } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [absent, setAbsent] = useState(false)
  const setOpen = (next: boolean) => { setOpenState(next); store.write('screening.open', next); if (!next) setFull(false) }

  const load = useCallback(async (): Promise<ThemeScreenRead | null> => api.themeScreen(swarmId, theme.theme_id), [swarmId, theme.theme_id])
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let gapWait = FIRST_GAP_MS
    let failWait = FIRST_FAIL_MS
    let had = false
    const again = (ms: number) => { timer = setTimeout(() => void ask(), ms) }
    const ask = async () => {
      try {
        const next = await load()
        if (!alive) return
        setFailed(null); setAbsent(next === null); failWait = FIRST_FAIL_MS
        if (next) setRead({ theme: theme.theme_id, value: next })
        had = next?.state === 'ok'
        if (next?.state === 'loading') again(RETRY_MS)
        else if (next?.state === 'unavailable' || next?.state === 'invalid') again(60_000)
        else if (next?.state === 'ok') {
          const gap = next.filings_end === null || next.news.state === 'reading' || next.news.state === 'failed'
          again(gap ? gapWait : REFRESH_MS)
          if (gap) gapWait = Math.min(gapWait * 2, REFRESH_MS)
        }
      } catch (error) {
        if (!alive) return
        // The numbers on screen carry their date, so a missed refresh leaves them there. With none, a restart of the
        // engine is over in seconds: ask again soon, then ever less often.
        if (had) { again(REFRESH_MS); return }
        setFailed(whyNot(error)); again(failWait); failWait = Math.min(failWait * 2, 60_000)
      }
    }
    setFailed(null)
    void ask()
    return () => { alive = false; clearTimeout(timer) }
  }, [load, theme.theme_id, attempt])

  // An older engine has no screen at all, and then there is no panel.
  if (absent) return null
  const value = read?.theme === theme.theme_id ? read.value : null
  // The choices hold places in the sector list, so a refreshed board with other sectors starts from the kept ones.
  if (value?.state === 'ok') return <Screen key={`${theme.theme_id} ${value.groups.map((g) => `${g.side}:${g.label}`).join('|')}`} swarmId={swarmId} theme={theme} sources={sources} data={value} open={open} full={full} setOpen={setOpen} setFull={setFull} />
  if (!open) return <Tab label="Screening" onOpen={() => setOpen(true)} />
  const broken = failed ?? (value?.state === 'invalid' ? 'The list of companies has a mistake in it' : null)
  return (
    <aside className="screen" aria-label="Screening">
      <header className="screen__head"><h2>Screening</h2><span className="screen__tools"><Close onClose={() => setOpen(false)} /></span></header>
      {value?.state === 'unmapped' ? (
        <div className="screen__notice" role="status"><p>No companies are linked to this theme yet.</p></div>
      ) : value?.state === 'unavailable' ? (
        <div className="screen__notice" role="status">
          <p>No company numbers yet.{value.retry_at ? ` Next try at ${clock(value.retry_at)}.` : ''}</p>
        </div>
      ) : broken ? (
        <div className="screen__notice" role="alert">
          <p>The companies could not be loaded. {broken}. Trying again by itself.</p>
          <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Try now</button>
        </div>
      ) : (
        <div className="screen__wait" role="status" aria-label="Loading the companies">{[100, 82, 70, 58, 46, 38, 30].map((w) => <span key={w} style={{ width: `${w}%` }} />)}</div>
      )}
      {value?.state !== 'unmapped' && <CompanySources swarmId={swarmId} open />}
    </aside>
  )
}

function Tab({ label, passed, gaps, onOpen }: { label: string; passed?: number; gaps?: number; onOpen: () => void }) {
  return (
    <button type="button" className="screentab" onClick={onOpen} aria-label={passed === undefined ? `Open ${label}` : `Open ${label}, ${passed} pass${gaps ? `, ${gaps} not known` : ''}`}>
      <span>{label}</span>{passed !== undefined && <b title={PASSED}>{count(passed)}</b>}{!!gaps && <b className="screentab__gap" title={KEPT}>{count(gaps)}</b>}
    </button>
  )
}
const Close = ({ onClose }: { onClose: () => void }) => (
  <button type="button" className="screen__icon" aria-label="Hide the panel" title="Hide" onClick={onClose}>
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </button>
)

function Screen({ swarmId, theme, sources, data, open, full, setOpen, setFull }: {
  swarmId: string; theme: InvestorTheme; sources: Sources; data: Loaded; open: boolean; full: boolean; setOpen: (v: boolean) => void; setFull: (v: boolean) => void
}) {
  const settingsKey = `screening.framework.${swarmId}`; const strictKey = `${settingsKey}.strict`
  const picksKey = `screening.sectors.${swarmId}.${theme.theme_id}`
  const undoKey = `screening.undo.${swarmId}`
  const markets = data.scope.home.flatMap((h) => (h.companies === null ? [] : [h.market]))
  const missing = data.scope.home.flatMap((h) => missingMarket(h) ?? [])
  if (data.scope.listed?.no_industry) missing.push(`${count(data.scope.listed.no_industry)} US companies whose industry the SEC’s files leave open. They are in no sector`)
  const { stopped, listed, newest } = data.scope
  // What a reader has to know about the whole list, in the line under the header.
  const stated = [oldPrices(data.companies),
    stopped && listed?.carried ? `${count(listed.carried)} US companies are listed, or put in their industry, by Finviz’s last list, because the SEC’s files leave that open.` : '',
    stopped && !listed && newest ? `The list of US companies and their industries is the last one read from Finviz, on ${dayMonth(newest)}.` : ''].filter(Boolean)
  const [settings, setSettingsState] = useState<Settings>(() => {
    const kept = readSettings(store.read(settingsKey))
    if (store.read(strictKey)) return kept
    const next = keepUnknown(kept)
    store.write(settingsKey, next); store.write(strictKey, true)
    return next
  })
  const [picks, setPicksState] = useState<Picks>(() => readPicks(store.read(picksKey), data.groups))
  const [at, setAt] = useState<StepId | null>(null)
  /** What the theme itself is, and the filters to add: both open apart from the steps. */
  const [curve, setCurve] = useState(false)
  const [adding, setAdding] = useState(false)
  const [side, setSide] = useState<'left' | 'dropped'>('left')
  const [shown, setShown] = useState(PAGE)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'fits', down: true })
  const [query, setQuery] = useState('')
  const panel = useRef<HTMLElement>(null)

  // A reset can be taken back, exactly, until something else is changed. What it cleared is kept over a reload. The
  // filters are the same for every theme, so there is one of these, for the theme where the reset was made.
  const [undo, setUndoState] = useState<{ settings: Settings; picks: Picks } | null>(() => {
    const was = store.read(undoKey) as { theme?: unknown; settings?: unknown; picks?: unknown } | null
    return was?.theme === theme.theme_id ? { settings: readSettings(was.settings), picks: readPicks(was.picks, data.groups) } : null
  })
  const setUndo = (next: typeof undo) => { setUndoState(next); store.write(undoKey, next && { theme: theme.theme_id, settings: next.settings, picks: namedPicks(data.groups, next.picks) }) }
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)
  const setSettings = (next: Settings) => { if (differs(next, settings)) setUndo(null); setSettingsState(next); store.write(settingsKey, next) }
  const setPicks = (next: Picks) => { if (differs(next, picks)) setUndo(null); setPicksState(next); store.write(picksKey, namedPicks(data.groups, next)) }
  const back = () => { setAt(null); setAdding(false); setSide('left') }
  const reset = () => { setSettings(freshSettings()); setPicks(freshPicks(data.groups)); setUndo({ settings, picks }); back() }
  const takeBack = () => { if (undo) { setSettings(undo.settings); setPicks(undo.picks); setUndo(null); back() } }

  const stages = useMemo(() => runFunnel(data.companies, data.groups, picks, settings, 'by home country'), [data, picks, settings])
  const last = stages[stages.length - 1]
  const index = at ? stages.findIndex((s) => s.id === at) : stages.length - 1
  const stage = stages[index] ?? last
  const before = stages[index - 1]?.left ?? data.companies
  const dropped = useMemo(() => {
    const kept = new Set(stage.left)
    return before.filter((c) => !kept.has(c))
  }, [before, stage])
  // The sector and supplier pictures count the chosen market's companies, like every step below the market.
  const { market } = settings
  const here = useMemo(() => (market === null ? data : { ...data, companies: stages[0].left }), [data, market, stages])
  const looking = side === 'dropped' && at && dropped.length ? 'dropped' : 'left'
  const wanted = looking === 'dropped' ? dropped : stage.left
  const sorted = useMemo(() => sortCompanies(wanted, settings, sort.key, sort.down, hasLinks(data.companies) ? (c) => linkNow(c, data.groups, picks).kind : undefined), [wanted, settings, sort, data, picks])
  const needle = full ? query.trim().toLowerCase() : ''
  const found = needle ? sorted.filter((c) => `${c.name} ${c.ticker} ${c.industry ?? ''}`.toLowerCase().includes(needle)) : sorted
  // Those that passed come first in every order: a company with no answer at a filter has not passed it.
  const known = looking === 'left' ? splitKnown(found, settings, at) : { passed: [], gaps: [] }
  const rows = looking === 'left' ? [...known.passed, ...known.gaps] : found

  useEffect(() => { setShown(PAGE) }, [at, side, picks, settings, needle])
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setFull(false) }
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [full, setFull])

  const end = splitKnown(last.left, settings)
  if (!open) return <Tab label="Screening" passed={end.passed.length} gaps={end.gaps.length} onOpen={() => setOpen(true)} />

  const step = (id: StepId) => { setAt((now) => (now === id ? null : id)); setSide('left'); setOpenRow(null) }
  const touched = JSON.stringify(settings) !== JSON.stringify(freshSettings()) || JSON.stringify(picks) !== JSON.stringify(freshPicks(data.groups))
  const save = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(rows, data.groups, settings, picks)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = `${theme.theme_id}-screen.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  /** Without the news its filters say nothing, and a row of "not known" would read as a result. */
  const quiet = data.news.state === 'read' ? '' : NEWS_STATE[data.news.state]
  const gapWord = (s: Stage) => (s.id === 'link' ? 'not checked' : 'not known')
  const kept = (s: Stage) => (quiet && s.setting !== null && NEWS_STEPS.has(s.id) ? quiet : s.id === 'sector' ? s.unknown && `incl. ${count(s.unknown)} supplier${s.unknown === 1 ? '' : 's'}` : [s.unknown && `incl. ${count(s.unknown)} ${gapWord(s)}`, s.unknownOut && `${count(s.unknownOut)} ${gapWord(s)} left out`].filter(Boolean).join(', ')) || ''
  const rowsOf = (picked: (s: Stage) => boolean) => stages.map((s, i) => {
    if (!picked(s)) return null
    const tested = STEPS.find((x) => x.id === s.id)
    const reached = i ? stages[i - 1].left : data.companies
    const choose = { data: here, all: data, market, picks, setPicks }
    return (
      <FunnelStep key={s.id} stage={s} kept={kept(s)} total={data.companies.length} open={at === s.id} onOpen={() => step(s.id)} step={tested} settings={settings} setSettings={setSettings} onRemove={tested?.group ? () => { setSettings(removeStep(settings, tested)); setAt(null) } : undefined}>
        {s.id === 'market' ? <><Markets reached={reached} market={market} pick={(next) => setSettings({ ...settings, market: next })} /><Facts rows={[['Home', 'The country a company is run from, not where its shares trade'],
            ['Listed', tradesIn(reached).map((t) => `${t.home ? `only in ${t.home}` : 'in the US'} ${count(t.n)}`).join(' · ')],
            ['Read', `Companies over $2bn: ${[`US-listed ${count(data.scope.total)}`, ...data.scope.home.flatMap((h) => (h.companies === null ? [] : [`${h.market} ${count(h.companies)}${h.reading ? ' so far' : ''}`]))].join(' · ')}`],
            ...missing.map((text): [string, string] => ['Missing', text])]} /></>
          : s.id === 'sector' ? <><Groups side="beneficiary" {...choose} /><Groups side="harmed" {...choose} /><Facts rows={[['Counts', `Every company of the row${market === null ? '' : ` ${inMarket(market)}`}, before the filters below. One company can be in two rows`]]} /></>
          : s.id === 'suppliers' ? (s.setting === null ? <p className="screen__measure">No supplier group for this theme</p> : <><Chain {...choose} /><Facts rows={[['Counts', 'Companies of the chosen sectors, before the filters below. One company can be on both sides']]} /></>)
          : s.id === 'link' ? <><Links reached={reached} groups={data.groups} picks={picks} settings={settings} setSettings={setSettings} /><Facts rows={[['Counts', 'Every company once, by its strongest link in the rows that are ticked'], ['A page', 'What one page says. It does not prove that the company gains or loses'], ['Gap', '“Not checked” means that nobody has looked yet. It says nothing about the company']]} /></>
          : tested && <StepPicture step={tested} reached={reached} settings={settings} setSettings={setSettings} data={data} />}
      </FunnelStep>
    )
  })
  const whom = (s: Stage) => s.id === 'market' || s.id === 'sector' || s.id === 'suppliers' || s.id === 'link'
  const choices = toAdd(settings)
  /** Its only source is closed, and nobody here has a number for it: there is nothing to filter. */
  const shut = ({ id, rule, level }: Step) => rule.source === NONE_NOW && !!level && !data.companies.some((c) => level.at(c) !== null || c.more?.old?.[id as MoreId])
  const impact = readImpact(data.impact)
  const funnel = (
    <>
      {theme.hype_cycle && (
        <div className={`screen__about${curve ? ' screen__about--open' : ''}`}>
          <button type="button" aria-expanded={curve} title="One answer for the whole theme, so it removes no company" onClick={() => setCurve(!curve)}><span>Adoption</span><b>{HYPE_PHASE_LABEL[theme.hype_cycle.phase]}</b><small>not a filter</small></button>
          {curve && <div className="screen__curve"><HypeMiniCurve hype={theme.hype_cycle} /></div>}
        </div>
      )}
      {impact && <ImpactHead impact={impact} companies={data.companies} />}
      <div className="screen__cols" aria-hidden><span>Filter</span><span>Keeps</span><span>Left</span><span>Removed</span></div>
      <ol className="screen__funnel" aria-label="Which companies">{rowsOf(whom)}</ol>
      <ol className="screen__funnel screen__funnel--tests" aria-label="Filters">{rowsOf((s) => !whom(s))}</ol>
      {choices.length > 0 && (
        <div className="screen__add">
          <button type="button" className="screen__addbtn" aria-expanded={adding} onClick={() => setAdding(!adding)}><span aria-hidden>{adding ? '−' : '+'}</span>Add a filter</button>
          {adding && <dl>{choices.map(({ group, steps }) => <div key={group}><dt>{group}</dt><dd>{steps.map((s) => <button key={s.id} type="button" disabled={shut(s)} title={shut(s) ? NONE_NOW : `${s.rule.measure}. ${noteOf(s, settings)}`} onClick={() => { setSettings(addStep(settings, s)); setAdding(false); setAt(s.id); setSide('left') }}>{s.label}</button>)}</dd></div>)}</dl>}
        </div>
      )}
    </>
  )
  const listHead = (
    <div className="screen__listhead">
      <h3 aria-live="polite">{count(rows.length)} {rows.length === 1 ? 'company' : 'companies'}{at && <span> {looking === 'dropped' ? (stage.id === 'market' ? 'in the other markets' : `removed by ${stage.label}`) : stage.id === 'market' ? (market === null ? 'in this theme' : inMarket(market)) : `left after ${stage.label}`}</span>}</h3>
      {!at && !needle && end.gaps.length > 0 && <p>{count(end.passed.length)} passed, {count(end.gaps.length)} not known</p>}
      {at && dropped.length > 0 && (
        <span className="screen__seg">
          <button type="button" aria-pressed={looking === 'left'} onClick={() => setSide('left')}>Left</button>
          <button type="button" aria-pressed={looking === 'dropped'} onClick={() => setSide('dropped')}>Removed</button>
        </span>
      )}
      {full && <>
        <input className="screen__search" type="search" placeholder="Search" aria-label="Search companies" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="btn" disabled={!rows.length} onClick={save}>Download</button>
      </>}
    </div>
  )
  // The narrow panel has room for what holds in every market. The open Market step names the markets.
  const scope = `Over $2bn${full ? `, ${['US-listed', ...markets].join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ''}`
  const visible = rows.slice(0, shown)
  // What is not known of any of them (news that was not read) is said once over the list, not on every row.
  const each = new Map(known.gaps.map((c) => [c, notKnown(c, settings, at)]))
  const common = known.gaps.length > 1 ? [...each.values()].reduce((a, b) => a.filter(({ step: s }) => b.some((x) => x.step === s))) : []
  const gapsOf = (c: ScreenCompany) => (each.get(c) ?? []).filter(({ step: s }) => !common.some((x) => x.step === s))
  const keptName = common.length ? `${KEPT} for all: ${common.map(({ step: s }) => s.label).join(', ')}` : KEPT
  const parts = known.gaps.length ? [{ name: at ? PASSED_SO_FAR : PASSED, rows: visible.slice(0, known.passed.length) }, { name: keptName, rows: visible.slice(known.passed.length) }].filter((p) => p.rows.length) : [{ name: null, rows: visible }]
  const none = <p className="screen__none">{needle ? 'No company matches the search.' : market !== null && !stages[0].left.length ? `No company ${inMarket(market)} for this theme.` : 'No company passes. Loosen a step.'}</p>
  const more = rows.length > shown && <button type="button" className="treader__more screen__more" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more of {count(rows.length)}</button>
  /** Its link to the theme in what is ticked now. None from an older engine, and then the page has no such tag. */
  const linked = hasLinks(data.companies)
  const tie = (c: ScreenCompany) => (linked ? linkNow(c, data.groups, picks) : null)
  const toggle = (row: string) => setOpenRow((now) => (now === row ? null : row))
  /** The theme's other companies by the name that is searched for, each with the filter that took it out. */
  const gone = needle && !at ? data.companies.flatMap((c) => { const by = `${c.name} ${c.ticker}`.toLowerCase().includes(needle) ? removedBy(stages, c) : null; return by ? [{ c, by }] : [] }) : []

  return (
    <aside className={`screen${full ? ' screen--full' : ''}`} aria-label="Screening" ref={panel} tabIndex={-1} data-holds-reload={at !== null || adding || openRow !== null || full || checking || undefined}>
      <header className="screen__head">
        <h2>Screening{full && <span> {theme.title}</span>}</h2>
        <span className="screen__scope">{scope}</span>
        <span className="screen__tools">
          {touched && !checking && <button type="button" className="screen__reset" onClick={reset}>Reset</button>}
          {!touched && undo && !checking && <button type="button" className="screen__reset" onClick={takeBack}>Undo reset</button>}
          <button type="button" className="screen__datebtn" aria-pressed={checking} title={data.scope.stopped ? (data.filings_end ? `Filings to ${dayMonth(data.filings_end)}` : undefined) : data.scope.newest ? `Read ${dayMonth(data.scope.newest)}${data.filings_end ? `, filings to ${dayMonth(data.filings_end)}` : ''}` : undefined} onClick={() => setChecking(!checking)}>Data{data.scope.newest && !data.scope.stopped && <span> {dayMonth(data.scope.newest)}</span>}</button>
          <button type="button" className="screen__icon" aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen (Esc)' : 'Full screen'} onClick={() => setFull(!full)}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path d={full ? 'M6.5 2.5v4h-4M9.5 13.5v-4h4' : 'M9.5 2.5h4v4M6.5 13.5h-4v-4'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {!full && <Close onClose={() => setOpen(false)} />}
        </span>
      </header>
      {stated.length > 0 && <p className="screen__stopped">{stated.join(' ')}</p>}
      {checking && <CompanySources swarmId={swarmId} />}
      {checking ? here.companies.length ? <ScreenData key={market ?? ''} companies={here.companies} /> : none : <div className="screen__body">
        <div className="screen__left">{funnel}</div>
        <div className="screen__right">
          {listHead}
          {!rows.length ? none : full
            ? <Table parts={parts} data={data} sources={sources} tie={linked ? tie : undefined} settings={settings} sort={sort} setSort={setSort} openRow={openRow} toggle={toggle} />
            : parts.map((p) => <Fragment key={p.name}>
              {p.name && <h4 className="screen__known">{p.name}</h4>}
              <ul className="screen__list" aria-label={p.name ?? undefined}>{p.rows.map((c) => <Row key={rowOf(c)} c={c} data={data} sources={sources} link={tie(c)} settings={settings} gaps={gapsOf(c)} open={openRow === rowOf(c)} toggle={toggle} />)}</ul>
            </Fragment>)}
          {more}
          {needle && !at && !rows.length && !gone.length && <p className="screen__none">It is not in this theme.</p>}
          {gone.length > 0 && (
            <div className="screen__gone">
              <h4>In this theme, but removed by a filter</h4>
              <ul>{gone.slice(0, PAGE).map(({ c, by }) => <li key={rowOf(c)}><span>{c.name} <small>{c.ticker}</small></span><button type="button" title={`Open ${by.label}`} onClick={() => { setAt(by.id); setSide('dropped') }}>{by.label}</button></li>)}</ul>
              {gone.length > PAGE && <small>and {count(gone.length - PAGE)} more</small>}
            </div>
          )}
        </div>
      </div>}
    </aside>
  )
}

/** One step: a switch, its name with the period under it, its level, the bar with how many are left, and what it
 *  removed. Everything in the row that changes the step does it there; a click anywhere else opens the step. The hatched
 *  ends of a bar are the companies kept only because there is no number for them. A step that is off is its name alone. */
function FunnelStep({ stage, kept, total, open, onOpen, step, settings, setSettings, onRemove, children }: {
  stage: Stage; kept: string; total: number; open: boolean; onOpen: () => void; step?: Step; settings: Settings; setSettings: (s: Settings) => void; onRemove?: () => void; children: React.ReactNode
}) {
  const n = stage.left.length
  const off = stage.setting === null
  const spoken = `${stage.label}, ${stage.note}, ${off ? 'off' : stage.setting}: ${n} left${stage.dropped ? `, ${stage.dropped} removed` : ''}${kept && `, ${kept}`}`
  return (
    <li className={`screen__step${open ? ' screen__step--open' : ''}${off ? ' screen__step--off' : ''}`}>
      <div className="screen__row">
        {onRemove ? <button type="button" className="screen__cross" aria-label={`Remove the filter ${stage.label}`} title="Remove the filter" onClick={onRemove}>×</button>
          : step ? <button type="button" className="screen__switch" role="switch" aria-checked={!off} aria-label={stage.label} title={off ? 'Switch on' : 'Switch off'} onClick={() => setSettings(setStep(settings, step.id, off))} /> : <span />}
        <button type="button" className="screen__name" aria-expanded={open} aria-label={spoken} onClick={onOpen}>{stage.label}<small title={stage.note}>{stage.note}{step?.id === 'moat' && settings.aiProof && !off && ', after AI'}</small></button>
        {off ? <span className="screen__value">Off</span> : step?.level ? <LevelBox step={step} settings={settings} setSettings={setSettings} onOpen={open ? undefined : onOpen} /> : <span className="screen__value">{stage.setting}</span>}
        {!off && <>
          <span className="screen__track">
            <span className="screen__bar" style={{ '--share': total ? n / total : 0, '--gap': (step || stage.id === 'link') && n ? stage.unknown / n : 0 } as CSSProperties} />
            <b>{count(n)}</b>
          </span>
          <span className="screen__drop">{stage.dropped ? `−${count(stage.dropped)}` : ''}</span>
          {kept && <small className="screen__kept">{kept}</small>}
        </>}
      </div>
      {open && children && <div className="screen__choices">{children}</div>}
    </li>
  )
}

/** The level, typed where it stands. The funnel follows every key. Enter is done and Escape puts back what was there.
 *  On a step that can be read both ways the sign turns round with a click. */
function LevelBox({ step, settings, setSettings, onOpen }: { step: Step; settings: Settings; setSettings: (s: Settings) => void; onOpen?: () => void }) {
  const { unit, lead, either } = step.level!
  const level = settings.levels[step.id]
  const sign = signOf(step, settings)
  const [typed, setTyped] = useState<string | null>(null)
  const before = useRef(settings)
  const text = typed ?? String(level)
  return (
    <span className="screen__level">
      {either ? <button type="button" aria-label={`${step.label}: ${sign === '≥' ? 'at least' : 'at most'}`} title={sign === '≥' ? 'At least. Click for at most' : 'At most. Click for at least'} onClick={() => setSettings(flipStep(settings, step))}>{sign}</button> : step.id !== 'monopoly' && <i>{sign}</i>}
      <label title={levelWords(step, level, sign)} onClick={onOpen}>
        {lead}
        <input type="text" inputMode="decimal" autoComplete="off" aria-label={`${step.label}, level`} value={text} style={{ width: `${Math.min(6, Math.max(1, text.length)) + 0.3}ch` }}
          onFocus={(e) => { before.current = settings; setTyped(String(level)); e.currentTarget.select() }}
          onChange={(e) => { setTyped(e.target.value); const next = readLevel(step, e.target.value); if (next !== null) setSettings(setStep(settings, step.id, true, next)) }}
          onBlur={() => setTyped(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'Escape') { e.preventDefault(); setSettings(before.current); e.currentTarget.blur() }
          }} />
        {unit}
      </label>
    </span>
  )
}

/** What stands behind a step, in as few words as it takes: one fact a line. */
const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="screen__facts">{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
/** What the archive held: how far back, how much, and its newest report. */
const newsRead = ({ state, days, reports, newest }: ScreenNewsRead) => (state === 'reading' || !newest ? NEWS_STATE[state === 'read' ? 'reading' : state]
  : `${state === 'read' ? '' : `${NEWS_STATE[state]}. `}${days} ${days === 1 ? 'day' : 'days'}, ${count(reports)} reports, the newest from ${new Date(newest).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`)
const NEWS_STEPS = new Set<StepId>(['governance', 'legal', 'guidance'])
/** Why the news leaves companies without an answer, with how many each reason has. */
function newsGaps(step: Step, reached: ScreenCompany[], news: ScreenNewsRead): string {
  if (step.id !== 'governance' && step.id !== 'legal') return ''
  const n = new Map<string, number>()
  for (const c of reached) { const why = newsGap(step.id === 'legal' ? c.legal : c.red_flags, c, news); if (why) n.set(why, (n.get(why) ?? 0) + 1) }
  return [...n].sort((a, b) => b[1] - a[1]).map(([why, n]) => `${why}: ${count(n)}`).join(' · ')
}
function RuleFacts({ step, reached, settings, news, home }: { step: Step; reached: ScreenCompany[]; settings: Settings; news: ScreenNewsRead; home: string[] }) {
  const { against, gap } = step.rule
  const from = sourcesOf(step, reached)
  const measure = wordsFor(step.rule.measure, step.rule.measuredAt, home)
  const source = wordsFor(step.rule.source, step.rule.home, home)
  const old = tooOld(step, reached)
  const gaps = old ? `Too old to use: ${count(old.n)}, ${old.accounts ? `oldest accounts to ${fullDay(old.day)}` : `read ${dayMonth(old.day)}`}` : newsGaps(step, reached, news)
  return <Facts rows={[
    ['Measures', <>{measure}{step.rule.how && <small>{step.rule.how}</small>}</>], ...(against ? [['Against', against] as [string, string]] : []), ['Keeps', step.level ? levelWords(step, settings.levels[step.id], signOf(step, settings)) : step.kinds!.pass],
    ['Source', <>{source}{from.map((f) => <small key={f.from}>{SOURCE_NAME[f.from]} {count(f.n)} · {spanWords(f, step)}</small>)}{NEWS_STEPS.has(step.id) && <small>{newsRead(news)}</small>}</>],
    ['Not known', <>{gap}{gaps && <small>{gaps}</small>}</>],
  ]} />
}

type StepProps = { step: Step; reached: ScreenCompany[]; settings: Settings; setSettings: (s: Settings) => void }
/** Companies with no number stay unless the reader leaves them out, which switches the step on. */
const flipUnknown = ({ step, settings, setSettings }: StepProps) => {
  const out = !settings.off.includes(step.id) && settings.knownOnly.includes(step.id)
  return { out, flip: () => setSettings({ ...setStep(settings, step.id, true), knownOnly: out ? settings.knownOnly.filter((x) => x !== step.id) : [...settings.knownOnly.filter((x) => x !== step.id), step.id] }) }
}

/** What an open step shows: the companies that reach it, drawn so that the choice is made on the picture. */
function StepPicture({ data, ...props }: StepProps & { data: Loaded }) {
  const { step, reached, settings, setSettings } = props
  const on = !settings.off.includes(step.id)
  const undercut = step.id === 'moat' ? undercutHere(step, reached, settings) : { n: 0, removes: 0 }
  const strict = on && settings.aiProof
  return (
    <>
      {step.level ? <Dial {...props} /> : <Kinds {...props} />}
      {step.id === 'moat' && (undercut.n > 0 || strict) && <>
        <button type="button" className="screen__tickline" aria-pressed={!strict} onClick={() => setSettings({ ...setStep(settings, 'moat', true), aiProof: !strict })}>
          <i className="screen__tick" aria-hidden>{strict ? '' : '✓'}</i>Undercut by AI<b>{count(undercut.n)}</b>
        </button>
        <Facts rows={[
          ['Means', `The sources say AI undercuts this kind of business. Not a finding on the company, and not a number`],
          ['Source', <>The investor sources of {data.undercut_by.map((u) => `“${u.theme}”`).join(' and ') || 'this board'}{data.undercut_by.length > 0 && <small>{data.undercut_by.flatMap((u) => u.rows).join(' · ')}</small>}</>],
          ['Counts', `${count(undercut.n)} of the ${count(reached.length)} that reach this filter, before its level`],
          ['Effect', strict ? `Not ticked: all ${count(undercut.n)} are removed, also the ${count(undercut.removes)} that ${levelWords(step, settings.levels.moat)} would keep` : `Ticked: the mark removes nobody. Untick it and ${count(undercut.removes)} more go, which ${levelWords(step, settings.levels.moat)} keeps now`],
        ]} />
      </>}
      <RuleFacts step={step} reached={reached} settings={settings} news={data.news} home={data.scope.home.flatMap((h) => (h.companies === null ? [] : [h.market]))} />
    </>
  )
}

/** A step on a number: a bar for every stretch of the scale, and the level as a handle that is dragged across them.
 *  The slider is the browser's own, laid invisibly over the picture, so the keyboard and touch work too. */
function Dial(props: StepProps) {
  const { step, reached, settings, setSettings } = props
  const { axis, min } = step.level!
  const { bars, losses, unknown } = useMemo(() => spread(step, reached, settings), [step, reached, settings])
  const [over, setOver] = useState<number | null>(null)
  const level = settings.levels[step.id]
  const shown = min === undefined ? bars : bars.slice(1) // nothing lies under a scale that starts at its lowest number
  const tallest = Math.max(1, ...shown.map((b) => b.stay + b.go))
  const x = (v: number) => (placeOn(axis, v) + (min === undefined ? 1 : 0)) / shown.length * 100
  const low = Math.max(axis.from, min ?? axis.from)
  const held = Math.min(axis.to, Math.max(low, level))
  // Where the scale runs by stops, the slider goes from stop to stop.
  const { stops } = axis
  const range = stops ? { min: 0, max: barsOf(axis), step: 1, value: Math.round(placeOn(axis, held)) } : { min: low, max: axis.to, step: axis.by, value: held }
  const none = flipUnknown(props)
  const bar = over === null ? null : shown[over]
  return (
    <div className={`screen__dial${settings.off.includes(step.id) ? ' screen__dial--off' : ''}`}>
      <p className="screen__measure">{count(reached.length)} {reached.length === 1 ? 'company reaches' : 'companies reach'} this filter{bar && <span>{barWords(step, bar)}<b>{count(bar.stay + bar.go)}</b></span>}</p>
      <div className="screen__plot" onPointerLeave={() => setOver(null)}
        onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); setOver(Math.min(shown.length - 1, Math.max(0, Math.floor((e.clientX - box.left) / box.width * shown.length)))) }}>
        {shown.map((b, i) => (
          <span key={i} className={`screen__bin${i === over ? ' screen__bin--over' : ''}`}>
            {b.go > 0 && <i className="screen__go" style={{ height: `${b.go / tallest * 100}%` }} />}{b.stay > 0 && <i className="screen__stay" style={{ height: `${b.stay / tallest * 100}%` }} />}
          </span>
        ))}
        <input type="range" aria-label={`${step.label}, ${noteOf(step, settings)}`} aria-valuetext={levelWords(step, level, signOf(step, settings))} {...range} style={{ left: `calc(${x(low)}% - 8px)`, width: `calc(${x(axis.to) - x(low)}% + 16px)` }}
          onChange={(e) => setSettings(setStep(settings, step.id, true, stops ? stops[Number(e.target.value)] : Number(e.target.value)))} />
        <span className="screen__handle" style={{ left: `${x(held)}%` }} aria-hidden />
      </div>
      <div className="screen__axis" aria-hidden>{axis.marks.map(([v, words]) => <span key={v} style={{ left: `${x(v)}%` }}>{words}</span>)}</div>
      {losses > 0 && <Tile place="loss" n={losses} label={settings.off.includes(step.id) ? 'Lose money' : 'Lose money, removed'} kept={settings.off.includes(step.id)} />}
      {unknown > 0 && <Tile place="none" n={unknown} label="Not known" kept={!none.out} onFlip={none.flip} />}
    </div>
  )
}

/** A group that stands beside the scale or takes its place. One that can be left out has a tick: ticked, it stays. One
 *  the rule decides on has none, so it does not look like a choice. */
function Tile({ n, label, kept, place, grow, onFlip }: { n: number; label: string; kept: boolean; place: 'loss' | 'none' | 'kind'; grow?: number; onFlip?: () => void }) {
  const inside = <>{onFlip && <i className="screen__tick" aria-hidden>{kept ? '✓' : ''}</i>}<b>{count(n)}</b><span>{label}</span></>
  const props = { className: `screen__tile screen__tile--${place}${kept ? '' : ' screen__tile--out'}${onFlip ? '' : ' screen__tile--fixed'}`, style: grow === undefined ? undefined : { flexGrow: grow } }
  return onFlip ? <button type="button" {...props} aria-pressed={kept} onClick={onFlip}>{inside}</button> : <span {...props}>{inside}</span>
}

/** A step with no scale: its companies in up to three groups, as wide as they are many. */
function Kinds(props: StepProps) {
  const { step, reached, settings, setSettings } = props
  const on = !settings.off.includes(step.id)
  const none = flipUnknown(props)
  const n = { pass: 0, fail: 0, unknown: 0 }
  for (const c of reached) n[verdictOf(step, c, settings)]++
  return (
    <>
      <p className="screen__measure">{count(reached.length)} {reached.length === 1 ? 'company reaches' : 'companies reach'} this filter</p>
      <div className="screen__kinds">
        <Tile place="kind" n={n.pass} label={step.kinds!.pass} kept grow={n.pass} />
        <Tile place="kind" n={n.fail} label={step.kinds!.fail} kept={!on} grow={n.fail} onFlip={() => setSettings(setStep(settings, step.id, !on))} />
        {n.unknown > 0 && <Tile place="none" n={n.unknown} label={step.kinds!.unknown} kept={!none.out} grow={n.unknown} onFlip={none.flip} />}
      </div>
    </>
  )
}

/** Which market the companies come from: one of them, or all. A bar for each, as long as it has companies. */
function Markets({ reached, market, pick }: { reached: ScreenCompany[]; market: string | null; pick: (market: string | null) => void }) {
  const listed = marketsIn(reached)
  // A market kept from another theme stays on show, also where this theme has nobody in it.
  const rows = [{ market: null, n: reached.length }, ...listed, ...(market === null || listed.some((m) => m.market === market) ? [] : [{ market, n: 0 }])]
  return (
    <ul className="screen__groups">
      {rows.map((r) => (
        <li key={r.market ?? ''}>
          <button type="button" className="screen__group" aria-pressed={r.market === market} onClick={() => pick(r.market)}>
            <i className="screen__tick screen__tick--one" aria-hidden /><span>{r.market ?? 'All markets'}</span>
            <span className="screen__size" aria-hidden><i style={{ width: `${r.n / Math.max(1, reached.length) * 100}%` }} /></span>
            <b>{count(r.n)}</b>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** The kinds of link the companies here have, each a bar as long as it has companies, ticked in or out one by one. */
function Links({ reached, groups, picks, settings, setSettings }: { reached: ScreenCompany[]; groups: ScreenGroup[]; picks: Picks; settings: Settings; setSettings: (s: Settings) => void }) {
  const n = new Map<LinkKind, number>()
  for (const c of reached) { const { kind } = linkNow(c, groups, picks); n.set(kind, (n.get(kind) ?? 0) + 1) }
  return (
    <ul className="screen__groups">
      {LINK_KINDS.map((kind) => {
        const on = !settings.linksOut.includes(kind)
        return (
          <li key={kind}>
            <button type="button" className="screen__group" aria-pressed={on} onClick={() => setSettings({ ...settings, linksOut: LINK_KINDS.filter((k) => (k === kind ? on : settings.linksOut.includes(k))) })}>
              <i className="screen__tick" aria-hidden>{on ? '✓' : ''}</i><span>{LINK_LABEL[kind]}</span>
              <span className="screen__size" aria-hidden><i style={{ width: `${(n.get(kind) ?? 0) / Math.max(1, reached.length) * 100}%` }} /></span>
              <b>{count(n.get(kind) ?? 0)}</b>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** `data`: the companies of the chosen market. `all`: of every market, which is what a choice is kept for. */
type PickProps = { data: Loaded; all: Loaded; market: string | null; picks: Picks; setPicks: (p: Picks) => void }
const SIDE_WORDS = { beneficiary: 'Likely to gain', harmed: 'Likely to lose', supplier: 'Supplier groups' } as const
const TICK = { true: '✓', mixed: '–', false: '' } as const
type Ticked = keyof typeof TICK
const ticked = (n: number, of: number): Ticked => (!n ? 'false' : n === of ? 'true' : 'mixed')
/** The groups of one side, each a bar as long as it has companies, ticked in or out one by one or all at once. A group
 *  that covers several industries opens on them, and they are ticked the same way. */
function Groups({ side, data, all, market, picks, setPicks }: PickProps & { side: ScreenGroup['side'] }) {
  const [open, setOpen] = useState<number | null>(null)
  const rows = useMemo(() => data.groups.flatMap((g, i) => {
    if (g.side !== side) return []
    const subs = subsectorsIn(data.companies, i)
    return [{ g, i, subs, n: subs.reduce((sum, s) => sum + s.n, 0), everywhere: subsectorsIn(all.companies, i).map((s) => s.industry) }]
  }), [data, all, side])
  if (!rows.length) return null
  const chosen = (i: number, industry: string) => picks.groups.includes(i) && !picks.out[i]?.includes(industry)
  /** Unticking a row removes only who is in no other one. */
  const elsewhere = (i: number, industry: string | null = null) => { const n = keptElsewhere(data.companies, data.groups, picks, i, industry); return n > 0 && <small>{count(n)} still in through another row</small> }
  const state = (r: typeof rows[number]) => ticked(r.subs.filter((s) => chosen(r.i, s.industry)).length, r.subs.length)
  const listed = rows.filter((r) => r.n)
  const states = listed.map(state)
  const whole: Ticked = states.every((s) => s === 'true') ? 'true' : states.every((s) => s === 'false') ? 'false' : 'mixed'
  const most = Math.max(1, ...data.groups.map((_, i) => data.companies.filter((c) => c.groups.includes(i)).length))
  const only = (r: typeof rows[number], industry: string | null) => <button type="button" className="screen__only" aria-label={`Only ${industry === null ? r.g.label : subsectorName(industry)}`} onClick={() => setPicks(pickOnly(data.groups, r.i, industry, r.everywhere))}>Only</button>
  return (
    <section className={`screen__side screen__side--${side}`}>
      <button type="button" className="screen__group screen__group--all" role="checkbox" aria-checked={listed.length ? whole : 'false'} disabled={!listed.length} onClick={() => setPicks(pickGroups(picks, listed.map((r) => r.i), whole !== 'true'))}>
        <i className="screen__tick" aria-hidden>{listed.length ? TICK[whole] : ''}</i><span>{side !== 'supplier' && <em aria-hidden>{SIDE_GLYPH[side]} </em>}{SIDE_WORDS[side]}</span>
      </button>
      <ul className="screen__groups">
        {rows.map((r) => {
          const { g, i, subs, n } = r
          const now = n ? state(r) : 'false'
          const several = subs.length > 1
          const inside = subs.filter((s) => chosen(i, s.industry)).length
          return (
            <li key={i}>
              <div className="screen__pick">
                <button type="button" className="screen__group" aria-pressed={now} disabled={!n} onClick={() => setPicks(pickGroups(picks, [i], now !== 'true'))}>
                  <i className="screen__tick" aria-hidden>{TICK[now]}</i>
                  <span>{g.label}{g.feeds && <small>Sells to {g.feeds}</small>}{g.not_known ? <small>{g.not_known}</small> : !n && <small>{g.none_listed ?? (market === null ? 'No company in our numbers' : `None ${inMarket(market)}`)}</small>}{now === 'false' && elsewhere(i)}</span>
                  <span className="screen__size" aria-hidden><i style={{ width: `${n / most * 100}%` }} /></span>
                  <b>{count(n)}</b>
                </button>
                {n > 0 && only(r, null)}
              </div>
              {several && <button type="button" className="screen__more-in" aria-expanded={open === i} aria-label={`Subsectors of ${g.label}`} onClick={() => setOpen(open === i ? null : i)}>{now === 'mixed' ? `${inside} of ${subs.length}` : subs.length} subsectors<span aria-hidden> {open === i ? '▾' : '▸'}</span></button>}
              {several && open === i && (
                <ul className="screen__groups screen__groups--in" aria-label={`Subsectors of ${g.label}`}>
                  {subs.map((s) => {
                    const on = chosen(i, s.industry)
                    return (
                      <li key={s.industry} className="screen__pick">
                        <button type="button" className="screen__group" aria-pressed={on} onClick={() => setPicks(pickSubsector(picks, i, s.industry, r.everywhere))}>
                          <i className="screen__tick" aria-hidden>{on ? '✓' : ''}</i><span>{subsectorName(s.industry)}{!on && elsewhere(i, s.industry)}</span>
                          <span className="screen__size" aria-hidden><i style={{ width: `${s.n / most * 100}%` }} /></span>
                          <b>{count(s.n)}</b>
                        </button>
                        {only(r, s.industry)}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The supply chain as it is: who supplies, and who is supplied. At least one end stays. */
function Chain(props: PickProps) {
  const { data, picks, setPicks } = props
  // Who is on each side is the funnel's own count, taken as if that side stood alone.
  const size = (chain: Picks['chain']) => { const both = runFunnel(props.data.companies, data.groups, { ...picks, chain }, freshSettings()); return both.find((s) => s.id === 'suppliers')!.left.length }
  const suppliers = picks.chain !== 'direct'; const direct = picks.chain !== 'suppliers'
  return (
    <>
      <div className="screen__kinds screen__kinds--chain">
        <Tile place="kind" n={size('suppliers')} label="Suppliers" kept={suppliers} onFlip={() => setPicks({ ...picks, chain: suppliers ? 'direct' : direct ? 'all' : 'suppliers' })} />
        <span aria-hidden>→</span>
        <Tile place="kind" n={size('direct')} label="Companies they supply" kept={direct} onFlip={() => setPicks({ ...picks, chain: direct ? 'suppliers' : 'all' })} />
      </div>
      {suppliers && <Groups side="supplier" {...props} />}
    </>
  )
}

const scoreWords = ({ passed, unknown, of }: ReturnType<typeof scorecard>) => `Passes ${passed} of the ${of} filters in the list, on or off${unknown ? `. ${unknown} not known` : ''}`
const Marks = ({ c, settings }: { c: ScreenCompany; settings: Settings }) => {
  const card = scorecard(c, settings)
  return (
    <span className="screen__marks" role="img" aria-label={scoreWords(card)}>
      {card.marks.map(({ step, verdict }) => <i key={step.id} className={`screen__mark screen__mark--${verdict}`} title={`${step.label}: ${step.show(c) ?? 'not known'}`} />)}
    </span>
  )
}
const Score = ({ c, settings }: { c: ScreenCompany; settings: Settings }) => {
  const card = scorecard(c, settings)
  return <span className="screen__score" title={scoreWords(card)}><b>{card.passed}</b>/{card.of}{card.unknown > 0 && <small>{card.unknown} not known</small>}</span>
}

const LinkTag = ({ kind }: { kind: LinkKind }) => <span className={`screen__link screen__link--${kind}`}>{LINK_LABEL[kind]}</span>

/** Which filters a company stays in without having passed them. The hatch means here what it means on a bar of the funnel. */
const Gaps = ({ gaps }: { gaps: ReturnType<typeof notKnown> }) => (
  <span className="screen__gaps" title={`Kept, not passed: ${gaps.map(({ step, apart }) => `${step.label} (${apart ? 'two sources disagree' : step.kinds ? 'no news to go by' : 'no number'})`).join(', ')}`}>Not known: {gaps.map(({ step }) => step.label).join(', ')}</span>
)

function Row({ c, data, sources, link, settings, gaps, open, toggle }: { c: ScreenCompany; data: Loaded; sources: Sources; link: ScreenLink | null; settings: Settings; gaps: ReturnType<typeof notKnown>; open: boolean; toggle: (row: string) => void }) {
  return (
    <li className={`screen__co${open ? ' screen__co--open' : ''}`}>
      <button type="button" className="screen__cobtn" aria-expanded={open} onClick={() => toggle(rowOf(c))}>
        <span className="screen__cotop"><span className="screen__coname">{c.name}</span>{link && <LinkTag kind={link.kind} />}</span>
        <Score c={c} settings={settings} />
        <span className="screen__cometa">{c.ticker}{c.market_cap_musd !== null && ` · ${money(c.market_cap_musd)}`}{c.industry && ` · ${c.industry}`}{!c.covered && ' · outside our numbers'}</span>
        <Marks c={c} settings={settings} />
        {gaps.length > 0 && <Gaps gaps={gaps} />}
      </button>
      {open && <Detail c={c} data={data} sources={sources} settings={settings} />}
    </li>
  )
}

const Headlines = ({ news }: { news: ScreenNews[] }) => news.map((n) => <a key={n.url} className="screen__news" href={n.url} target="_blank" rel="noreferrer">{NEWS_SIGN[n.direction] && <i className={`screen__dir screen__dir--${n.direction}`} aria-label={NEWS_SIGN[n.direction]![1]}>{NEWS_SIGN[n.direction]![0]}</i>}{n.headline} <span>{n.source}, {dayMonth(n.reported_at)}</span></a>)
/** What ties the company to a row: the evidence, whose claim it is and how old, and what it does not show. */
const Why = ({ reason: { text, claim, url, gap, also } }: { reason: Reason }) => (
  <>
    <p>{text}</p>
    {(claim || url) && <p className="screen__claim">{claim}{url && <> <a className="screen__source" href={url} target="_blank" rel="noreferrer">Open the page ↗</a></>}</p>}
    {gap && <p className="screen__claim">Does not show: {gap}</p>}
    {also && <Why reason={also} />}
  </>
)
/** Every row of the theme the company is in. Rows with the same reason share it, so it is said once. */
function Places({ c, data, sources }: { c: ScreenCompany; data: Loaded; sources: Sources }) {
  const tag = (i: number) => <><span aria-hidden>{SIDE_GLYPH[data.groups[i].side]}</span> {data.groups[i].label}</>
  if (!hasLinks(data.companies)) return <ul className="screen__where">{c.groups.map((i) => <li key={i} className={`screen__tag screen__tag--${data.groups[i].side}`}>{tag(i)}</li>)}</ul>
  const reasons = new Map<string, { link: ScreenLink; places: number[] }>()
  for (const i of c.groups) { const link = linkIn(c, i); const key = JSON.stringify(link); reasons.set(key, { link, places: [...reasons.get(key)?.places ?? [], i] }) }
  return (
    <ul className="screen__why" aria-label="Link to the theme">
      {[...reasons].map(([key, { link, places }]) => (
        <li key={key}>
          <div className="screen__where">{places.map((i) => <span key={i} className={`screen__tag screen__tag--${data.groups[i].side}`}>{tag(i)}</span>)}<LinkTag kind={link.kind} /></div>
          <Why reason={reasonFor(link, sourceNames(link.source_refs ?? [], sources))} />
        </li>
      ))}
    </ul>
  )
}
function Detail({ c, data, sources, settings }: { c: ScreenCompany; data: Loaded; sources: Sources; settings: Settings }) {
  const research = useOpenResearch()(c.ticker)
  const google = googleFinance(c)
  const price = sharePrice(c)
  const impact = readImpact(data.impact)
  return (
    <div className="screen__detail">
      {price && <p className="screen__price"><b>{price.price}</b> <span className="screen__from">{price.source}</span>{price.other && <> <span className="screen__differs">{price.other}</span></>}</p>}
      <div className="screen__links">
        {google && <a className="btn" href={google} target="_blank" rel="noreferrer">Google Finance ↗</a>}
        {research && <button type="button" className="btn" onClick={research}>Open research ▸</button>}
      </div>
      <Places c={c} data={data} sources={sources} />
      {impact && <ImpactCard impact={impact} c={c} />}
      <dl className="screen__answers">
        {answersFor(c, settings, data.news).map((a) => ({ ...a, sign: a.mixed && a.verdict !== 'fail' ? 'mixed' as const : a.verdict })).map((a) => (
          <div key={a.id}>
            <dt><i className={`screen__sign screen__sign--${a.sign}`} aria-label={MARK[a.sign].word}>{MARK[a.sign].glyph}</i>{a.label}</dt>
            <dd>
              {a.text}{a.links?.map((l) => <Fragment key={l.label}> <a className="screen__source" href={l.url} target="_blank" rel="noreferrer">{l.label} ↗</a></Fragment>)}{a.source && <> <span className="screen__from">{a.source}</span></>}
              {a.second && <div>{a.second.text} <span className="screen__from">{a.second.source}</span></div>}
              {a.news && <Headlines news={a.news} />}
              {a.aside && <><small className="screen__apart">{a.aside.label}</small><Headlines news={a.aside.news} /></>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** The way a column is usually read: best first. */
const LOW_FIRST = new Set<SortKey>(['monopoly', 'valuation', 'peers', 'governance', 'legal', 'discovered', 'debt', 'short', 'funds'])

function Table({ parts, data, sources, tie, settings, sort, setSort, openRow, toggle }: {
  parts: { name: string | null; rows: ScreenCompany[] }[]; data: Loaded; sources: Sources; tie?: (c: ScreenCompany) => ScreenLink | null; settings: Settings; sort: { key: SortKey; down: boolean }; setSort: (s: { key: SortKey; down: boolean }) => void; openRow: string | null; toggle: (row: string) => void
}) {
  // The market value has a column of its own, also where it is a filter.
  const shown = stepsOf(settings).filter((s) => s.id !== 'size')
  const columns = shown.length + (tie ? 4 : 3)
  const head = (key: SortKey, label: string, note?: string) => (
    <th key={key} scope="col" className={key === 'link' ? 'screen__linkhead' : undefined} aria-sort={sort.key === key ? (sort.down ? 'descending' : 'ascending') : undefined} title={note}>
      <button type="button" onClick={() => setSort({ key, down: sort.key === key ? !sort.down : !LOW_FIRST.has(key) })}>{label}<span aria-hidden>{sort.key === key ? (sort.down ? ' ↓' : ' ↑') : ''}</span></button>
    </th>
  )
  return (
    <div className="screen__tablewrap">
      <table className="screen__table">
        <thead><tr>
          <th scope="col">Company</th>{tie && head('link', 'Link to the theme')}{head('fits', 'Fits')}{head('size', 'Market value')}
          {shown.map((s) => head(s.id, s.label, `${noteOf(s, settings)}: ${levelWords(s, settings.levels[s.id], s.level && signOf(s, settings))}`))}
        </tr></thead>
        {parts.map((p) => <tbody key={p.name}>
          {p.name && <tr className="screen__tknown"><th scope="rowgroup" colSpan={columns}><span>{p.name}</span></th></tr>}
          {p.rows.map((c) => {
            const open = openRow === rowOf(c)
            return [
              <tr key={rowOf(c)} className={open ? 'screen__tr--open' : undefined} onClick={() => toggle(rowOf(c))}>
                <th scope="row"><button type="button" aria-expanded={open} onClick={(e) => { e.stopPropagation(); toggle(rowOf(c)) }}>{c.name}</button><small>{c.ticker}{c.industry && ` · ${c.industry}`}</small></th>
                {tie && <td className="screen__linkcell"><LinkTag kind={tie(c)!.kind} /></td>}
                <td><Score c={c} settings={settings} /></td>
                <td>{c.market_cap_musd === null ? '–' : money(c.market_cap_musd)}</td>
                {scorecard(c, settings).marks.filter(({ step }) => step.id !== 'size').map(({ step, verdict }) => <td key={step.id}><span className={`screen__cell screen__cell--${verdict}`}>{step.show(c) ?? '–'}<span className="smap__sr"> {MARK[verdict].word}</span></span></td>)}
              </tr>,
              open && <tr key={`${rowOf(c)} more`} className="screen__trmore"><td colSpan={columns}><Detail c={c} data={data} sources={sources} settings={settings} /></td></tr>,
            ]
          })}
        </tbody>)}
      </table>
    </div>
  )
}
