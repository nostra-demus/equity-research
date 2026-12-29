import { useStore } from '../lib/store'
import { manualResumeConfirmation, providerLaunchBlockedReason, providerNeedsCheck } from '../lib/provider'
import { RunPopup } from './RunPopup'
import { PlanUsage, RunChoice, RunEstimate } from './RunParts'
import { Spin } from './Spin'

export function ResumeConfirm() {
  const rc = useStore((s) => s.resumeConfirm)
  const providers = useStore((s) => s.providers)
  const launchPending = useStore((s) => s.launchPending)
  const health = useStore((s) => s.health)
  const changeProvider = useStore((s) => s.changeResumeProvider)
  const changeProfile = useStore((s) => s.changeResumeProfile)
  const confirm = useStore((s) => s.confirmResume)
  const cancel = useStore((s) => s.cancelResume)
  if (!rc) return null

  const { provider, expectedProfileKey: profileKey } = rc.selection
  const starting = rc.kind === 'signal'
    ? launchPending?.key === `continue:${rc.sigId}`
    : launchPending?.key === `resume:${rc.info.subject}:${rc.info.module || ''}`
  const mixed = manualResumeConfirmation(rc.records, rc.selection)
  const unit = rc.unit === 'agent' ? 'step' : 'module'
  const left = Math.max(0, rc.totalCount - rc.doneCount)
  const progress = !rc.totalCount ? 'Finished work is kept. Only what is left runs.'
    : left ? `${rc.doneCount} of ${rc.totalCount} ${unit}s are done and kept. Only the other ${left === 1 ? 'one runs' : `${left} run`}, then the final report.`
      : 'Every part is done and kept. Only the final report is left to write.'
  const isRun = rc.kind === 'run' && (rc.info.swarm || 'research') === 'research'
  const planReady = !isRun || (rc.info.kind !== 'full' && rc.info.kind !== 'module') || Boolean(rc.reviewedPlan && rc.requestId)
  const queueing = health === 'updating' && isRun && rc.info.kind === 'full'
  const checking = providers.catalogState === 'valid' && providers[provider].checking && providerNeedsCheck(providers[provider])
  const action = queueing ? 'Continue after the update' : rc.kind === 'signal' && rc.override ? 'Run the rest anyway' : 'Complete remaining work'

  return (
    <RunPopup
      title={`Complete ${rc.label}`}
      sub={queueing ? 'The app is updating right now. This is saved and starts by itself, once, when the update is done.' : progress}
      onClose={cancel}
      footer={
        <div className="runpop__actions">
          <button className="btn btn--ghost" disabled={starting} onClick={cancel}>Cancel</button>
          <button className="btn btn--amber" disabled={starting || !planReady || !!providerLaunchBlockedReason(providers[provider], providers.catalogState)} onClick={() => void confirm()}>
            {starting ? <><Spin /> {queueing ? 'Saving…' : 'Starting…'}</> : checking || !planReady ? <><Spin /> Checking…</> : action}
          </button>
        </div>
      }
    >
      <RunChoice provider={provider} profileKey={profileKey} disabled={starting} onProvider={(choice) => void changeProvider(choice)} onProfile={(key) => void changeProfile(key)} />
      {/* A signal's remaining checks depend on what each one finds, so there is no plan to price. */}
      {rc.kind === 'run' && (rc.preflight || !planReady) && <RunEstimate provider={provider} preflight={rc.preflight} pricing={!planReady} />}
      <PlanUsage provider={provider} profileKey={profileKey} />
      {mixed && <div className="runnotice runnotice--wait">{mixed}</div>}
    </RunPopup>
  )
}
