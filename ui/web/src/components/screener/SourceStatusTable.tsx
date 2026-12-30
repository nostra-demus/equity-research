// One table for any list of data sources, in the shape of ui/shared/source-status.ts: who, in what state and
// why, how many companies it covers, when it was last tried and last worked, and the date its data carries. A column
// nobody fills is left out. A moment of today stands as a time, because a source that failed is tried again in minutes.

import { SOURCE_STATE_LABEL, type SourceStatusRow } from '../../../../shared/source-status'
import { formatLooseDate } from '../../../../shared/theme-board'

const COLUMNS = [
  { key: 'data_as_of', label: 'Data as of' }, { key: 'last_try', label: 'Last tried' },
  { key: 'last_success', label: 'Last worked' }, { key: 'next_run', label: 'Next run' },
] as const

const when = (at: string) => {
  if (at.length <= 10) return formatLooseDate(at)
  const day = new Date(at).toLocaleDateString('sv') // the reader's own day, as 2026-12-30
  return day === new Date().toLocaleDateString('sv') ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : formatLooseDate(day)
}

export function SourceStatusTable({ rows, caption }: { rows: readonly SourceStatusRow[]; caption: string }) {
  const columns = COLUMNS.filter(({ key }) => rows.some((r) => r[key]))
  const counted = rows.some((r) => r.companies !== undefined)
  return (
    <div className="treader__tablewrap">
      <table className="treader__companies">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Source</th><th scope="col">State</th>{counted && <th scope="col">Companies</th>}{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.name} ↗</a> : r.name}</th>
              <td className="treader__state">{SOURCE_STATE_LABEL[r.state]}{r.reason && `. ${r.reason}`}</td>
              {counted && <td>{r.companies === undefined ? '–' : `${r.companies.toLocaleString('en-US')}${r.of ? ` of ${r.of.toLocaleString('en-US')}` : ''}`}</td>}
              {columns.map((c) => <td key={c.key}>{r[c.key] ? when(r[c.key]!) : '–'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
