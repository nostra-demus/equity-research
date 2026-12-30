// The Screening panel (ui/web/DESIGN.md §10b): beside an open theme, every listed company in it, run through the
// investor's own framework as a funnel. Each step says how many are left and how many it dropped. A click on a
// step opens its choices and lists the companies left there. Full screen puts the funnel beside a sortable table.
//
// The panel starts no run and rates nothing. The numbers are the server's; the steps and the counting are
// lib/themeScreen.ts. A company is never dropped because a number is missing, unless the reader asks for that.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { api } from '../../lib/api'
import { useOpenResearch } from '../../lib/useOpenResearch'
import {
  STEPS, answersFor, freshPicks, freshSettings, levelWords, money, readSettings, runFunnel, scorecard, sortCompanies, toCsv,
  type Picks, type Settings, type SortKey, type Stage, type Step, type Verdict,
} from '../../lib/themeScreen'
import type { ScreenCompany, ScreenGroup, ThemeScreenRead } from '../../../../shared/theme-screen'
import { HYPE_PHASE_LABEL, type InvestorTheme } from '../../../../shared/theme-board'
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
/** Below this width the panel would cover the theme, so it starts closed there. */
const ROOMY = '(min-width: 1320px)'

const store = {
  read(key: string): unknown { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } },
  write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode: the choice lasts until the page closes */ } },
}
/** Sector choices are kept by the row's own words: a refreshed board may put the same row in another place. */
function savedPicks(key: string, groups: ScreenGroup[]): Picks {
  const v = store.read(key) as { off?: unknown; on?: unknown; chain?: unknown } | null
  const fresh = freshPicks(groups)
  if (!v) return fresh
  const has = (list: unknown, g: ScreenGroup) => Array.isArray(list) && list.includes(`${g.side}:${g.label}`)
  return {
    groups: groups.flatMap((g, i) => (has(v.on, g) || !has(v.off, g) && fresh.groups.includes(i) ? [i] : [])),
    chain: v.chain === 'direct' || v.chain === 'suppliers' ? v.chain : 'all',
  }
}
const keepPicks = (key: string, groups: ScreenGroup[], picks: Picks) => {
  const name = (i: number) => `${groups[i].side}:${groups[i].label}`
  const all = groups.map((_, i) => i)
  store.write(key, { on: all.filter((i) => picks.groups.includes(i)).map(name), off: all.filter((i) => !picks.groups.includes(i)).map(name), chain: picks.chain })
}

const MARK: Record<Verdict, { glyph: string; word: string }> = { pass: { glyph: '✓', word: 'passes' }, fail: { glyph: '✕', word: 'fails' }, unknown: { glyph: '–', word: 'not known' } }
const SIDE_GLYPH = { beneficiary: '▲', harmed: '▼', supplier: '◆' } as const
const dayMonth = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
/** Two exchanges can use one ticker for two companies (RIL in Mumbai and in New York), so a row is both. */
const rowOf = (c: ScreenCompany) => `${c.ticker} ${c.name}`
const count = (n: number) => n.toLocaleString('en-US')

