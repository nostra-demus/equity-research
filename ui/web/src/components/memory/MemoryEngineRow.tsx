import { useState } from 'react'
import { api } from '../../lib/api'
import type { MemoryRuntimeRead } from '../../lib/types'

// How the memory engine is running, for whoever looks after the app. It lives in the Status menu and not on
// the Memory page: nobody searching for an old decision can act on "Frozen packets 0" (DESIGN.md §4).
// Read only when someone opens it.
export function MemoryEngineRow() {
  const [runtime, setRuntime] = useState<MemoryRuntimeRead | null>(null)
  const [failed, setFailed] = useState(false)
  const load = () => {
    setFailed(false)
    api.memoryRuntime().then(setRuntime, () => setFailed(true))
  }
  const count = runtime?.counts
  const rows: [string, string | number][] = runtime && count ? [
    ['Set to', runtime.mode], ['Running as', runtime.effective_mode], ['Readiness', runtime.readiness.status],
    ['Task receipts', count.task_episodes], ['Active lessons', count.lessons], ['Playbooks', count.playbooks],
    ['Frozen packets', count.packets], ['Items used', count.used_items], ['Items rejected', count.rejected_items],
    ['Playbook runs', count.executions], ['Deviations', count.deviations], ['Candidates', count.candidates],
    ['Promotions', count.promotions], ['Quarantines', count.quarantines],
    ['Services set up', `${runtime.services.filter((item) => item.configured).length} of ${runtime.services.length}`],
    ['Targets met', `${runtime.slos.filter((item) => item.status === 'met').length} of ${runtime.slos.length}`],
  ] : []
  const switches = runtime ? [
    runtime.controls.global_disabled ? 'Switched off for everything' : '',
    ...runtime.controls.disabled_layers.map((layer) => `${layer} switched off`),
    ...runtime.controls.disabled_playbooks.map((playbook) => `${playbook.playbook_id}${playbook.version ? ` v${playbook.version}` : ''} quarantined`),
  ].filter(Boolean) : []
  return (
    <details className="memengine" onToggle={(event) => { if (event.currentTarget.open) load() }}>
      <summary>Memory engine</summary>
      {failed && <p>Could not read it. Close and open this to try again.</p>}
      {!failed && !runtime && <p>Reading…</p>}
      {runtime && (
        <div className="memengine__body">
          <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{typeof value === 'number' ? value.toLocaleString() : value}</dd></div>)}</dl>
          {switches.map((line) => <p key={line}>{line}</p>)}
          {runtime.alerts.map((alert) => <p data-severity={alert.severity} key={alert.code}>{alert.message}</p>)}
          {runtime.slos.filter((slo) => slo.status !== 'met').map((slo) => <p key={slo.name}>{slo.name}: {slo.status}, target {slo.target}</p>)}
        </div>
      )}
    </details>
  )
}
