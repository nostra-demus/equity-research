import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { computeLayout, type PlacedNode } from '../../lib/layout'
import { collectSamples, expectedDurations, expectedFor, fmtClock, fmtEtaLeft, orbClass, scopeTiming, type ScopeOrb } from '../../lib/eta'
import { displayHeadline, originalHeadline, plainRoute, stageName } from '../../lib/plain'
import { buildRunPath, type PathModule, type PathStep } from '../../lib/runPath'
import { useStore } from '../../lib/store'
import { AgentNode } from '../swarm/AgentNode'
import { EdgeLayer } from '../swarm/EdgeLayer'
import { AgentTooltip } from '../AgentTooltip'
import { Switchyard } from './Switchyard'
import { RunPath } from './RunPath'
import { ProviderMiniSelector } from '../ProviderMiniSelector'
import { runModelText } from '../../lib/provider'

// The live shell paints before the discovered screener graph arrives. Keep that cold-start interval honest
// and useful: this skeleton follows the eventual left-to-right gauntlet shape, while the existing graph,
// board, and wire requests continue unchanged underneath it. It is deliberately local to ScreenerField so
// every route that is genuinely waiting on the graph gets the same state instead of an empty canvas.
function ScreenerFieldLoading() {
  return (
    <div className="scboot" role="status" aria-live="polite">
      <div className="scboot__copy">
        <strong>Loading the screening workspace…</strong>
        <span>Connecting the live wire and your latest checks.</span>
      </div>
      <div className="scboot__flow" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="scboot__step" style={{ '--boot-step': i } as CSSProperties}>
            <span className="scboot__label" />
            <span className="scboot__orb" />
            <span className="scboot__meta" />
          </div>
        ))}
      </div>
    </div>
  )
}

