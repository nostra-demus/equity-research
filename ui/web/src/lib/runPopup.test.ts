import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisText, costTile, minutesText, moneyText, planRows, planWarning, priceLine, providerNotice, timeTile } from './runPopup'
import { emptyProviders, type ProvidersRead } from './provider'
import type { LaunchPreflight, Usage } from './types'

const estimate = (patch: Partial<LaunchPreflight> = {}): LaunchPreflight => ({
  provider: 'claude', agentCount: 12, estCostUsdRange: [18.4, 31.2], estMinutesRange: [140, 215],
  estimateEvidence: {
    cost: { runs: 9, scope: 'same', model: 'same' },
    time: { runs: 9, scope: 'same', model: 'same' },
  },
  ...patch,
} as LaunchPreflight)

// ---- money and time read as a person would say them ----
assert.equal(moneyText([18.4, 31.2]), '$18 – $31')
assert.equal(moneyText([0.42, 1.1]), '$0.42 – $1.10')
assert.equal(moneyText([20.1, 20.3]), 'About $20')
assert.equal(minutesText([12, 25]), '12 – 25 min')
assert.equal(minutesText([140, 215]), '2.5 – 3.5 hours')
assert.equal(minutesText([110, 115]), 'About 2 hours')

// ---- what a number rests on is always said next to it ----
assert.equal(basisText({ runs: 9, scope: 'same', model: 'same' }), 'From 9 past runs.')
assert.equal(basisText({ runs: 1, scope: 'same', model: 'earlier', modelLabel: 'Opus 5' }), 'From just 1 past run on Opus 5, an older model.')
assert.equal(basisText({ runs: 2, scope: 'scaled', model: 'earlier' }), 'Rough guess from only 2 other runs on older models.')

// ---- a missing number is said to be missing, never filled in ----
for (const preflight of [
  estimate({ estimateEvidence: undefined }),
  estimate({ estCostUsdRange: [0, 0], estMinutesRange: [0, 0] }),
]) {
  assert.deepEqual([costTile(preflight, null).known, timeTile(preflight).known], [false, false])
  assert.equal(costTile(preflight, null).note, 'No run like this has finished on Claude yet.')
  assert.equal(priceLine(preflight), '', 'a button beside no known price says nothing')
}
assert.equal(costTile(undefined, null).note, 'The estimate could not be read.')
assert.equal(priceLine(undefined), '')

// ---- the dollar figure never reads as a bill when a plan pays for it ----
const read = (patch: Partial<Usage> = {}): Usage => ({ ok: true, checked: true, ...patch } as Usage)
assert.equal(costTile(estimate(), read()).note, 'List price. It counts toward your Claude plan.')
assert.equal(costTile(estimate(), null).note, 'Claude’s list price.')
assert.equal(costTile(estimate(), null).basis, 'From 9 past runs.')
assert.equal(timeTile(estimate()).basis, costTile(estimate(), null).basis, 'one basis is said once, under both numbers')
const codex = estimate({ provider: 'codex', estCostUsdRange: [0, 0] })
assert.deepEqual(costTile(codex, null).value, 'In your plan')
assert.equal(priceLine(codex), 'uses your ChatGPT plan, 2.5 – 3.5 hours')
assert.equal(priceLine(estimate()), '$18 – $31, 2.5 – 3.5 hours')

// ---- plan usage: the limits this run can hit, in the order people know them ----
const now = 1_800_000_000_000
const inMinutes = (minutes: number) => now / 1000 + minutes * 60
const plan = read({
  windows: {
    seven_day_opus: { utilization: 0.62, resetsAt: inMinutes(4 * 1440) },
    seven_day: { utilization: 0.4, resetsAt: inMinutes(4 * 1440) },
    five_hour: { utilization: 0.31, resetsAt: inMinutes(45) },
    seven_day_sonnet: { utilization: 0.9 },
    named_extra: { utilization: 0.99 },
  },
} as Partial<Usage>)
assert.deepEqual(planRows(plan, 'Opus 5.6', now).map((row) => [row.label, row.percent, row.reset]), [
  ['5-hour limit', 31, 'in 45 min'],
  ['Weekly limit', 40, 'in 4 days'],
  ['Weekly limit, Opus only', 62, 'in 4 days'],
], 'a limit on a model this run does not use is left out')
assert.deepEqual(planRows(read({ windows: { five_hour: { status: 'rejected' } } } as Partial<Usage>), '', now)
  .map((row) => [row.percent, row.full]), [[null, true]], 'a full plan with no percentage says it is used up')
assert.deepEqual(planRows(read({ windows: { five_hour: {} } } as Partial<Usage>), '', now), [], 'an unread percentage is not shown as 0%')
assert.deepEqual(planRows({ ...plan, checked: false }, '', now), [])
assert.deepEqual(planRows(null), [])
assert.equal(planWarning(read(), now), null)
assert.match(planWarning(read({ ok: false, resetsAt: inMinutes(120) }), now)!, /used up and opens again in 2 hours/)

