import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useStore } from '../lib/store'
import { commodityCall } from '../lib/commodityDecision'
import { decisionColor, resolveVerdict, shortDay } from '../lib/format'
import { NewerRunStrip, ReportButtons } from './answer/DecisionParts'
import { useStageView } from './answer/useStageView'

/**
 * Publish the dock's measured height so the constellation can reserve real pixels beneath itself.
 *
 * The dock is `position: absolute; bottom: 0` on the SAME stage as the swarm field, so anything the field
 * places near the floor is drawn behind it — which is exactly how the master-thesis core went missing. The
 * height cannot be assumed: this bar grows a "newer data" notice, and its metric strip wraps at narrow
 * widths, so the states differ by ~45px. Measuring is the only version that is right in all of them.
 *
 * Deliberately NOT a ResizeObserver. Everything that changes this dock's height is either a re-render of
 * this component (the notice appearing, the verdict loading, a tier arriving) or a viewport resize — both
 * of which are observable directly and synchronously. A layout effect with no dependency array runs after
 * EVERY render, so it catches the first class by construction; the resize listener catches the second.
 * That is strictly more reliable than an observer here, and — unlike one — it is verifiable in a headless
 * browser, where ResizeObserver notifications are not delivered at all.
 *
 * Reports 0 on unmount: a dock that is not there reserves nothing, which is the honest default and also
 * exactly the pre-existing layout.
 */
function useDockMeasure() {
  const setStageDockH = useStore((s) => s.setStageDockH)
  const ref = useRef<HTMLDivElement | null>(null)
  const measure = useCallback(() => {
    const el = ref.current
    // border box: the seat has to clear the bar's border and its upward shadow, not just its content
    setStageDockH(el ? el.getBoundingClientRect().height : 0)
  }, [setStageDockH])
  useLayoutEffect(measure) // no dep array on purpose — every render, because every height change is one
  useEffect(() => {
    window.addEventListener('resize', measure)
    return () => { window.removeEventListener('resize', measure); setStageDockH(0) }
  }, [measure, setStageDockH])
  return ref
}

/** The bar under the map of checks: the call those checks led to, and the way back to it. The call itself is
 *  told once, on the answer. Here it also names a newer run that stopped before a call, which has no answer
 *  to show and would otherwise be a blank map. */
export function DecisionBanner() {
  const { answer } = useStageView()
  const dockRef = useDockMeasure()
  const reduce = useReducedMotion()
  const isResearch = useStore((s) => s.constellationSwarm === 'research')
  const verdict = useStore((s) => {
    const own = resolveVerdict(s.decision, s.swarms.find((w) => w.id === s.constellationSwarm)?.verdictField)
    return s.constellationSwarm === 'research' ? own : commodityCall(s.decision, own).word
  })
  const madeOn = useStore((s) => s.decision?.decision_date as string | undefined)
  const ticker = useStore((s) => s.selectedTicker)
  const runRoot = useStore((s) => s.runRoot)
  const running = useStore((s) => s.anyRunForTicker(s.selectedTicker))
  const summary = useStore((s) => s.constellationSwarm === 'research' ? s.tickers.find((t) => t.ticker === s.selectedTicker) : undefined)
  const setResearchView = useStore((s) => s.setResearchView)
  const openThesis = useStore((s) => s.openThesis)
  const selectTicker = useStore((s) => s.selectTicker)

  const standing = summary?.latestRun
  const stopped = !verdict && !running && !!summary?.hasNewerPartial && !!runRoot && runRoot !== standing?.runRoot
  if (answer !== 'ready' && !stopped) return null
  return (
    <div className="decision-dock" ref={dockRef}>
      <motion.div
        className={`decision${stopped ? ' decision--notice-only' : ''}`}
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.3, ease: [0.16, 1, 0.3, 1] }}
      >
        {stopped ? (
          <NewerRunStrip action={{ label: 'Back to the complete analysis', title: 'Show the last complete analysis and its decision', onClick: () => { if (ticker) { setResearchView('answer'); void selectTicker(ticker) } } }}>
            <b>This re-run has no call yet.</b> It looked at newer data but stopped before a decision.
            {standing?.decision ? <> Your last complete call was <b style={{ color: decisionColor(standing.decision) }}>{standing.decision}</b>{standing.decisionDate ? ` (${shortDay(standing.decisionDate)})` : ''}.</> : null}
          </NewerRunStrip>
        ) : (
          <>
            <span className="decision__call" style={{ color: decisionColor(verdict) }}>{verdict}</span>
            {madeOn && <span className="decision__when">Call made {shortDay(madeOn)}</span>}
            <button type="button" className="tierbtn" onClick={() => setResearchView('answer')}>See the answer</button>
            {isResearch ? <ReportButtons /> : <button type="button" className="tierbtn" onClick={openThesis}>Dossier</button>}
          </>
        )}
      </motion.div>
    </div>
  )
}
