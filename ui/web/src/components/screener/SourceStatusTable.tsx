// One table for any list of data sources, in the shape of ui/shared/source-status.ts: who, in what state and
// why, when it was last tried and last worked, and the date its data carries. A column nobody fills is left out.

import { SOURCE_STATE_LABEL, type SourceStatusRow } from '../../../../shared/source-status'
import { formatLooseDate } from '../../../../shared/theme-board'

const COLUMNS = [
  { key: 'last_try', label: 'Last tried' }, { key: 'last_success', label: 'Last worked' },
  { key: 'data_as_of', label: 'Data as of' }, { key: 'next_run', label: 'Next run' },
] as const

export function SourceStatusTable({ rows, caption }: { rows: readonly SourceStatusRow[]; caption: string }) {
  const columns = COLUMNS.filter(({ key }) => rows.some((r) => r[key]))
  return (
    <div className="treader__tablewrap">
      <table className="treader__companies">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Source</th><th scope="col">State</th>{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.name} ↗</a> : r.name}</th>
              <td>{SOURCE_STATE_LABEL[r.state]}{r.reason && `. ${r.reason}`}</td>
              {columns.map((c) => <td key={c.key}>{r[c.key] ? formatLooseDate(r[c.key]!.slice(0, 10)) : '–'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
