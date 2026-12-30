import { useEffect, useMemo, useRef, useState } from 'react'
import { computeLayout, type PlacedNode } from '../../lib/layout'
import { expectedFor, orbClass } from '../../lib/eta'
import { useStore } from '../../lib/store'
import { AgentNode } from './AgentNode'
import { CoreOrb } from './CoreOrb'
import { ModuleReportPopup } from './ModuleReportPopup'
import { EdgeLayer } from './EdgeLayer'
import { AgentTooltip } from '../AgentTooltip'
import { useNodeInteractions } from './useNodeInteractions'
import { useRunState } from './useRunState'
import { IntakeProjection } from '../intake/IntakeProjection'

const NO_NODES: PlacedNode[] = []

export function SwarmField() {
  const graph = useStore((s) => s.graph)
  const nodeRuntime = useStore((s) => s.nodeRuntime)
  const selectedTicker = useStore((s) => s.selectedTicker)
  const decision = useStore((s) => s.decision)
  const coreBloom = useStore((s) => s.coreBloom)
  const nodeStatus = useStore((s) => s.nodeStatus)
  const selectedNodeKey = useStore((s) => s.selectedNodeKey)
  // intake surface: focus = orbs to LIGHT (hover a doc/plan row); plan = the persistent scoped-plan orbs.
  const intakeFocusKeys = useStore((s) => s.intakeFocusKeys)
  const intakePlanKeys = useStore((s) => s.intakePlanKeys)

  // Click/decision logic shared with the 3D globe view (no drift); see useNodeInteractions.
  const { onNodeClick, onClusterClick, openThesis, modulePop, setModulePop } = useNodeInteractions()

  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1200, h: 760 })
  const [hover, setHover] = useState<{ node: PlacedNode; x: number; y: number } | null>(null)
  const [hoverModule, setHoverModule] = useState<string | null>(null)
  const [hoverCore, setHoverCore] = useState(false)

  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setSize({ w: Math.max(640, width), h: Math.max(480, height) })
    })
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  // Reserve the decision dock's MEASURED height under the field. The dock is an absolute, bottom-anchored
  // overlay on this same stage, so without this the master-thesis core is placed behind it and the Memo
  // orb — the thing every arrow in the field points at — is invisible (the bug this fixes).
  const dockH = useStore((s) => s.stageDockH)
  const layout = useMemo(() => (graph ? computeLayout(graph, size.w, size.h, dockH) : null), [graph, size.w, size.h, dockH])
  const moduleOrder = useMemo(() => new Map((graph?.modules || []).map((m, i) => [m.name, i])), [graph])
  const { activeModules, pausedKeys, exp, now, heading } = useRunState(layout?.nodes ?? NO_NODES)

  // which edges light up: hovered node's flows, hovered module's flows, the Memo's inbound arrows, or (idle) running modules
  const highlighted = useMemo(() => {
    const s = new Set<string>()
    const key = hover?.node.key
    const hasHover = !!key || !!hoverModule || hoverCore
    for (const e of layout?.edges ?? []) {
      if (key && (e.fromKey === key || e.toKey === key)) s.add(e.id)
      if (hoverModule && (e.fromModule === hoverModule || e.toModule === hoverModule)) s.add(e.id)
      if (hoverCore && e.kind === 'core') s.add(e.id) // every arrow flowing into the Memo
      if (!hasHover && activeModules.size && (activeModules.has(e.fromModule) || activeModules.has(e.toModule))) s.add(e.id)
    }
    return s
  }, [hover, hoverModule, hoverCore, activeModules, layout])
  const anyHover = !!(hover || hoverModule || hoverCore)

  // No company selected → keep the stage empty (DataUploadEmptyState shows the "Select a company"
  // prompt). Without this the idle constellation renders and looks live before anything is chosen.
  if (!graph || !layout || !selectedTicker) return <div className="swarm" ref={ref} />

  const onEnter = (n: PlacedNode) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    setHover({ node: n, x: rect.left + n.x, y: rect.top + n.y })
  }
  const onLeave = () => setHover(null)

  // onNodeClick/onClusterClick live in useNodeInteractions (shared with the globe). The only flat-specific
  // bit is the module-tier popup anchor — the orb's DOM rect (the globe projects its 3D position instead).
  const handleNodeClick = (n: PlacedNode) =>
    onNodeClick(n, () => {
      const rect = ref.current?.getBoundingClientRect()
      return rect ? { cx: rect.left + n.x, top: rect.top + n.y - 14 } : null
    })

  // Intake highlighting: light the hovered doc's orbs (focus) if any, else the persistent scoped-plan orbs.
  const intakeActiveKeys = intakeFocusKeys.size ? intakeFocusKeys : intakePlanKeys
  const intakeBright = intakeFocusKeys.size > 0

  return (
    <div className="swarm" ref={ref} onClick={() => setHover(null)} data-intake-focus={intakeBright ? 'true' : undefined}>
      <EdgeLayer layout={layout} highlighted={highlighted} anyHover={anyHover} />
      <IntakeProjection nodes={layout.nodes} keys={intakeActiveKeys} bright={intakeBright} />

      {/* cluster labels */}
      {layout.clusters.map((c) => {
        const h = heading(c.module)
        return (
          <div
            key={c.module}
            className={`cluster__label${h.live ? ' cluster__label--live' : ''}${h.paused ? ' cluster__label--paused' : ''}`}
            style={{ left: c.labelX, top: c.labelY }}
            onMouseEnter={() => setHoverModule(c.module)}
            onMouseLeave={() => setHoverModule(null)}
            onClick={(e) => { e.stopPropagation(); if (h.actionable) onClusterClick(c.module) }}
            onKeyDown={(e) => {
              if (!h.actionable || (e.key !== 'Enter' && e.key !== ' ')) return
              e.preventDefault(); e.stopPropagation(); onClusterClick(c.module)
            }}
            role={h.actionable ? 'button' : undefined}
            tabIndex={h.actionable ? 0 : undefined}
            aria-label={h.label}
          >
            <div className="cluster__name">{c.module.replace(/-/g, ' ')}</div>
            {h.status}
            {h.line}
          </div>
        )
      })}

      {/* nodes — keyed by ticker so the awaken animation replays on selection */}
      <div key={selectedTicker || 'none'}>
        {layout.nodes.map((n) => {
          const st = nodeStatus(n.key)
          const running = st === 'running'
          return (
            <AgentNode
              key={n.key}
              node={n}
              status={st}
              selected={selectedNodeKey === n.key || hover?.node.key === n.key || intakeFocusKeys.has(n.key)}
              paused={pausedKeys.has(n.key)}
              scoped={intakePlanKeys.has(n.key)}
              dimmed={intakeFocusKeys.size > 0 && !intakeFocusKeys.has(n.key)}
              delayMs={(moduleOrder.get(n.module) ?? 0) * 45 + n.layer * 50}
              tStart={running ? nodeRuntime[n.key]?.startedAt : undefined}
              tExpected={running ? expectedFor(orbClass(n), exp) : undefined}
              tNow={running ? now : undefined}
              onEnter={onEnter}
              onLeave={onLeave}
              onClick={handleNodeClick}
            />
          )
        })}
      </div>

      <CoreOrb x={layout.core.x} y={layout.core.y} r={layout.core.r} decision={decision} bloom={coreBloom} armed={!!selectedTicker} onClick={() => openThesis()} onHover={setHoverCore} />

      {modulePop && <ModuleReportPopup module={modulePop.module} cx={modulePop.cx} top={modulePop.top} onClose={() => setModulePop(null)} />}

      {hover && <AgentTooltip node={hover.node} status={nodeStatus(hover.node.key)} paused={pausedKeys.has(hover.node.key)} verdict={nodeRuntime[hover.node.key]?.verdict} startedAt={nodeRuntime[hover.node.key]?.startedAt} endedAt={nodeRuntime[hover.node.key]?.endedAt} expectedMs={expectedFor(orbClass(hover.node), exp)} now={now} screenX={hover.x} screenY={hover.y} />}
    </div>
  )
}