export function ScreenPanel({ swarmId, theme }: { swarmId: string; theme: InvestorTheme }) {
  const [open, setOpenState] = useState(() => { const v = store.read('screening.open'); return typeof v === 'boolean' ? v && matchMedia(ROOMY).matches : matchMedia(ROOMY).matches })
  const [full, setFull] = useState(false)
  const [read, setRead] = useState<{ theme: string; value: ThemeScreenRead } | null>(null)
  const [failed, setFailed] = useState(false)
  const [absent, setAbsent] = useState(false)
  const setOpen = (next: boolean) => { setOpenState(next); store.write('screening.open', next); if (!next) setFull(false) }

  const load = useCallback(async (): Promise<ThemeScreenRead | null> => api.themeScreen(swarmId, theme.theme_id), [swarmId, theme.theme_id])
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let gapWait = FIRST_GAP_MS
    let had = false
    const again = (ms: number) => { timer = setTimeout(() => void ask(), ms) }
    const ask = async () => {
      try {
        const next = await load()
        if (!alive) return
        setFailed(false); setAbsent(next === null)
        if (next) setRead({ theme: theme.theme_id, value: next })
        had = next?.state === 'ok'
        if (next?.state === 'loading') again(RETRY_MS)
        else if (next?.state === 'unavailable') again(60_000)
        else if (next?.state === 'ok') {
          const gap = next.filings_end === null || next.news_days === null
          again(gap ? gapWait : REFRESH_MS)
          if (gap) gapWait = Math.min(gapWait * 2, REFRESH_MS)
        }
      } catch {
        if (!alive) return
        // The numbers on screen carry their date, so a missed refresh leaves them there and is tried again.
        if (had) again(REFRESH_MS); else setFailed(true)
      }
    }
    setFailed(false)
    void ask()
    return () => { alive = false; clearTimeout(timer) }
  }, [load, theme.theme_id, attempt])

  // An engine without this theme's companies: no panel, not an empty one.
  if (absent || read?.theme === theme.theme_id && read.value.state === 'unmapped') return null
  const value = read?.theme === theme.theme_id ? read.value : null
  // The choices hold places in the sector list, so a refreshed board with other sectors starts from the kept ones.
  if (value?.state === 'ok') return <Screen key={`${theme.theme_id} ${value.groups.map((g) => `${g.side}:${g.label}`).join('|')}`} swarmId={swarmId} theme={theme} data={value} open={open} full={full} setOpen={setOpen} setFull={setFull} />
  if (!open) return <Tab label="Screening" onOpen={() => setOpen(true)} />
  const broken = failed || value?.state === 'invalid'
  return (
    <aside className="screen" aria-label="Screening">
      <header className="screen__head"><h2>Screening</h2><span className="screen__tools"><Close onClose={() => setOpen(false)} /></span></header>
      {value?.state === 'unavailable' ? (
        <div className="screen__notice" role="status">
          <p>No company numbers yet.{value.retry_at ? ` Next try at ${new Date(value.retry_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : ''}</p>
        </div>
      ) : broken ? (
        <div className="screen__notice" role="alert">
          <p>The companies could not be loaded.</p>
          <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      ) : (
        <div className="screen__wait" role="status" aria-label="Loading the companies">{[100, 82, 70, 58, 46, 38, 30].map((w) => <span key={w} style={{ width: `${w}%` }} />)}</div>
      )}
    </aside>
  )
}

function Tab({ label, left, onOpen }: { label: string; left?: number; onOpen: () => void }) {
  return (
    <button type="button" className="screentab" onClick={onOpen} aria-label={left === undefined ? `Open ${label}` : `Open ${label}, ${left} left`}>
      <span>{label}</span>{left !== undefined && <b>{count(left)}</b>}
    </button>
  )
}
const Close = ({ onClose }: { onClose: () => void }) => (
  <button type="button" className="screen__icon" aria-label="Hide the panel" title="Hide" onClick={onClose}>
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </button>
)

function Screen({ swarmId, theme, data, open, full, setOpen, setFull }: {
  swarmId: string; theme: InvestorTheme; data: Loaded; open: boolean; full: boolean; setOpen: (v: boolean) => void; setFull: (v: boolean) => void
}) {
  const settingsKey = `screening.framework.${swarmId}`
  const picksKey = `screening.sectors.${swarmId}.${theme.theme_id}`
  const [settings, setSettingsState] = useState<Settings>(() => readSettings(store.read(settingsKey)))
  const [picks, setPicksState] = useState<Picks>(() => savedPicks(picksKey, data.groups))
  const [at, setAt] = useState<Stage['id'] | null>(null)
  const [side, setSide] = useState<'left' | 'dropped'>('left')
  const [shown, setShown] = useState(PAGE)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'fits', down: true })
  const [query, setQuery] = useState('')
  const panel = useRef<HTMLElement>(null)

  const setSettings = (next: Settings) => { setSettingsState(next); store.write(settingsKey, next) }
  const setPicks = (next: Picks) => { setPicksState(next); keepPicks(picksKey, data.groups, next) }
  const reset = () => { setSettings(freshSettings()); setPicks(freshPicks(data.groups)); setAt(null); setSide('left') }

  const stages = useMemo(() => runFunnel(data.companies, data.groups, picks, settings), [data, picks, settings])
  const last = stages[stages.length - 1]
  const index = at ? stages.findIndex((s) => s.id === at) : stages.length - 1
  const stage = stages[index] ?? last
  const before = stages[index - 1]
  const dropped = useMemo(() => {
    if (!before) return []
    const kept = new Set(stage.left)
    return before.left.filter((c) => !kept.has(c))
  }, [before, stage])
  const looking = side === 'dropped' && at && dropped.length ? 'dropped' : 'left'
  const wanted = looking === 'dropped' ? dropped : stage.left
  const sorted = useMemo(() => sortCompanies(wanted, settings, sort.key, sort.down), [wanted, settings, sort])
  const needle = full ? query.trim().toLowerCase() : ''
  const rows = needle ? sorted.filter((c) => `${c.name} ${c.ticker} ${c.industry ?? ''}`.toLowerCase().includes(needle)) : sorted

  useEffect(() => { setShown(PAGE) }, [at, side, picks, settings, needle])
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setFull(false) }
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [full, setFull])

  if (!open) return <Tab label="Screening" left={last.left.length} onOpen={() => setOpen(true)} />

  const step = (id: Stage['id']) => { setAt((now) => (now === id ? null : id)); setSide('left'); setOpenRow(null) }
  const touched = JSON.stringify(settings) !== JSON.stringify(freshSettings()) || JSON.stringify(picks) !== JSON.stringify(freshPicks(data.groups))
  const save = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(rows, data.groups, settings)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = `${theme.theme_id}-screen.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const funnel = (
    <ol className="screen__funnel" aria-label="Screening steps">
      {stages.map((s) => {
        const picked = at === s.id
        return (
          <FunnelStep key={s.id} stage={s} total={data.companies.length} open={picked} onOpen={() => step(s.id)}>
            {s.id === 'sector' ? <SectorChoices data={data} picks={picks} setPicks={setPicks} />
              : s.id === 'suppliers' ? <SupplierChoices data={data} picks={picks} setPicks={setPicks} />
              : s.id === 'all' ? null
              : <LevelChoices step={STEPS.find((x) => x.id === s.id)!} stage={s} settings={settings} setSettings={setSettings} />}
          </FunnelStep>
        )
      }).flatMap((node, i) => (stages[i].id === 'moat' && theme.hype_cycle ? [node, (
        <li key="adoption" className="screen__step">
          <div className="screen__row screen__row--fact">
            <span className="screen__point" aria-hidden>2</span><span className="screen__name">Adoption</span>
            <span className="screen__fact">{HYPE_PHASE_LABEL[theme.hype_cycle.phase]}</span>
          </div>
        </li>
      )] : [node]))}
    </ol>
  )
  const listHead = (
    <div className="screen__listhead">
      <h3 aria-live="polite">{count(rows.length)} {rows.length === 1 ? 'company' : 'companies'}{at && <span> {looking === 'dropped' ? 'dropped at' : 'left after'} {stage.label}</span>}</h3>
      {at && dropped.length > 0 && (
        <span className="screen__seg">
          <button type="button" aria-pressed={looking === 'left'} onClick={() => setSide('left')}>Left</button>
          <button type="button" aria-pressed={looking === 'dropped'} onClick={() => setSide('dropped')}>Dropped</button>
        </span>
      )}
      {full && <>
        <input className="screen__search" type="search" placeholder="Search" aria-label="Search companies" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="btn" disabled={!rows.length} onClick={save}>Download</button>
      </>}
    </div>
  )
  const visible = rows.slice(0, shown)
  const none = <p className="screen__none">{needle ? 'No company matches the search.' : 'No company passes. Loosen a step.'}</p>
  const more = rows.length > shown && <button type="button" className="treader__more screen__more" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more of {count(rows.length)}</button>
  const toggle = (row: string) => setOpenRow((now) => (now === row ? null : row))

  return (
    <aside className={`screen${full ? ' screen--full' : ''}`} aria-label="Screening" ref={panel} tabIndex={-1} data-holds-reload={at !== null || openRow !== null || full || undefined}>
      <header className="screen__head">
        <h2>Screening{full && <span> {theme.title}</span>}</h2>
        <span className="screen__scope" title={data.scope.newest ? `Prices and accounts of ${dayMonth(data.scope.newest)}${data.filings_end ? `, order book and plant from filings to ${dayMonth(data.filings_end)}` : ''}` : undefined}>US-listed, over $2bn{data.scope.newest ? ` · ${dayMonth(data.scope.newest)}` : ''}</span>
        <span className="screen__tools">
          {touched && <button type="button" className="screen__reset" onClick={reset}>Reset</button>}
          <button type="button" className="screen__icon" aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen (Esc)' : 'Full screen'} onClick={() => setFull(!full)}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path d={full ? 'M6.5 2.5v4h-4M9.5 13.5v-4h4' : 'M9.5 2.5h4v4M6.5 13.5h-4v-4'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {!full && <Close onClose={() => setOpen(false)} />}
        </span>
      </header>
      <div className="screen__body">
        <div className="screen__left">{funnel}</div>
        <div className="screen__right">
          {listHead}
          {!rows.length ? none : full
            ? <Table rows={visible} data={data} settings={settings} sort={sort} setSort={setSort} openRow={openRow} toggle={toggle} />
            : <ul className="screen__list">{visible.map((c) => <Row key={rowOf(c)} c={c} data={data} settings={settings} open={openRow === rowOf(c)} toggle={toggle} />)}</ul>}
          {more}
        </div>
      </div>
    </aside>
  )
}

/** One step: its name and setting, the bar in the middle, and what it dropped. The hatched ends of a bar are the
 *  companies kept only because there is no number for them. */
function FunnelStep({ stage, total, open, onOpen, children }: { stage: Stage; total: number; open: boolean; onOpen: () => void; children: React.ReactNode }) {
  const n = stage.left.length
  const off = stage.id !== 'all' && stage.setting === null
  const spoken = `${stage.label}, ${off ? 'off' : stage.setting ?? 'everyone'}: ${n} left${stage.dropped ? `, ${stage.dropped} dropped` : ''}${stage.unknown ? `, ${stage.unknown} without a number` : ''}`
  return (
    <li className={`screen__step${open ? ' screen__step--open' : ''}${off ? ' screen__step--off' : ''}`}>
      <button type="button" className="screen__row" aria-expanded={open} aria-label={spoken} title={stage.unknown ? `${stage.unknown} of ${n} have no number and are kept` : undefined} onClick={onOpen}>
        <span className="screen__point">{stage.point !== null && stage.point < 13 ? stage.point : ''}</span>
        <span className="screen__name">{stage.label}<small>{off ? 'Off' : stage.setting}</small></span>
        <span className="screen__track">
          <span className="screen__bar" style={{ '--share': total ? n / total : 0, '--gap': n ? stage.unknown / n : 0 } as CSSProperties} />
          {!off && <b>{count(n)}</b>}
        </span>
        <span className="screen__drop">{stage.dropped ? `−${count(stage.dropped)}` : ''}</span>
      </button>
      {open && children && <div className="screen__choices">{children}</div>}
    </li>
  )
}

function LevelChoices({ step, stage, settings, setSettings }: { step: Step; stage: Stage; settings: Settings; setSettings: (s: Settings) => void }) {
  const level = settings.levels[step.id]
  const set = (value: number | null) => setSettings({ ...settings, levels: { ...settings.levels, [step.id]: value } })
  const only = settings.knownOnly.includes(step.id)
  const own = level !== null && level !== undefined && !step.choices.some((c) => c.value === level)
  return (
    <>
      <p className="screen__measure">{step.measure}</p>
      <div className="screen__chips" role="group" aria-label={step.measure}>
        <button type="button" className="screen__chip" aria-pressed={level === null} onClick={() => set(null)}>Off</button>
        {step.choices.map((c) => <button key={c.value} type="button" className="screen__chip" aria-pressed={level === c.value} onClick={() => set(c.value)}>{c.label}</button>)}
        {step.choices.length > 1 && (
          <input key={own ? 'own' : 'pick'} className="screen__own" type="number" inputMode="decimal" placeholder="Other" aria-label={`${step.measure}, your own level`} defaultValue={own ? level! : ''}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v !== '' && Number.isFinite(Number(v)) && Number(v) !== level) set(Number(v)) }} />
        )}
      </div>
      {step.id === 'moat' && (
        <div className="screen__chips"><button type="button" className="screen__chip" aria-pressed={settings.aiProof} onClick={() => setSettings({ ...settings, aiProof: !settings.aiProof })}>Leave out what AI undercuts</button></div>
      )}
      {level !== null && (only || stage.unknown > 0) && (
        <div className="screen__chips">
          <button type="button" className="screen__chip" aria-pressed={only} onClick={() => setSettings({ ...settings, knownOnly: only ? settings.knownOnly.filter((x) => x !== step.id) : [...settings.knownOnly, step.id] })}>
            {only ? 'Only with a number' : `Leave out ${count(stage.unknown)} with no number`}
          </button>
        </div>
      )}
    </>
  )
}

