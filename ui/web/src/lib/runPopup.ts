import type { EstimateBasis, LaunchPreflight, Usage } from './types'
import { providerLabel, providerSaidNo, providerUsagePercentText, RUN_PROVIDER_ORDER, type ProvidersRead, type RunProvider } from './provider'

// The words and numbers of every run popup, kept apart from the components so they can be tested. A person
// reads this right before spending money: a missing number is said to be missing, never filled in.

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

export function moneyText([low, high]: [number, number]): string {
  const dollars = (value: number) => `$${value < 10 && value % 1 ? value.toFixed(2) : Math.round(value)}`
  return dollars(low) === dollars(high) ? `About ${dollars(high)}` : `${dollars(low)} – ${dollars(high)}`
}

export function minutesText([low, high]: [number, number]): string {
  if (high < 90) return low === high ? `About ${high} min` : `${low} – ${high} min`
  const hours = (minutes: number) => Math.max(0.5, Math.round(minutes / 30) / 2)
  return hours(low) === hours(high) ? `About ${plural(hours(high), 'hour')}` : `${hours(low)} – ${plural(hours(high), 'hour')}`
}

/** What the number rests on, said next to it. */
export function basisText(basis: EstimateBasis): string {
  const kind = basis.scope === 'same' ? 'past' : 'other'
  const runs = basis.runs === 1 ? `just 1 ${kind} run` : `${basis.runs === 2 ? 'only ' : ''}${basis.runs} ${kind} runs`
  const model = basis.model === 'same' ? ''
    : basis.modelLabel ? ` on ${basis.modelLabel}, an older model` : ' on older models'
  return basis.scope === 'same' ? `From ${runs}${model}.` : `Rough guess from ${runs}${model}.`
}

export interface EstimateTile {
  value: string
  note: string
  /** What the number rests on. Empty when it rests on nothing that has to be said. */
  basis: string
  known: boolean
}

export function costTile(preflight: LaunchPreflight | undefined, usage: Usage | null | undefined): EstimateTile {
  if (preflight?.provider === 'codex') {
    return { value: 'In your plan', note: 'Uses your ChatGPT plan. Codex gives no price per run.', basis: '', known: true }
  }
  const basis = preflight?.estimateEvidence?.cost
  if (!preflight || !basis || !(preflight.estCostUsdRange[1] > 0)) return unknownTile(preflight)
  // Only a Claude plan reports limits, so a plan reading is the proof that this is not billed by the dollar.
  const note = usage?.checked ? 'List price. It counts toward your Claude plan.' : 'Claude’s list price.'
  return { value: moneyText(preflight.estCostUsdRange), note, basis: basisText(basis), known: true }
}

export function timeTile(preflight: LaunchPreflight | undefined): EstimateTile {
  const basis = preflight?.estimateEvidence?.time
  if (!preflight || !basis || !(preflight.estMinutesRange[1] > 0)) return unknownTile(preflight)
  return { value: minutesText(preflight.estMinutesRange), note: '', basis: basisText(basis), known: true }
}

const unknownTile = (preflight: LaunchPreflight | undefined): EstimateTile => ({
  value: 'Not known yet',
  note: preflight ? `No run like this has finished on ${providerLabel(preflight.provider ?? 'claude')} yet.` : 'The estimate could not be read.',
  basis: '',
  known: false,
})

/** The same two numbers in one line, for a button with no room for tiles. Empty when nothing is known. */
export function priceLine(preflight: LaunchPreflight | undefined): string {
  if (!preflight) return ''
  const cost = preflight.provider === 'codex' ? { known: true, value: 'uses your ChatGPT plan' } : costTile(preflight, null)
  return [cost, timeTile(preflight)].filter((tile) => tile.known).map((tile) => tile.value.replace(/^About/, 'about')).join(', ')
}

export interface PlanRow { key: string; label: string; percent: number | null; reset: string; full: boolean }

/** "in 45 min", "in 5 hours", "in 3 days". */
function untilText(resetsAt: number | undefined, now: number): string {
  const minutes = resetsAt ? Math.ceil((resetsAt * 1000 - now) / 60_000) : 0
  if (minutes <= 0) return ''
  if (minutes < 60) return `in ${minutes} min`
  return minutes < 48 * 60 ? `in ${plural(Math.round(minutes / 60), 'hour')}` : `in ${plural(Math.round(minutes / 1440), 'day')}`
}

