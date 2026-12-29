import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { callLine, pricePicture } from '../../lib/answer'
import { commodityCall } from '../../lib/commodityDecision'
import { decisionColor, resolveVerdict } from '../../lib/format'
import { wholeRunOf } from '../../lib/reportOpening'
import { useStore } from '../../lib/store'
import { CallMeters, Said } from './DecisionParts'
import { PriceTrack } from './PriceTrack'
import './answer.css'

type Opened = NonNullable<ReturnType<typeof useStore.getState>['openOutput']>

/** The saved call an open report belongs to. A report on the run in view uses the record already loaded; one
 *  opened from a list reads its own, so no company's call is ever drawn on another's report. One opened from
 *  Calls reads the published record, because its text is the published text. */
export function useReportCall(output: Opened): { decision: any; wholeRun: boolean } {
  const loaded = useStore((s) => s.decision)
  const runRoot = useStore((s) => s.runRoot)
  const memo = output.privateMemo, published = !!output.publishedCalls
  const root = memo ? `analyses/${memo.ticker}_${memo.date}` : wholeRunOf(output.path)
  const own = !published && !!runRoot && (root ? root === runRoot : !!output.path?.startsWith(`${runRoot}/`))
  const wanted = `${published}:${root}`
  const [read, setRead] = useState<{ wanted: string; decision: any } | null>(null)
  useEffect(() => {
    if (!root || own || memo) return
    let live = true
    const ticker = /^analyses\/(.+)_\d{4}-\d{2}-\d{2}$/.exec(root)?.[1] ?? ''
    ;(published ? api.callDecision(ticker, root) : api.decision(ticker, undefined, root))
      .then((decision) => { if (live && decision?.run_root === root) setRead({ wanted, decision }) })
      .catch(() => {}) // the report still opens; it only goes without its card
    return () => { live = false }
  }, [root, own, memo, published, wanted])
  return { decision: own ? loaded : read?.wanted === wanted ? read.decision : null, wholeRun: !!root || !!output.wholeRun }
}

/** What the report decided, before its text: the call, how sure it is, and what it says the price is worth. */
export function ReportCall({ decision, isResearch }: { decision: any; isResearch: boolean }) {
  const verdictField = useStore((s) => isResearch ? undefined : s.swarms.find((w) => w.id === s.constellationSwarm)?.verdictField)
  const verdict = resolveVerdict(decision, verdictField)
  if (!verdict) return null
  const { projection, unproven, word } = isResearch ? { projection: null, unproven: false, word: verdict } : commodityCall(decision, verdict)
  const picture = isResearch ? pricePicture(decision, verdict, null) : null
  return (
    <section className="anscard repcall" aria-label="The call">
      <div className="ans__top">
        <div className="ans__verdict">
          <h2 style={{ color: decisionColor(word) }}>{word}</h2>
          <Said text={unproven ? 'The forecast behind this call did not pass its checks, so no direction is shown.' : callLine(decision, verdictField)} />
        </div>
        <CallMeters decision={decision} commodity={projection} unproven={unproven} />
      </div>
      {picture && <PriceTrack picture={picture} currency={decision.currency ?? decision.current_price?.currency} />}
    </section>
  )
}
