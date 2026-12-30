import { useEffect, useMemo, type ReactNode } from 'react'
import type { AgentNode } from '../../lib/types'
import { sufficiencyColor } from '../../lib/format'
import { collectSamples, expectedDurations, fmtClock, fmtEtaLeft, orbClass, scopeTiming, type ScopeOrb } from '../../lib/eta'
import { moduleRunAffordance } from '../../lib/moduleRun'
import { moduleCompletionOutcome } from '../../lib/moduleOutcome'
import { PAUSED_RUN_HELP, PAUSED_RUN_LABEL, projectRunActivity } from '../../lib/runActivityProjection'
import { useStore } from '../../lib/store'

export interface ModuleHeading {
  live: boolean
  paused: boolean
  /** Finished, by the same rule the engine uses. */
  complete: boolean
  /** What the module's own summary concluded, once it has. */
  verdict: string | null
  /** Pressing the heading starts or refreshes the module. */
  actionable: boolean
  label: string | undefined
  status: ReactNode
  line: ReactNode
}

/** What the run is doing right now, said the same way by the flat map and the globe. */
export function useRunState(nodes: AgentNode[]) {
  const graph = useStore((s) => s.graph)
  const activeSwarm = useStore((s) => s.activeSwarm)
  const dataStatus = useStore((s) => s.dataStatus)
  const nodeRuntime = useStore((s) => s.nodeRuntime)
  const activeRuns = useStore((s) => s.activeRuns)
  const resumableRuns = useStore((s) => s.resumableRuns)
  const launchPending = useStore((s) => s.launchPending)
  const selectedTicker = useStore((s) => s.selectedTicker)
  const nodeStatus = useStore((s) => s.nodeStatus)
  const now = useStore((s) => s.now)
  const setNow = useStore((s) => s.setNow)

  const moduleByName = useMemo(() => new Map((graph?.modules || []).map((m) => [m.name, m])), [graph])
  const nodesByModule = useMemo(() => {
    const grouped = new Map<string, AgentNode[]>()
    for (const node of nodes) {
      const group = grouped.get(node.module)
      if (group) group.push(node)
      else grouped.set(node.module, [node])
    }
    return grouped
  }, [nodes])

  // each orb's runtime class (gate / specialist / synthesis), and the run-adaptive expected duration per
  // class learned from orbs that have already finished this session (seeded until the first one lands)
  const classOf = useMemo(() => new Map(nodes.map((n) => [n.key, orbClass(n)])), [nodes])
  const exp = useMemo(() => expectedDurations(collectSamples(nodeRuntime, (k) => classOf.get(k) ?? 'specialist')), [nodeRuntime, classOf])

  // modules with a live (queued or running) orb — they light their edges and pulse their label,
  // so a running module reads as "alive" from the moment of launch (incl. the engine-startup phase)
  const { activeModules, pausedModules, pausedKeys } = useMemo(() => projectRunActivity({
    subject: selectedTicker,
    swarm: activeSwarm,
    nodeRuntime,
    activeRuns,
    resumableRuns,
  }), [selectedTicker, activeSwarm, nodeRuntime, activeRuns, resumableRuns])

  // the single shared 1s clock that drives every live timer (orb fill, ring sweep, module triad, panel,
  // tooltip). Runs ONLY while a module has a queued/running orb, so an idle constellation never re-renders.
  const anyLive = activeModules.size > 0
  useEffect(() => {
    if (!anyLive) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [anyLive, setNow])

  const heading = (module: string): ModuleHeading => {
    const moduleNodes = nodesByModule.get(module) ?? []
    const completion = moduleCompletionOutcome(moduleNodes, nodeRuntime)
    // Saved module outcome beats pool readiness. They answer different questions, and showing
    // "Sufficient" above a canonical insufficient fail-fast result contradicts backend disk truth.
    const ms = completion.kind === 'fail-fast' ? completion.verdict : dataStatus?.modules[module]?.status
    const live = activeModules.has(module)
    const paused = pausedModules.has(module)
    const mod = moduleByName.get(module)
    const smartResume = activeSwarm === 'research' && mod?.exactResume === true
    const depLocked = !smartResume && mod?.depsComplete === false
    const miss = mod?.missingDeps?.join(', ')
    const runAffordance = smartResume
      ? moduleRunAffordance(moduleNodes, nodeStatus)
      : { complete: false, unfinishedSpecialists: 0, label: '▸ run module', title: 'Runs this module only' }
    const displayAffordance = smartResume && runAffordance.complete && completion.kind !== 'synthesis'
      ? { ...runAffordance, complete: false, label: '▸ refresh summary', title: 'The saved summary is incomplete or invalid; click to refresh it' }
      : runAffordance
    // A newly added specialist can be run one-by-one before the old synthesis is refreshed. In that
    // state every visible orb looks done, but disk truth still has summary work to do. Keep research
    // headings actionable so the fresh plan can detect and finish that last step.
    const actionable = smartResume || !runAffordance.complete
    const complete = completion.kind === 'fail-fast' || (completion.kind === 'synthesis' && (!smartResume || runAffordance.complete))
    // live module timer: elapsed since the first orb here started + honest progress-projection ETA
    const mt = live
      ? scopeTiming(
          moduleNodes.map<ScopeOrb>((n) => ({ startedAt: nodeRuntime[n.key]?.startedAt, endedAt: nodeRuntime[n.key]?.endedAt, status: nodeStatus(n.key), cls: orbClass(n) })),
          exp,
          now,
        )
      : null
    return {
      live, paused, complete, actionable,
      verdict: completion.kind === 'synthesis' ? completion.verdict : null,
      label: paused
        ? `${module.replace(/-/g, ' ')}: ${PAUSED_RUN_HELP}`
        : actionable ? `${module.replace(/-/g, ' ')}: ${displayAffordance.label.replace(/^▸\s*/, '')}. ${displayAffordance.title}` : undefined,
      status: ms ? <div className="cluster__status" style={{ color: sufficiencyColor(ms) }}>{ms}</div> : null,
      line: paused ? (
        <div className="cluster__run cluster__run--paused" title={PAUSED_RUN_HELP}>{PAUSED_RUN_LABEL}</div>
      ) : live && mt ? (
        <div className="cluster__timer">
          <div className="cluster__timer-line">
            <span className="cluster__timer-dot">●</span> {mt.done}/{mt.total}
            {mt.started ? (
              <>
                {' · '}{fmtClock(mt.elapsedMs)}
                {mt.etaRemainingMs != null && <span className="cluster__timer-eta">{' · '}{fmtEtaLeft(mt.etaRemainingMs)}</span>}
              </>
            ) : (
              <span className="cluster__timer-eta">{' · '}starting…</span>
            )}
          </div>
          <div className="cluster__flow"><div className="cluster__flow-fill" style={{ ['--frac' as any]: mt.total ? mt.done / mt.total : 0 }} /></div>
        </div>
      ) : depLocked ? (
        <div className="cluster__run" style={{ color: 'var(--text-faint)' }} title={`Needs ${miss} complete first`}>🔒 needs {miss}</div>
      ) : launchPending?.key === `module:${module}` ? (
        // the click was heard — the label flips in the same frame, before the server acks
        <div className="cluster__run" style={{ color: 'var(--accent-bright)' }}>● starting…</div>
      ) : completion.kind === 'fail-fast' ? (
        <div className="cluster__run cluster__run--done" style={{ color: 'var(--text-secondary)' }} title="The module stopped at its valid data gate; no downstream paid work was required">✓ stopped correctly</div>
      ) : completion.kind === 'synthesis' && (!smartResume || runAffordance.complete) ? (
        <div className="cluster__run cluster__run--done" style={{ color: 'var(--text-secondary)' }} title="The saved module summary is complete and valid">✓ done</div>
      ) : (
        <div className={`cluster__run${smartResume ? ' cluster__run--action' : ''}`} title={displayAffordance.title}>{displayAffordance.label}</div>
      ),
    }
  }

  return { activeModules, pausedKeys, exp, now, heading }
}
