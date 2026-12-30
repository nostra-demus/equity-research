// One row per data source, in one shape, wherever the app lists what it reads from: the free outlooks behind
// the investor themes and the company data behind the Screening panel. The server and the browser share it.
//
// A row never says more than is known. `last_success` is the last time the source answered with something
// usable, `last_try` the last time anybody asked, and `data_as_of` the date the data itself carries, which is
// not the day it was fetched. A state other than `current` or `running` says why in `reason`.

export const SOURCE_STATES = [
  'current', 'running', 'part', 'stale', 'gated', 'paywalled', 'nothing_recent', 'failed', 'not_used', 'not_tried',
] as const
export type SourceState = (typeof SOURCE_STATES)[number]

export interface SourceStatusRow {
  id: string
  name: string
  url?: string
  state: SourceState
  reason?: string
  last_try?: string
  last_success?: string
  data_as_of?: string
  /** How many companies it has a number for, and of how many that were looked for where that is known. */
  companies?: number
  of?: number
  next_run?: string
}

export const SOURCE_STATE_LABEL: Record<SourceState, string> = {
  current: 'Up to date',
  running: 'Reading now',
  part: 'Read in part',
  stale: 'Out of date',
  gated: 'Asks for terms or who you are',
  paywalled: 'Behind a paywall',
  nothing_recent: 'Nothing recent found',
  failed: 'Could not be read',
  not_used: 'Looked at, not used',
  not_tried: 'Not tried yet',
}

/** The browser draws only rows it understands: a newer engine can have states this page does not know. */
export function isSourceStatusRow(value: unknown): value is SourceStatusRow {
  const r = value as SourceStatusRow | null
  return !!r && typeof r === 'object' && typeof r.id === 'string' && typeof r.name === 'string' && SOURCE_STATES.includes(r.state)
    && [r.url, r.reason, r.last_try, r.last_success, r.data_as_of, r.next_run].every((v) => v === undefined || typeof v === 'string')
    && [r.companies, r.of].every((v) => v === undefined || Number.isInteger(v)) && (r.url === undefined || /^https:\/\//.test(r.url))
}
