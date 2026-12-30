// "Open research" is offered only for a company whose ticker is already in the research pool. The research
// swarm is found by its declared unit (a ticker), never by name.
import { useMemo } from 'react'
import { useStore } from './store'

/** Returns what to do for a ticker, or null when there is no research to open. */
export function useOpenResearch(): (ticker: string | null | undefined) => (() => void) | null {
  const pool = useStore((s) => s.tickers)
  const researchSwarm = useStore((s) => s.swarms.filter((x) => x.unit === 'ticker').sort((a, b) => a.order - b.order)[0]?.id ?? null)
  const activeSwarm = useStore((s) => s.activeSwarm)
  const switchSwarm = useStore((s) => s.switchSwarm)
  const inPool = useMemo(() => new Set(pool.filter((t) => t.valid && (t.hasAnyData || t.latestRun)).map((t) => t.ticker.toUpperCase())), [pool])
  return (ticker) => {
    const key = ticker?.toUpperCase()
    if (!key || researchSwarm === null || researchSwarm === activeSwarm || !inPool.has(key)) return null
    return () => switchSwarm(researchSwarm, { payloadTicker: key, landTicker: key })
  }
}
