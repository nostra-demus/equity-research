import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { fmtAgo } from '../lib/format'
import { previewProviderLaunch, providerLabel, selectedProviderProfile, type RunProvider } from '../lib/provider'
import { costTile, planRows, priceLine, planWarning, providerNotice, providerStateText, timeTile, type EstimateTile } from '../lib/runPopup'
import { api } from '../lib/api'
import type { LaunchPreflight, Usage } from '../lib/types'

// The parts every run popup is made of: who runs it, what it will cost and take, and how full the plan is.
// One set for new runs, re-runs, modules and continued runs, so no way of starting a run says less.

const PROVIDERS: RunProvider[] = ['claude', 'codex']
const SLOW_CHECK_MS = 45_000

export function RunPopup({ title, sub, onClose, children, footer }: {
  title: string
  sub?: ReactNode
  onClose: () => void
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="scrim" onClick={onClose}>
      <motion.div
        className="modal runpop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-popup-title"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}
      >
        <div className="modal__head">
          <div className="modal__title" id="run-popup-title">{title}</div>
          {sub && <div className="modal__sub">{sub}</div>}
        </div>
        <div className="runpop__body">{children}</div>
        <div className="runpop__foot">{footer}</div>
      </motion.div>
    </div>
  )
}

/** Who runs it. Both choices and their models show at once; the check that they can run goes on beside them. */
export function RunChoice({ provider, profileKey, disabled = false, onProvider, onProfile }: {
  provider: RunProvider
  profileKey?: string
  disabled?: boolean
  onProvider: (provider: RunProvider) => void
  onProfile: (profileKey: string) => void
}) {
  const providers = useStore((s) => s.providers)
  const readyProvider = useStore((s) => s.readyProvider)
  const [slow, setSlow] = useState(false)
  const status = providers[provider]
  const waiting = providerNotice(provider, providers)?.tone === 'wait'
  useEffect(() => {
    setSlow(false)
    if (!waiting) return
    const timer = setTimeout(() => setSlow(true), SLOW_CHECK_MS)
    return () => clearTimeout(timer)
  }, [provider, waiting])
  const notice = providerNotice(provider, providers, slow)
  const other = PROVIDERS.find((choice) => choice !== provider)!
  const selected = selectedProviderProfile(status, profileKey)
  return (
    <div className="runchoice">
      <div className="runchoice__who" role="radiogroup" aria-label="Run with">
        {PROVIDERS.map((choice) => {
          const state = providerStateText(choice, providers)
          return (
            <button
              key={choice}
              type="button"
              role="radio"
              aria-checked={provider === choice}
              aria-label={providerLabel(choice)}
              className="runchoice__provider"
              disabled={disabled}
              onClick={() => onProvider(choice)}
            >
              <b>{providerLabel(choice)}</b>
              <small className={`runchoice__state runchoice__state--${state.tone}`}>{state.text}</small>
            </button>
          )
        })}
      </div>
      {status.profiles && (
        <div className="runchoice__models" role="radiogroup" aria-label="Model">
          {status.profiles.map((profile) => (
            <button
              key={profile.key}
              type="button"
              role="radio"
              aria-checked={selected?.key === profile.key}
              aria-label={profile.label}
              className="runchoice__model"
              disabled={disabled}
              onClick={() => onProfile(profile.key)}
            >
              <span className="runchoice__mark" aria-hidden />
              <span><b>{profile.label}</b><small>{profile.description}</small></span>
            </button>
          ))}
        </div>
      )}
      {notice && (
        <div className={`runnotice runnotice--${notice.tone}`} role="status">
          <span>{notice.text}</span>
          {(notice.again || notice.other) && !disabled && (
            <span className="runnotice__do">
              {notice.again && <button type="button" onClick={() => readyProvider(provider, true)}>Check again</button>}
              {notice.other && <button type="button" onClick={() => onProvider(other)}>Use {providerLabel(other)}</button>}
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
  return (
    <div className="runest" aria-busy={pricing}>
      {tiles.map(([name, tile]) => (
        <div key={name} className="runest__tile">
          <span className="runpop__k">{name}</span>
          {pricing ? <span className="runest__wait" aria-label="Working it out" /> : (
            <>
              <b className={tile.known ? undefined : 'runest__unknown'}>{tile.value}</b>
              <small>{tile.note}</small>
            </>
          )}
        </div>
      ))}
    </div>
  )
}

/** What past runs of this kind cost and took on the model that is selected now, in a few words. */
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
          <div className="usagebar" role="meter" aria-label={row.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.percent ?? 100}>
            <div className={`usagebar__fill${row.full || (row.percent ?? 100) >= 90 ? ' planuse__fill--full' : ''}`} style={{ width: `${row.percent ?? 100}%` }} />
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
