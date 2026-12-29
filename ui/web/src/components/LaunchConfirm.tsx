import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { cascadeLabel } from '../lib/cascade'
import { moduleRunConfirmation } from '../lib/moduleRun'
import { requiresTypedSubjectConfirmation, typedSubjectConfirmationMatches } from '../lib/launchExperience'
import { Spin } from './Spin'
import { RunPopup } from './RunPopup'
import { PlanUsage, RunChoice, RunEstimate } from './RunParts'
import { providerLaunchBlockedReason, providerNeedsCheck } from '../lib/provider'

export function LaunchConfirm() {
  const lc = useStore((s) => s.launchConfirm)
  const confirmModule = useStore((s) => s.confirmModule)
  const confirmFull = useStore((s) => s.confirmFull)
  const confirmRerun = useStore((s) => s.confirmRerun)
  const cancel = useStore((s) => s.cancelLaunch)
  const providers = useStore((s) => s.providers)
  const changeProvider = useStore((s) => s.changeLaunchProvider)
  const changeProfile = useStore((s) => s.changeLaunchProfile)
  const launchPending = useStore((s) => s.launchPending)
  const health = useStore((s) => s.health)
  const [typed, setTyped] = useState('')
  useEffect(() => {
    // A typed spend confirmation belongs to one exact provider/profile price. Re-pricing the modal must
    // require a fresh acknowledgement even when the ticker itself did not change.
    setTyped('')
  }, [lc?.selection.provider, lc?.selection.expectedProfileKey, lc?.selection.model, lc?.selection.reasoningLevel])
  if (!lc) return null
  const subject = lc.selection.subject
  const { provider, expectedProfileKey: profileKey } = lc.selection
  // the confirm was clicked and the server hasn't acked yet — the popup stays up, its button spins
  const starting = lc.kind === 'module'
    ? launchPending?.ticker === subject && !!launchPending && `${launchPending.key}:`.startsWith(`module:${lc.module}:`)
    : launchPending?.key === 'confirm'
  const queueing = health === 'updating' && lc.kind === 'full'
  // A full run always needs typed-subject confirmation, independent of provider and of a potentially
  // stale/malformed estimate. Compare with the frozen launch subject, never mutable stage selection.
  const needsTyped = requiresTypedSubjectConfirmation(lc.kind)
  const checking = providers.catalogState === 'valid' && providers[provider].checking && providerNeedsCheck(providers[provider])
  const closed = starting || !!providerLaunchBlockedReason(providers[provider], providers.catalogState)
    || (lc.kind !== 'module' && !!lc.pricing) || (needsTyped && !typedSubjectConfirmationMatches(typed, subject))
  const confirm = lc.kind === 'module' ? confirmModule : lc.kind === 'rerun' ? confirmRerun : confirmFull
  const copy = lc.kind === 'module'
    ? moduleRunConfirmation(lc.module, subject, lc.unfinishedSpecialists, lc.inputModules)
    : lc.kind === 'rerun'
      ? rerunCopy(subject, lc.node, lc.preflight.agentCount)
      : {
          title: `Run full research on ${subject}`,
          sub: queueing
            ? 'The app is updating right now. This run is saved and starts by itself, once, when the update is done.'
            : `All ${lc.preflight.agentCount} steps from the start, then a new report for the whole team.`,
          facts: [] as string[],
          action: queueing ? 'Start after the update' : 'Launch full run',
        }

  return (
    <RunPopup title={copy.title} sub={copy.sub} onClose={cancel} footer={<>
      {needsTyped && (
        <label className="runpop__type">
          <span>Type <b>{subject}</b> to confirm</span>
          <input className="modal__input" autoFocus value={typed} autoComplete="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !closed) void confirm() }} />
        </label>
      )}
      <div className="runpop__actions">
        <button className="btn btn--ghost" disabled={starting} onClick={cancel}>Cancel</button>
        <button className="btn btn--amber" disabled={closed} onClick={() => void confirm()}>
          {starting ? <><Spin /> {queueing ? 'Saving…' : 'Starting…'}</> : checking ? <><Spin /> Checking…</> : copy.action}
        </button>
      </div>
    </>}>
      <RunChoice provider={provider} profileKey={profileKey} disabled={starting} onProvider={(choice) => void changeProvider(choice)} onProfile={(key) => void changeProfile(key)} />
      <RunEstimate provider={provider} preflight={lc.preflight} pricing={lc.pricing} />
      <PlanUsage provider={provider} profileKey={profileKey} />
      {copy.facts.length > 0 && <ul className="runpop__facts">{copy.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>}
      {lc.kind === 'rerun' && lc.cascade && lc.cascade.length > 1 && (
        <div>
          <div className="runpop__k">Runs in this order</div>
          <ol className="runpop__steps">{lc.cascade.map((step) => <li key={step.key}>{cascadeLabel(step)}</li>)}</ol>
        </div>
      )}
    </RunPopup>
  )
}

function rerunCopy(subject: string, node: { module: string; name: string } | undefined, steps: number) {
  const name = node?.module === 'master' ? 'the final report' : (node?.name || 'this step').replace(/-/g, ' ')
  return {
    title: `Run ${name} again on ${subject}`,
    sub: steps > 1
      ? `${steps} steps run: this one and everything that builds on it. The rest of the report is kept.`
      : 'Only this step runs. The rest of the report is kept.',
    facts: [] as string[],
    action: 'Run again',
  }
}