// ---- never an endless "checking": every state that is not ready says why and gives a way forward ----
const providers = (codexPatch: object, catalogState: ProvidersRead['catalogState'] = 'valid'): ProvidersRead => {
  const base = emptyProviders()
  const ready = { enabled: true, available: true, checked: true, checking: false, status: 'available' }
  return { ...base, claude: { ...base.claude, ...ready }, codex: { ...base.codex, ...ready, ...codexPatch }, catalogState } as ProvidersRead
}
assert.equal(providerNotice('codex', providers({})), null)
const checking = providers({ checking: true, checked: false })
assert.equal(providerNotice('codex', checking)!.tone, 'wait')
assert.equal(providerNotice('codex', checking)!.text, 'Checking that Codex can run.')
assert.match(providerNotice('codex', checking, true)!.text, /taking longer than usual/)
assert.equal(providerNotice('codex', checking)!.again, undefined, 'a check that is running has nothing to press')
for (const [patch, text, again] of [
  [{ enabled: false }, /switched off/, false],
  [{ available: false, status: 'unknown', reason: 'probe timed out' }, /Couldn’t check Codex/, true],
  [{ available: false, status: 'unavailable', reason: 'Codex ChatGPT auth file is missing. Run `codex login` and choose ChatGPT login.' }, /signed out/, true],
  [{ available: false, status: 'unavailable', reason: 'Codex ChatGPT login probe failed: Not logged in' }, /signed out/, true],
  [{ available: false, status: 'unavailable', reason: 'the sandbox probe failed' }, /can’t run right now/, true],
] as const) {
  const notice = providerNotice('codex', providers(patch))!
  assert.match(notice.text, text)
  assert.equal(notice.tone, 'bad')
  assert.equal(!!notice.again, again, 'a way forward only where asking again can change the answer')
  assert.doesNotMatch(notice.text, /sandbox|probe|auth file|`/, 'the computer’s own words stay under Details')
  assert.doesNotMatch(notice.text, /choose|Use Claude/i, 'nobody is asked to choose: the app has already moved to what can run')
}
assert.equal(providerNotice('claude', providers({}, 'unknown' as ProvidersRead['catalogState']))!.again, true)
// The app moves to the other provider when it can run. So a refusal on screen means that neither can, and
// it says so in one place, with each provider's own reason under Details.
{
  const neither = providers({ available: false, status: 'unavailable', reason: 'no model that can run research' })
  neither.claude = { ...neither.claude, available: false, status: 'unavailable', reason: 'Not logged in' }
  const notice = providerNotice('claude', neither)!
  assert.equal(notice.text, 'Claude is signed out. It has to be signed in again on the computer that runs this app. Codex can’t run either.')
  assert.equal(notice.detail, 'Claude: Not logged in Codex: no model that can run research')
  assert.equal(notice.again, true)
  const codexOff = providers({ enabled: false, available: false })
  codexOff.claude = { ...codexOff.claude, available: false, status: 'unavailable', reason: 'the sandbox probe failed' }
  assert.equal(providerNotice('claude', codexOff)!.text, 'Claude can’t run right now.', 'a provider that is switched off is not news')
  assert.equal(providerNotice('claude', codexOff)!.detail, 'the sandbox probe failed')
}

// The phone loads its own stylesheet, so the shared parts must be styled from the shared file on both.
const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const text = (file: string) => fs.readFileSync(path.join(src, file), 'utf8')
assert.match(text('styles/global.css'), /@import '\.\/run-parts\.css'/)
assert.match(text('mobile/main.tsx'), /styles\/run-parts\.css/)
for (const file of ['mobile/chat/RunFirst.tsx', 'mobile/sheets/PrefsSheet.tsx']) assert.match(text(file), /components\/RunParts'/)
// Nothing on any screen lets a person pick the provider or the model of a run.
const sources = (dir: string): string[] => fs.readdirSync(path.join(src, dir), { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? sources(path.join(dir, entry.name)) : /\.tsx$/.test(entry.name) ? [path.join(dir, entry.name)] : [])
for (const file of [...sources('components'), ...sources('mobile')]) {
  assert.doesNotMatch(text(file), /setRunProvider|setRunProfile|changeLaunchProvider|changeLaunchProfile|changeResumeProvider|changeResumeProfile|RunChoice|ProviderMiniSelector/,
    `${file} must not offer a provider or model choice`)
}
assert.doesNotMatch(text('lib/provider.ts'), /localStorage|nsw\.run/, 'no saved provider or model: the app chooses on every visit')
assert.doesNotMatch(text('components/RunParts.tsx'), /framer-motion/, 'the phone does not download the animation library')

console.log('runPopup: estimates, plan usage and provider states passed')
