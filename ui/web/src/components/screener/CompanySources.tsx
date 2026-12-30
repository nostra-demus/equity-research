// Where the company numbers come from and how each source does, closed until somebody wants to know. In the Data view of
// the Screening panel, in its place while there are no companies yet, and on the page of all sources (ui/web/DESIGN.md §10b).

import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import type { SourceStatusRow } from '../../../../shared/source-status'
import { SourceStatusTable } from './SourceStatusTable'

const SOON_MS = 15_000
const LATER_MS = 60_000

export function CompanySources({ swarmId, title = 'Sources', open }: { swarmId: string; title?: string; open?: boolean }) {
  const [rows, setRows] = useState<SourceStatusRow[]>([])
  useEffect(() => {
    let alive = true; let timer: ReturnType<typeof setTimeout>
    const ask = async () => {
      const next = await api.themeScreenSources(swarmId)
      if (!alive) return
      // A missed answer leaves the last one, whose times say how old it is.
      if (next.length) setRows(next)
      timer = setTimeout(() => void ask(), next.some((r) => r.state === 'running') ? SOON_MS : LATER_MS)
    }
    void ask()
    return () => { alive = false; clearTimeout(timer) }
  }, [swarmId])
  if (!rows.length) return null
  const reading = rows.filter((r) => r.state === 'running').length
  const short = rows.filter((r) => !['current', 'running', 'not_used'].includes(r.state)).length
  return (
    <details className="hype__fold" open={open}>
      <summary>{title} ({rows.length}){reading > 0 && `, ${reading} being read`}{short > 0 && `, ${short} not complete`}</summary>
      <SourceStatusTable rows={rows} caption="Where the company numbers come from" />
    </details>
  )
}