const PLAN_WIDE = ['five_hour', 'seven_day']

function windowLabel(key: string): string {
  if (key === 'five_hour') return '5-hour limit'
  if (key === 'seven_day') return 'Weekly limit'
  const model = key.startsWith('seven_day_') ? key.split('_').pop()! : ''
  return model ? `Weekly limit, ${model[0].toUpperCase()}${model.slice(1)} only` : 'Plan limit'
}

/** The limits this run can actually hit: the plan's own, plus the one for the chosen model if there is one. */
export function planRows(usage: Usage | null | undefined, modelLabel = '', now = Date.now()): PlanRow[] {
  if (!usage?.checked) return []
  const rank = (key: string) => PLAN_WIDE.includes(key) ? PLAN_WIDE.indexOf(key) : PLAN_WIDE.length
  const windows = Object.entries(usage.windows ?? {}).filter(([key]) => !key.startsWith('named_')
    && (!key.startsWith('seven_day_') || modelLabel.toLowerCase().includes(key.split('_').pop()!)))
  if (!windows.length && usage.utilization !== undefined) windows.push([usage.rateLimitType ?? 'plan', usage])
  return windows.sort(([left], [right]) => rank(left) - rank(right)).flatMap(([key, window]) => {
    const text = providerUsagePercentText(window.utilization)
    const full = window.status === 'rejected' || window.status === 'blocked'
    if (text === null && !full) return []
    return [{ key, label: windowLabel(key), percent: text === null ? null : parseInt(text, 10), reset: untilText(window.resetsAt, now), full }]
  })
}

/** One line when the plan is full. The run may still be started: it is the person's call, made knowingly. */
export function planWarning(usage: Usage | null | undefined, now = Date.now()): string | null {
  if (!usage?.checked || usage.ok) return null
  const reset = untilText(usage.resetsAt, now)
  return `This plan’s limit is used up${reset ? ` and opens again ${reset}` : ''}. A run started now would stop or wait until then.`
}

export interface RunNotice {
  tone: 'wait' | 'bad'
  text: string
  /** The computer's own words, for whoever looks after it. */
  detail?: string
  again?: boolean
}

/** Why a run cannot start yet, and the way forward. Null when it can.
 * The app has already moved to another provider if one can run, so a refusal shown here means that none can:
 * the text says so, and the details carry each provider's own reason. */
export function providerNotice(provider: RunProvider, providers: ProvidersRead, slow = false): RunNotice | null {
  const name = providerLabel(provider)
  const status = providers[provider]
  if (providers.catalogState === 'fallback') return { tone: 'wait', text: 'The app is finishing an update. Try again in a minute.' }
  if (status.checking || (providers.catalogState === 'valid' && !status.checked)) {
    return { tone: 'wait', text: slow ? `Still checking that ${name} can run. This is taking longer than usual.` : `Checking that ${name} can run.` }
  }
  if (providers.catalogState !== 'valid') return { tone: 'bad', text: 'The list of models could not be read just now.', again: true }
  if (status.enabled && status.available && status.status !== 'unknown') return null
  // Only a provider that is switched on and has answered "no" is named beside this one.
  const alsoOut = RUN_PROVIDER_ORDER.filter((other) => other !== provider && providers[other].enabled && providerSaidNo(providers[other]))
  const either = alsoOut.map((other) => ` ${providerLabel(other)} can’t run either.`).join('')
  const detail = [provider, ...alsoOut]
    .map((each) => [each, providers[each].reason?.trim()] as const)
    .filter(([, reason]) => reason)
    .map(([each, reason]) => (alsoOut.length ? `${providerLabel(each)}: ${reason}` : reason))
    .join(' ') || undefined
  if (!status.enabled) return { tone: 'bad', text: `${name} is switched off on the computer that runs this app.${either}`, detail: alsoOut.length ? detail : undefined, again: alsoOut.length > 0 }
  if (status.status === 'unknown') return { tone: 'bad', text: `Couldn’t check ${name} just now.${either}`, detail, again: true }
  // The server names the exact command that signs in, or passes on the CLI's own "Not logged in".
  if (/`(codex login|claude auth login)`|not logged in/i.test(status.reason ?? '')) {
    return { tone: 'bad', text: `${name} is signed out. It has to be signed in again on the computer that runs this app.${either}`, detail, again: true }
  }
  return { tone: 'bad', text: `${name} can’t run right now.${either}`, detail, again: true }
}