function GroupToggles({ data, picks, setPicks, supplier }: { data: Loaded; picks: Picks; setPicks: (p: Picks) => void; supplier: boolean }) {
  const sizes = useMemo(() => data.groups.map((_, i) => data.companies.filter((c) => c.groups.includes(i)).length), [data])
  const rows = data.groups.map((g, i) => ({ g, i })).filter(({ g }) => (g.side === 'supplier') === supplier)
  return (
    <ul className="screen__groups">
      {rows.map(({ g, i }) => {
        const on = picks.groups.includes(i)
        return (
          <li key={i}>
            <button type="button" className={`screen__group screen__group--${g.side}`} aria-pressed={on} disabled={!sizes[i]} onClick={() => setPicks({ ...picks, groups: on ? picks.groups.filter((x) => x !== i) : [...picks.groups, i].sort((a, b) => a - b) })}>
              <i aria-hidden>{on && sizes[i] ? '✓' : ''}</i>
              <span>{g.label}{g.feeds && <small>Sells to {g.feeds}</small>}{!sizes[i] && <small>{g.none_listed ?? 'No US-listed company over $2bn'}</small>}</span>
              {!supplier && <em title={g.side === 'harmed' ? 'Likely to lose' : 'Likely to gain'}>{SIDE_GLYPH[g.side]}</em>}
              <b>{count(sizes[i])}</b>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
const SectorChoices = (props: { data: Loaded; picks: Picks; setPicks: (p: Picks) => void }) => <GroupToggles {...props} supplier={false} />
function SupplierChoices(props: { data: Loaded; picks: Picks; setPicks: (p: Picks) => void }) {
  const { data, picks, setPicks } = props
  if (!data.groups.some((g) => g.side === 'supplier')) return <p className="screen__measure">No supplier group for this theme</p>
  const options: [Picks['chain'], string][] = [['all', 'Included'], ['direct', 'Left out'], ['suppliers', 'Only suppliers']]
  return (
    <>
      <div className="screen__chips" role="group" aria-label="Second-order suppliers">{options.map(([id, label]) => <button key={id} type="button" className="screen__chip" aria-pressed={picks.chain === id} onClick={() => setPicks({ ...picks, chain: id })}>{label}</button>)}</div>
      {picks.chain !== 'direct' && <GroupToggles {...props} supplier />}
    </>
  )
}

const Marks = ({ c, settings }: { c: ScreenCompany; settings: Settings }) => {
  const card = scorecard(c, settings)
  return (
    <span className="screen__marks" role="img" aria-label={`Passes ${card.passed} of ${card.known} points we have a number for`}>
      {card.marks.map(({ step, verdict }) => <i key={step.id} className={`screen__mark screen__mark--${verdict}`} title={`${step.label}: ${step.show(c) ?? 'no number'}`} />)}
    </span>
  )
}
const Score = ({ c, settings }: { c: ScreenCompany; settings: Settings }) => {
  const card = scorecard(c, settings)
  return <span className="screen__score" title={`Passes ${card.passed} of the ${card.known} points we have a number for`}><b>{card.passed}</b>/{card.known}</span>
}

function Row({ c, data, settings, open, toggle }: { c: ScreenCompany; data: Loaded; settings: Settings; open: boolean; toggle: (row: string) => void }) {
  return (
    <li className={`screen__co${open ? ' screen__co--open' : ''}`}>
      <button type="button" className="screen__cobtn" aria-expanded={open} onClick={() => toggle(rowOf(c))}>
        <span className="screen__coname">{c.name}</span>
        <Score c={c} settings={settings} />
        <span className="screen__cometa">{c.ticker}{c.market_cap_musd !== null && ` · ${money(c.market_cap_musd)}`}{c.industry && ` · ${c.industry}`}{!c.covered && ' · outside our numbers'}</span>
        <Marks c={c} settings={settings} />
      </button>
      {open && <Detail c={c} data={data} settings={settings} />}
    </li>
  )
}

function Detail({ c, data, settings }: { c: ScreenCompany; data: Loaded; settings: Settings }) {
  const research = useOpenResearch()(c.ticker)
  return (
    <div className="screen__detail">
      <ul className="screen__where">{c.groups.map((i) => <li key={i} className={`screen__tag screen__tag--${data.groups[i].side}`}><span aria-hidden>{SIDE_GLYPH[data.groups[i].side]}</span> {data.groups[i].label}</li>)}</ul>
      <dl className="screen__answers">
        {answersFor(c, settings, data.news_days).map((a) => (
          <div key={a.point}>
            <dt><i className={`screen__sign screen__sign--${a.verdict}`} aria-label={MARK[a.verdict].word}>{MARK[a.verdict].glyph}</i>{a.label}</dt>
            <dd>
              {a.text}{a.link && <> <a href={a.link.url} target="_blank" rel="noreferrer">{a.link.label} ↗</a></>}
              {a.news?.map((n) => <a key={n.url} className="screen__news" href={n.url} target="_blank" rel="noreferrer">{n.headline} <span>{n.source}, {dayMonth(n.reported_at)}</span></a>)}
            </dd>
          </div>
        ))}
      </dl>
      {research && <button type="button" className="treader__research" onClick={research}>Open research on {c.ticker} ▸</button>}
    </div>
  )
}

/** The way a column is usually read: best first. */
const LOW_FIRST = new Set<SortKey>(['monopoly', 'valuation', 'peers', 'governance', 'discovered'])

function Table({ rows, data, settings, sort, setSort, openRow, toggle }: {
  rows: ScreenCompany[]; data: Loaded; settings: Settings; sort: { key: SortKey; down: boolean }; setSort: (s: { key: SortKey; down: boolean }) => void; openRow: string | null; toggle: (row: string) => void
}) {
  const head = (key: SortKey, label: string, note?: string) => (
    <th key={key} scope="col" aria-sort={sort.key === key ? (sort.down ? 'descending' : 'ascending') : undefined} title={note}>
      <button type="button" onClick={() => setSort({ key, down: sort.key === key ? !sort.down : !LOW_FIRST.has(key) })}>{label}<span aria-hidden>{sort.key === key ? (sort.down ? ' ↓' : ' ↑') : ''}</span></button>
    </th>
  )
  return (
    <div className="screen__tablewrap">
      <table className="screen__table">
        <thead><tr>
          <th scope="col">Company</th>{head('fits', 'Fits')}{head('size', 'Size', 'Market value')}
          {STEPS.map((s) => head(s.id, s.label, `${s.measure}: ${levelWords(s, settings.levels[s.id] ?? s.usual)}`))}
        </tr></thead>
        <tbody>
          {rows.map((c) => {
            const open = openRow === rowOf(c)
            return [
              <tr key={rowOf(c)} className={open ? 'screen__tr--open' : undefined} onClick={() => toggle(rowOf(c))}>
                <th scope="row"><button type="button" aria-expanded={open} onClick={(e) => { e.stopPropagation(); toggle(rowOf(c)) }}>{c.name}</button><small>{c.ticker}{c.industry && ` · ${c.industry}`}</small></th>
                <td><Score c={c} settings={settings} /></td>
                <td>{c.market_cap_musd === null ? '–' : money(c.market_cap_musd)}</td>
                {scorecard(c, settings).marks.map(({ step, verdict }) => <td key={step.id}><span className={`screen__cell screen__cell--${verdict}`}>{step.show(c) ?? '–'}<span className="smap__sr"> {MARK[verdict].word}</span></span></td>)}
              </tr>,
              open && <tr key={`${rowOf(c)} more`} className="screen__trmore"><td colSpan={STEPS.length + 3}><Detail c={c} data={data} settings={settings} /></td></tr>,
            ]
          })}
        </tbody>
      </table>
    </div>
  )
}
