import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { fmtAgo } from '../lib/format'
import { previewProviderLaunch, providerLabel, RUN_PROVIDER_ORDER, selectedProviderProfile, type RunProvider } from '../lib/provider'
import { costTile, planRows, priceLine, planWarning, providerNotice, timeTile, type EstimateTile } from '../lib/runPopup'
import { api } from '../lib/api'
import type { LaunchPreflight, Usage } from '../lib/types'

// The parts every run popup is made of: who runs it, what it will cost and take, and how full the plan is.
// One set for new runs, re-runs, modules and continued runs, on the desktop and on the phone, so no way of
// starting a run says less. Styled by styles/run-parts.css, which both load.

const SLOW_CHECK_MS = 45_000

/** What runs it. Nobody chooses: the app takes the first provider that can run and its newest model
 * (lib/provider.ts, pickRunProvider). This says what that is, and speaks up only when a run cannot start. */
export function RunWith({ provider, profileKey, disabled = false }: {
  provider: RunProvider
  profileKey?: string
  disabled?: boolean
}) {
  const providers = useStore((s) => s.providers)
  const readyProvider = useStore((s) => s.readyProvider)
  const [slow, setSlow] = useState(false)
  const waiting = providerNotice(provider, providers)?.tone === 'wait'
  useEffect(() => {
    setSlow(false)
    if (!waiting) return
    const timer = setTimeout(() => setSlow(true), SLOW_CHECK_MS)
    return () => clearTimeout(timer)
  }, [provider, waiting])
  const notice = providerNotice(provider, providers, slow)
  const model = selectedProviderProfile(providers[provider], profileKey)?.label
  return (
    <div className="runwith">
      <div className="runwith__line">
        <span className="runpop__k">Runs on</span>
        <b>{providerLabel(provider)}</b>
        {model && <span>{model}</span>}
      </div>
      {notice && (
        <div className={`runnotice runnotice--${notice.tone}`} role="status">
          <span>{notice.text}</span>
          {notice.again && !disabled && (
            <span className="runnotice__do">
              {/* Every provider is asked again: the run goes to whichever answers that it can run. */}
              <button type="button" onClick={() => RUN_PROVIDER_ORDER.forEach((each) => readyProvider(each, true))}>Check again</button>
            </span>
          )}
          {notice.detail && <details><summary>Details</summary>{notice.detail}</details>}
        </div>
      )}
    </div>
  )
}

/** What this run will cost and take, each with what the number rests on. */
export function RunEstimate({ provider, preflight, pricing = false }: { provider: RunProvider; preflight?: LaunchPreflight; pricing?: boolean }) {
  const usage = usePlanUsage(provider)
  const tiles: Array<[string, EstimateTile]> = [['Cost', costTile(preflight, usage)], ['Time', timeTile(preflight)]]
  // Both numbers nearly always rest on the same runs: say that once, under them.
  const shared = !pricing && tiles[0][1].basis === tiles[1][1].basis ? tiles[0][1].basis : ''
  return (
    <div className="runest" aria-busy={pricing}>
      {tiles.map(([name, tile]) => (
        <div key={name} className="runest__tile">
          <span className="runpop__k">{name}</span>
          {pricing ? <span className="runest__wait" aria-label="Working it out" /> : (
            <>
              <b className={tile.known ? undefined : 'runest__unknown'}>{tile.value}</b>
              {tile.note && <small>{tile.note}</small>}
              {!shared && tile.basis && <small>{tile.basis}</small>}
            </>
          )}
        </div>
      ))}
      {shared && <small className="runest__basis">{shared}</small>}
    </div>
  )
}

/** What past runs of this kind cost and took on the model that runs now, in a few words. */
export function useRunPrice(kind: 'signal' | 'sweep', wanted = true): string {
  const provider = useStore((s) => s.runProvider)
  const profileKey = useStore((s) => s.runProfileKeys[provider])
  const providers = useStore((s) => s.providers)
  const staticMode = useStore((s) => s.staticMode)
  const [price, setPrice] = useState('')
  const known = providers.catalogState === 'valid' && !!selectedProviderProfile(providers[provider], profileKey)
  useEffect(() => {
    const execution = wanted && known && !staticMode
      ? previewProviderLaunch(providers[provider], providers.catalogState, profileKey) : null
    if (!execution) return setPrice('')
    let current = true
    api.estimate(kind, '', execution).then((preflight) => { if (current) setPrice(priceLine(preflight)) }, () => { if (current) setPrice('') })
    return () => { current = false }
  }, [kind, wanted, known, provider, profileKey, staticMode])
  return price
}

function usePlanUsage(provider: RunProvider): Usage | null {
  const credit = useStore((s) => s.credit)
  const usage = useStore((s) => s.providers[provider].usage)
  return usage ?? (provider === 'claude' ? credit : null)
}

/** How full the plan is. A plan that shares no percentage says so instead of showing an empty bar. */
export function PlanUsage({ provider, profileKey }: { provider: RunProvider; profileKey?: string }) {
  const usage = usePlanUsage(provider)
  const reading = useStore((s) => s.usageReading[provider])
  const readPlanUsage = useStore((s) => s.readPlanUsage)
  const providers = useStore((s) => s.providers)
  const rows = planRows(usage, selectedProviderProfile(providers[provider], profileKey)?.label)
  // A provider that cannot run has already said why. "No usage" under it would be a second alarm for one cause.
  if (!rows.length && providerNotice(provider, providers)?.tone === 'bad') return null
  const warning = planWarning(usage)
  const old = usage?.checkedAt && Date.now() - usage.checkedAt > 5 * 60_000 ? fmtAgo(usage.checkedAt) : ''
  return (
    <div className="planuse">
      <div className="planuse__head">
        <span className="runpop__k">{provider === 'codex' ? 'ChatGPT' : 'Claude'} plan</span>
        {rows.length > 0 && old && <small>{reading ? 'Updating…' : `As of ${old}`}</small>}
      </div>
      {rows.map((row) => (
        <div key={row.key} className="planuse__row">
          <span>{row.label}</span>
          <span>{row.percent === null ? 'Used up' : `${row.percent}% used`}{row.reset && ` · resets ${row.reset}`}</span>
          <div className="planuse__bar" role="meter" aria-label={row.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.percent ?? 100}>
            <div className={`planuse__fill${row.full || (row.percent ?? 100) >= 90 ? ' planuse__fill--full' : ''}`} style={{ width: `${row.percent ?? 100}%` }} />
          </div>
        </div>
      ))}
      {!rows.length && (
        <div className="planuse__none">
          {usage?.checked && !warning ? `Within your plan’s limits. ${providerLabel(provider)} didn’t share the exact percentage.`
            : reading ? 'Reading how much of your plan is used…'
              : !warning && <>Couldn’t read your plan usage just now. <button type="button" onClick={() => void readPlanUsage(provider)}>Try again</button></>}
        </div>
      )}
      {warning && <div className="planuse__warn">{warning}</div>}
    </div>
  )
}
