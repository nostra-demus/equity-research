import { useStore } from '../../lib/store'
import { isOrblessRun } from '../../lib/eta'
import { resolveVerdict } from '../../lib/format'
import { effectiveResearchView, type ResearchView } from '../../lib/researchView'

export type AnswerState = 'ready' | 'loading' | 'none'

/** What the stage is showing, and whether there is an answer to show. One read for the stage, the tabs and
 *  every "open the company" button, so none of them can disagree about it. */
export function useStageView(): { view: ResearchView; answer: AnswerState; why: string | undefined } {
  const chosen = useStore((s) => s.researchView)
  const runView = useStore((s) => s.runView)
  const isResearch = useStore((s) => s.constellationSwarm === 'research')
  const subject = useStore((s) => s.selectedTicker)
  const verdict = useStore((s) => resolveVerdict(s.decision, s.swarms.find((w) => w.id === s.constellationSwarm)?.verdictField))
  // A read of new documents changes no check, so it does not take the answer away. Any other run does.
  const running = useStore((s) => s.activeRunsForTicker(s.selectedTicker).some((run) => !isOrblessRun(run.kind)))
  // While the call is still being read, the lists already know whether there is one: only then hold its place.
  const expected = useStore((s) => s.decisionLoading && !!(s.constellationSwarm === 'research'
    ? s.tickers.find((t) => t.ticker === s.selectedTicker)?.latestRun?.decision
    : s.selectedTicker && s.swarmSubjectRuns[s.selectedTicker]?.verdict))
  const answer: AnswerState = running ? 'none' : verdict ? 'ready' : expected ? 'loading' : 'none'
  return {
    view: effectiveResearchView(chosen, { isResearch, hasAnswer: answer !== 'none', runView }),
    answer,
    why: answer !== 'none' ? undefined
      : running ? 'A run is under way. The answer comes up when it finishes.'
        : subject ? `There is no finished call for ${subject} yet` : 'Pick one first',
  }
}
