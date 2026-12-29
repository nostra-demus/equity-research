// The run-first empty state — desktop parity (ChatPanel's !present branch), phone-shaped:
//   flow swarm  → hint only (orbs run inside the gauntlet; there is no per-module launch)
//   run scope   → hint pointing at the desktop's Run full (the full pipeline stays desktop-only)
//   module      → the SAME confirmation and paid launch as the desktop button: who runs it, what it costs, how
//                 full the plan is, then POST /api/launch. Nothing is spent before the second tap.
import { useEffect, useRef, useState } from 'react'
import { PlanUsage, RunChoice, RunEstimate } from '../../components/RunParts'
import { api } from '../../lib/api'
import { freezeProviderLaunch, launchProviderReceiptMatches, previewProviderLaunch, providerLabel, selectedProviderProfile } from '../../lib/provider'
import { isLaunchHealthBlocked, useStore } from '../../lib/store'
import type { LaunchPreflight } from '../../lib/types'
import { Sheet } from '../sheets/Sheet'

const titleize = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export function RunFirst({ swarm, subject, scope, module, isFlow, staticMode }: {
  swarm: string
  subject: string
  scope: 'run' | 'module' | 'orb'
  module?: string
  isFlow: boolean
  staticMode: boolean
}) {
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState(false)
  const health = useStore((s) => s.health)
  const provider = useStore((s) => s.runProvider)
  const readyProvider = useStore((s) => s.readyProvider)
  const problem = isLaunchHealthBlocked(health)
    ? health === 'updating' ? 'The app is updating. You can start runs again when it finishes.' : 'The app can’t start runs right now.'
    : null

  return (
    <div className="mrunfirst">
      <div className="mrunfirst__h">This {scope === 'run' ? 'run' : scope} hasn’t been produced yet</div>
      <p>Chat answers only from output the engine has already written. Run it first, then come back to ask about it.</p>
      {isFlow ? (
        <p className="mrunfirst__hint">This part of the signal hasn’t finished yet — it runs as part of the gauntlet. Come back once it completes.</p>
      ) : scope === 'run' ? (
        <p className="mrunfirst__hint">Running the whole pipeline is a desktop action — use <b>Run full ▸</b> there, then ask here.</p>
      ) : (
        <>
          <button className="mrunfirst__btn" disabled={staticMode || started || !!problem} onClick={() => { setOpen(true); readyProvider(provider) }}>
            {started ? 'Running' : `Run ${titleize(module || '')} ▸`}
          </button>
          {(problem || started) && <p className="mrunfirst__hint">{problem || 'Started. You can ask about it here when it finishes.'}</p>}
          {module && open && (
            <RunSheet swarm={swarm} subject={subject} module={module} onClose={() => setOpen(false)} onStarted={() => { setOpen(false); setStarted(true) }} />
          )}
        </>
      )}
    </div>
  )
}

function RunSheet({ swarm, subject, module, onClose, onStarted }: {
  swarm: string
  subject: string
  module: string
  onClose: () => void
  onStarted: () => void
}) {
  const provider = useStore((s) => s.runProvider)
  const providers = useStore((s) => s.providers)
  const savedKey = useStore((s) => s.runProfileKeys[provider])
  const setProvider = useStore((s) => s.setRunProvider)
  const setProfile = useStore((s) => s.setRunProfile)
  const readyProvider = useStore((s) => s.readyProvider)
  const profileKey = selectedProviderProfile(providers[provider], savedKey)?.key
  const [price, setPrice] = useState<{ key: string; preflight?: LaunchPreflight } | null>(null)
  const [starting, setStarting] = useState(false)
  const [problem, setProblem] = useState('')
  const target = swarm === 'research' ? undefined : swarm
  const selection = freezeProviderLaunch(providers[provider], providers.catalogState, profileKey)
  // Set in the same tick as the tap: two quick taps must never become two paid runs.
  const sent = useRef(false)

  useEffect(() => {
    const execution = profileKey ? previewProviderLaunch(providers[provider], providers.catalogState, profileKey) : null
    if (!execution || !profileKey) return
    let current = true
    const show = (preflight?: LaunchPreflight) => { if (current) setPrice({ key: profileKey, preflight }) }
    api.estimate('module', subject, execution, module, undefined, target).then(show, () => show())
    return () => { current = false }
  }, [providers.catalogState, provider, profileKey, subject, module, target])

  const launch = async () => {
    if (!selection || sent.current) return
    sent.current = true
    setStarting(true)
    setProblem('')
    try {
      const out = await api.launch({ selection, kind: 'module', ticker: subject, module, swarm: target })
      if (!launchProviderReceiptMatches(out, selection, providers.catalogState)) {
        throw new Error(`The app did not confirm that ${providerLabel(provider)} is running this. Check Activity before you try again.`)
      }
      useStore.getState().openActivity()
      void useStore.getState().refreshActiveRuns()
      onStarted()
    } catch (e: any) {
      setProblem(String(e?.message || e) || 'Could not start the run.')
      setStarting(false)
      sent.current = false
    }
  }

  const name = titleize(module)
  return (
    <Sheet open onClose={onClose} label={`Run ${name} on ${subject}`}>
      <div className="mrun__body">
        <div className="mrun__title">Run {name} on {subject}</div>
        <RunChoice provider={provider} profileKey={profileKey} disabled={starting} onProvider={(next) => { setProvider(next); readyProvider(next) }} onProfile={(key) => setProfile(provider, key)} />
        <RunEstimate provider={provider} preflight={price?.preflight} pricing={!!profileKey && price?.key !== profileKey} />
        <PlanUsage provider={provider} profileKey={profileKey} />
      </div>
      <div className="mrun__foot">
        {problem && <p className="mrun__problem" role="alert">{problem}</p>}
        <button className="mrunfirst__btn" disabled={!selection || starting} onClick={() => void launch()}>
          {starting ? 'Starting…' : providers[provider].checking ? 'Checking…' : `Run ${name}`}
        </button>
      </div>
    </Sheet>
  )
}