// The screener stage: the gauntlet as a left-to-right flow constellation. Reuses the research
// swarm's orb/edge components and ETA machinery wholesale — only the semantics differ: the unit is
// a SIGNAL, modules are pipeline stages gated by routing, and the terminal is the routing
// switchyard (not a Memo core). Cyan comes free from the [data-swarm] token scope.
//
// Two views of the same run. While checks are RUNNING the constellation shows every check at work. Once a
// check has FINISHED the stage shows its result as a path of steps — what passed, where it stopped and why
// (RunPath, DESIGN.md §10, "The event check") — and the constellation stays one button away ("How it ran"), because that is
// where each single check's report opens. Both read the outcome from lib/runPath, never from the status
// saved when the idea was locked: a later step can reject a locked idea without rewriting that status.
export function ScreenerField() {
  const graph = useStore((s) => s.scGraph)
  const runtime = useStore((s) => s.scRuntime)
  const selectedSignal = useStore((s) => s.scSelectedSignal)
  const routed = useStore((s) => s.scRouted)
  const runFacts = useStore((s) => s.scRunFacts)
  const busySubjects = useStore((s) => s.activeRunsByTicker)
  const board = useStore((s) => s.scBoard)
  const nodeStatus = useStore((s) => s.scNodeStatus)
  const openScreenerOutput = useStore((s) => s.openScreenerOutput)
  const openPipeline = useStore((s) => s.openPipeline)
  const openSignalIntake = useStore((s) => s.openSignalIntake)
  const selectedNodeKey = useStore((s) => s.selectedNodeKey)
  const nodesByKey = useStore((s) => s.scNodesByKey)
  const cancelRun = useStore((s) => s.cancelRun)
  const stoppingRuns = useStore((s) => s.stoppingRuns)
  const launchPending = useStore((s) => s.launchPending)
  const continueSignal = useStore((s) => s.continueSignal)
  const now = useStore((s) => s.now)
  const setNow = useStore((s) => s.setNow)
  const activeRuns = useStore((s) => s.activeRuns)

  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1200, h: 760 })
  const [hover, setHover] = useState<{ node: PlacedNode; x: number; y: number } | null>(null)
  const [hoverModule, setHoverModule] = useState<string | null>(null)
  // "How it ran": the constellation for a finished check. Per signal — a newly opened check shows its result.
  const [showChecks, setShowChecks] = useState(false)
  useEffect(() => setShowChecks(false), [selectedSignal])

  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setSize({ w: Math.max(640, width), h: Math.max(480, height) })
    })
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  const layout = useMemo(() => (graph ? computeLayout(graph, size.w, size.h) : null), [graph, size.w, size.h])
  const moduleOrder = useMemo(() => new Map((graph?.modules || []).map((m, i) => [m.name, i])), [graph])

  const classOf = useMemo(() => new Map((layout?.nodes ?? []).map((n) => [n.key, orbClass(n)])), [layout])
  const exp = useMemo(() => expectedDurations(collectSamples(runtime, (k) => classOf.get(k) ?? 'specialist')), [runtime, classOf])

  const activeModules = useMemo(() => {
    const s = new Set<string>()
    for (const [k, v] of Object.entries(runtime)) if (v.status === 'running' || v.status === 'queued') s.add(k.split('/')[0])
    return s
  }, [runtime])

  const anyLive = activeModules.size > 0
  // A run that starts takes the stage; when it ends the stage shows how it ended, not the view left open before.
  useEffect(() => { if (anyLive) setShowChecks(false) }, [anyLive])

  // The pipeline's steps in order, each with its own plain name, and how the selected run went through them.
  const stages = useMemo(() => (graph?.modules || []).slice().sort((a, b) => a.order - b.order), [graph])
  const stageNames = useMemo(() => new Map(stages.map((m) => [m.name, stageName(m)])), [stages])
  const path = useMemo(() => buildRunPath(stages.map<PathModule>((m) => {
    const agents = Object.values(m.layers).flat()
    const synthesis = agents.find((a) => a.isSynthesis)
    return {
      name: m.name,
      label: stageName(m),
      reportKey: synthesis && runtime[synthesis.key]?.outputPath ? synthesis.key : null,
      // The step decided once its own report is saved, or once one of its checks ended the run. A call
      // from a check partway through ("proceed" at its first gate) is not the step's decision: a step cut
      // off after that check must not read as passed.
      ran: (!!synthesis && runtime[synthesis.key]?.status === 'done') || routed[m.name]?.terminal === true,
      started: agents.some((a) => !!runtime[a.key]),
      agents: agents.map((a) => a.name),
    }
  }), routed, runFacts), [stages, runtime, routed, runFacts])
  // The exit the run actually took. The saved status lights "early idea" for an idea a later step rejected.
  const exitRouted = useMemo(
    () => (path.exitRoute ? { ...routed, __thesis__: { route: path.exitRoute, terminal: true } } : routed),
    [routed, path.exitRoute],
  )

  // the runId of the live gauntlet (the running/queued orbs all carry it) — what the Stop button cancels
  const liveRunId = useMemo(() => {
    for (const v of Object.values(runtime)) if ((v.status === 'running' || v.status === 'queued') && v.runId) return v.runId
    return null
  }, [runtime])
  const liveRun = liveRunId ? activeRuns[liveRunId] : undefined

  // resumable = a signal that's stopped mid-gauntlet (some orbs done, not all) and did NOT end at a real
  // terminal gate (a PARK/LOG/watchlist exit is a complete result, not a stop). Drives the Continue button.
  // "Stopped mid-gauntlet" is the path's own `partial`, which follows the engine's rule for the same run
  // (deriveSignalState, listResumableSignals): a run that picked its companies is finished even when an
  // older step has no report, and a run a step turned down is finished.
  const resumable = useMemo(() => {
    if (!selectedSignal || anyLive) return false
    const total = nodesByKey.size
    if (!total) return false
    let done = 0
    for (const v of Object.values(runtime)) if (v.status === 'done') done++
    if (done === 0 || done >= total) return false
    if (path.kind !== 'partial') return false
    // A first-gate hold that a person ran past stays on disk. It is lifted for good only once the idea is
    // locked; before that a plain Continue would stop at the same gate again, so it is not offered.
    const ranPastAHold = Object.entries(routed).some(([k, r]) => k !== '__thesis__' && r.terminal)
    return !ranPastAHold || runFacts?.thesisLocked === true
  }, [selectedSignal, anyLive, runtime, routed, path.kind, runFacts, nodesByKey])

  // overridable = the gauntlet CULLED the signal at the first-checks promotion gate (a PARK "set aside" or
  // LOG "noted, no action"), so downstream stages never ran. A human can override that gate and run the
  // rest — reusing the finished first checks. This is the terminal-gate twin of `resumable`: same
  // some-done-not-all shape, but a deliberate cull rather than an interruption, so it gets its own verb.
  // Must also NOT have downstream module/thesis routing already recorded — e.g. a prior override already
  // pushed this signal past signal-gate and it stopped at a LATER terminal gate (thesis-structure,
  // edge-definition, or the thesis switchyard itself). In that case it isn't a first-checks-only cull
  // anymore, and offering "Override & run forward" again would just re-run into the same later gate.
  const overridable = useMemo(() => {
    if (!selectedSignal || anyLive) return false
    const total = nodesByKey.size
    if (!total) return false
    let done = 0
    for (const v of Object.values(runtime)) if (v.status === 'done') done++
    if (done === 0 || done >= total) return false
    const gate = routed['signal-gate']?.route // only the promotion gate is what override_promote lifts
    if (gate !== 'PARK' && gate !== 'LOG') return false
    const hasDownstreamRouting = Object.keys(routed).some((k) => k !== 'signal-gate')
    return !hasDownstreamRouting
  }, [selectedSignal, anyLive, runtime, routed, nodesByKey])

  useEffect(() => {
    if (!anyLive) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [anyLive, setNow])

  const highlighted = useMemo(() => {
    const s = new Set<string>()
    const key = hover?.node.key
    const hasHover = !!key || !!hoverModule
    for (const e of layout?.edges ?? []) {
      if (key && (e.fromKey === key || e.toKey === key)) s.add(e.id)
      if (hoverModule && (e.fromModule === hoverModule || e.toModule === hoverModule)) s.add(e.id)
      if (!hasHover && activeModules.size && (activeModules.has(e.fromModule) || activeModules.has(e.toModule))) s.add(e.id)
    }
    // the taken exit rail stays lit once the thesis routed
    const thesisRoute = exitRouted['__thesis__']?.route
    if (thesisRoute) {
      const exitId = thesisRoute === 'provisional' ? 'provisional' : thesisRoute === 'full_machine' ? 'full_machine' : 'watchlist'
      s.add(`exit:${exitId}`)
    }
    return s
  }, [hover, hoverModule, activeModules, layout, exitRouted])
  const anyHover = !!(hover || hoverModule)

  if (!graph || !layout) return <div className="swarm" ref={ref}><ScreenerFieldLoading /></div>

  const onEnter = (n: PlacedNode) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    setHover({ node: n, x: rect.left + n.x, y: rect.top + n.y })
  }

  // the signal parked on the stage = a SIGNAL RUN (a gauntlet pass), NOT the live wire on the left.
  // surface what it actually is so the tie-up is unmistakable: which news, from where, when it ran,
  // its outcome, and whether it's running now or a finished past result.
  const sig = board?.signals.find((s) => s.signal_id === selectedSignal)
  const thesis = board?.theses.find((t) => t.signal_id === selectedSignal)
  const sigWhen = sig?.processed_at ? new Date(sig.processed_at) : null
  const sigDate = sigWhen && !isNaN(sigWhen.getTime()) ? sigWhen.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : null
  // The news itself. A board row can carry no headline (the idea's own row or the run's intake still has it).
  const headlined = sig?.headline ? sig : thesis?.headline ? thesis : runFacts?.headline ? { headline: runFacts.headline } : null
  const headline = displayHeadline(headlined)
  // The saved run is final only once nothing is running it. A run the engine still lists is not finished,
  // even in the gap after its last check and before its results are saved, and neither is one whose saved
  // facts have not been read back since it started (the store clears them when a run begins).
  const finished = !!selectedSignal && !anyLive && !busySubjects.has(selectedSignal) && !!runFacts
  // How it ended, once it has ended. A check that is running, or stopped partway, keeps the saved status.
  const settled = finished && (path.kind === 'rejected' || path.kind === 'held' || path.kind === 'backed')
  const outcome = settled ? path.chip : sig?.status ? plainRoute(sig.status) : ''
  // A finished check shows its result; "How it ran" swaps to the constellation and back.
  const hasResult = finished && path.kind !== 'empty'
  const showResult = hasResult && !showChecks

  const actions = (anyLive && liveRunId) || resumable || overridable ? (
    <div className="scsignal__actions">
      {(resumable || overridable) && <ProviderMiniSelector />}
      {anyLive && liveRunId && (
        <button type="button" className="scsignal__act scsignal__act--stop" disabled={!!stoppingRuns[liveRunId]} onClick={() => void cancelRun(liveRunId)} title="Stop the run — finished checks are saved so you can continue later">
          <span className="scsignal__act-glyph" aria-hidden>■</span> {stoppingRuns[liveRunId] ? 'Stopping…' : 'Stop'}
        </button>
      )}
      {resumable && (
        <button type="button" className="scsignal__act scsignal__act--continue" disabled={launchPending?.key === `continue:${selectedSignal}`} onClick={() => void continueSignal(selectedSignal!)} title="Resume from where it stopped — choose Claude or Codex and a model; finished checks are reused">
          {launchPending?.key === `continue:${selectedSignal}` ? 'Resuming…' : 'Continue'} <span className="scsignal__act-glyph" aria-hidden>▸</span>
        </button>
      )}
      {overridable && (
        <button type="button" className="scsignal__act scsignal__act--continue" disabled={launchPending?.key === `continue:${selectedSignal}`} onClick={() => void continueSignal(selectedSignal!, undefined, true)} title="Override the promotion gate and run the rest with the provider/model you choose — finished checks are reused, not redone">
          {launchPending?.key === `continue:${selectedSignal}` ? 'Running…' : 'Override & run forward'} <span className="scsignal__act-glyph" aria-hidden>▸</span>
        </button>
      )}
    </div>
  ) : null

  if (showResult) {
    const openStep = (step: PathStep) => {
      const node = step.reportKey ? nodesByKey.get(step.reportKey) : undefined
      if (node) openScreenerOutput(node)
    }
    // A person can move an idea by hand after the check turned it down. The check's own result stands on
    // this screen; the later move is said beside it, only when the board says it is the one in force.
    const moved = path.kind === 'rejected' && thesis?.override && !thesis.override_stale && thesis.effective_status === thesis.override.to_status
      ? `After this check it was moved by hand to “${plainRoute(thesis.override.to_status)}”.`
      : null
    return (
      <div className="swarm" ref={ref}>
        <RunPath
          path={path}
          headline={headline}
          original={originalHeadline(headlined)}
          facts={[sig?.source_name || '', sigDate ? `Checked ${sigDate}` : ''].filter(Boolean)}
          onOpenStep={openStep}
          tools={(
            <>
              {path.stop?.reportKey && (
                <button type="button" className="btn" onClick={() => openStep(path.stop!)}>{path.why?.fromReview ? 'Read the review' : 'Read the report'}</button>
              )}
              <button type="button" className="btn btn--ghost" onClick={() => setShowChecks(true)} title="Every single check of this run, each with its own report">How it ran</button>
            </>
          )}
          actions={actions}
          hint={overridable ? 'You can override this and run the rest. Your finished checks are reused, not redone.' : resumable && path.kind === 'partial' ? 'Your finished checks are saved.' : null}
          after={moved}
        />
      </div>
    )
  }

  return (
    <div className="swarm" ref={ref} onClick={() => setHover(null)}>
      <EdgeLayer layout={layout} highlighted={highlighted} anyHover={anyHover} />

      {/* the signal under the gauntlet (or the empty-state invitation) */}
      <div className="scsignal" style={{ left: size.w * 0.5, top: size.h * 0.055 }}>
        {selectedSignal ? (
          <>
            <div className={`scsignal__state${anyLive ? ' scsignal__state--live' : ''}`}>
              {anyLive ? (
                <><span className="scsignal__pulse" aria-hidden />Running the checks now</>
              ) : (
                'Most recent check'
              )}
            </div>
            {headline && <div className="scsignal__headline" title={originalHeadline(headlined) || undefined}>{headline}</div>}
            <div className="scsignal__meta">
              {sig?.source_name && <span className="scsignal__src">{sig.source_name}</span>}
              {sigDate && <span>{sigDate}</span>}
              {outcome && <span className={`scsignal__outcome${settled && path.kind === 'rejected' ? ' scsignal__outcome--bad' : ''}`}>{outcome}</span>}
              {liveRun?.provider && <span className="scsignal__outcome">{runModelText(liveRun)}</span>}
            </div>
            {!anyLive && !resumable && !overridable && !hasResult && (
              <div className="scsignal__hint">Not the live wire on the left — open an event to run a new check.</div>
            )}
            {resumable && (
              <div className="scsignal__hint">Stopped partway — your finished checks are saved.</div>
            )}
            {overridable && (
              <div className="scsignal__hint">Set aside at the first checks. You can override the gate and run the rest — your finished checks are reused, not redone.</div>
            )}
            {actions}
            {hasResult && (
              <div className="scsignal__actions">
                <button type="button" className="scsignal__act" onClick={() => setShowChecks(false)}>
                  <span className="scsignal__act-glyph" aria-hidden>◂</span> Back to the result
                </button>
              </div>
            )}
          </>
        ) : (
          <button className="btn btn--amber" onClick={openSignalIntake}>Check a news event ▸</button>
        )}
      </div>

      {/* stage labels with routing state */}
      {layout.clusters.map((c) => {
        const live = activeModules.has(c.module)
        const r = routed[c.module]
        // For a finished check the label says where this step stands on the path: the step that turned the
        // idea down is marked as that, and a step the run never reached is not "waiting" for anything.
        const step = finished ? path.steps.find((s) => s.module === c.module) : undefined
        const turnedDown = step?.state === 'broke'
        // …and a step that never reached its own decision shows where it stands, not the call of a check
        // partway through it.
        const call = step && (step.state === 'todo' || step.state === 'unreached') ? undefined : r
        const mt = live
          ? scopeTiming(
              layout.nodes
                .filter((n) => n.module === c.module)
                .map<ScopeOrb>((n) => ({ startedAt: runtime[n.key]?.startedAt, endedAt: runtime[n.key]?.endedAt, status: nodeStatus(n.key), cls: orbClass(n) })),
              exp,
              now,
            )
          : null
        return (
          <div key={c.module} className={`cluster__label${live ? ' cluster__label--live' : ''}`} style={{ left: c.labelX, top: c.labelY }} onMouseEnter={() => setHoverModule(c.module)} onMouseLeave={() => setHoverModule(null)}>
            <div className="cluster__name">{stageNames.get(c.module) ?? c.module}</div>
            {live && mt ? (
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
            ) : call ? (
              <div className={`cluster__route${call.terminal ? ' cluster__route--terminal' : ''}${turnedDown ? ' cluster__route--stop' : ''}`}>{plainRoute(call.route)}</div>
            ) : (
              <div className="cluster__status" style={{ color: 'var(--text-faint)' }}>{step ? step.note.toLowerCase() : selectedSignal ? 'waiting' : 'idle'}</div>
            )}
          </div>
        )
      })}

      {/* orbs — keyed by signal so the awaken animation replays per signal */}
      <div key={selectedSignal || 'none'}>
        {layout.nodes.map((n) => {
          const st = nodeStatus(n.key)
          const running = st === 'running'
          return (
            <AgentNode
              key={n.key}
              node={n}
              status={st}
              selected={selectedNodeKey === n.key || hover?.node.key === n.key}
              delayMs={(moduleOrder.get(n.module) ?? 0) * 45 + n.layer * 50}
              tStart={running ? runtime[n.key]?.startedAt : undefined}
              tExpected={running ? expectedFor(orbClass(n), exp) : undefined}
              tNow={running ? now : undefined}
              onEnter={onEnter}
              onLeave={() => setHover(null)}
              onClick={(node) => openScreenerOutput(node)}
            />
          )
        })}
      </div>

      <Switchyard layout={layout} routed={exitRouted} onClick={openPipeline} />

      {hover && <AgentTooltip node={hover.node} status={nodeStatus(hover.node.key)} verdict={runtime[hover.node.key]?.verdict} startedAt={runtime[hover.node.key]?.startedAt} endedAt={runtime[hover.node.key]?.endedAt} expectedMs={expectedFor(orbClass(hover.node), exp)} now={now} screenX={hover.x} screenY={hover.y} />}
    </div>
  )
}
