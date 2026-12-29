// The one line of facts under a headline in the events list: what it is about, who, and when.
// Everything else the wire knows about an item (source, translation, region, size, other tags) is one click
// away in the reader, and in the row's tooltip.

import { subjectName } from './pulseTile'
import { plainTheme } from './plain'
import { scheduledEventLabel } from './schedule'
import { scopeLabel, scopeOf } from './scope'
import { topicLabel } from './topics'
import type { FeedItem } from './types'

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The one tag a row carries: the wire's own subject when it groups by subject, else a dated event ahead,
 * else what kind of news it is, else what it touches (a company, a sector, the economy).
 */
export function eventTag(it: FeedItem, subject: string | null): string {
  if (subject) return subjectName(subject)
  if (it.scheduled_events?.length) return scheduledEventLabel(it.scheduled_events[0])
  if (it.event_types?.length) return capital(plainTheme(it.event_types[0]))
  const scope = scopeOf(it)
  return scope === 'unknown' ? '' : scopeLabel(scope)
}

/** Who the row is about: the company, or the kind of news when no company is named and the tag has not said it. */
export function eventWho(it: FeedItem, company: string | null, tag: string): string {
  if (company) return company
  const kind = it.event_types?.length ? capital(plainTheme(it.event_types[0])) : it.topics?.length ? topicLabel(it.topics[0]) : ''
  return kind === tag ? '' : kind
}

/** The time today, the day before that. A full stamp on every row repeats the same date down the list. */
export function eventTime(iso: string | undefined, now: number): string {
  const d = new Date(iso ?? '')
  if (Number.isNaN(d.getTime())) return ''
  return d.toDateString() === new Date(now).toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}
