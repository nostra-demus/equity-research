import assert from 'node:assert/strict'
import type { FeedItem } from './types'
import { eventTag, eventTime, eventWho } from './eventRow'

const item = (over: Partial<FeedItem>): FeedItem => ({ event_types: [], companies: [], headline: '', ...over }) as FeedItem

assert.equal(eventTag(item({ event_types: ['corporate_action'] }), 'CRUDE-OIL'), 'Crude oil', 'a wire that groups by subject shows the subject')
assert.equal(eventTag(item({ scheduled_events: ['results_date'], event_types: ['corporate_action'] }), null), 'Results date', 'a dated event ahead comes first')
const kind = eventTag(item({ event_types: ['corporate_action'] }), null)
assert.ok(kind && kind[0] === kind[0].toUpperCase(), 'the kind of news, as a word')
assert.equal(eventWho(item({ event_types: ['corporate_action'] }), 'Metso', 'Copper'), 'Metso')
assert.equal(eventWho(item({ event_types: ['corporate_action'] }), null, kind), '', 'the same words are never printed twice')
assert.equal(eventWho(item({ event_types: ['corporate_action'] }), null, 'Copper'), kind, 'with no company, the kind of news is said')

const now = new Date(2026, 11, 28, 14, 0).getTime()
assert.equal(eventTime(new Date(2026, 11, 28, 0, 55).toISOString(), now), '00:55')
assert.doesNotMatch(eventTime(new Date(2026, 11, 27, 0, 55).toISOString(), now), /:/, 'an older day shows the day, not a bare time')
assert.equal(eventTime('not a date', now), '')

console.log('events list row: tag, who and time passed')
