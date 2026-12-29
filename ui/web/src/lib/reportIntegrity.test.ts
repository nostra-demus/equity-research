import assert from 'node:assert/strict'
import { reportIntegrityView, reportStatus } from './reportIntegrity'

const heading = '# HAIER — Investment Dossier\n\nThe report starts here.'
const haier = `> ⚠️ **PROVISIONAL — the automated finish-gate found an integrity issue; this thesis was committed UNVERIFIED.**
> scenario math does not match the saved target; the thesis has no SIGN CHECK.
>
> Resolve the flagged items — re-run the synthesizer and re-publish before relying on these numbers.

${heading}`

const haierView = reportIntegrityView(haier)
assert.equal(haierView.body, heading)
assert.ok(haierView.warning)
assert.match(haierView.warning.details, /scenario math does not match/)
assert.match(haierView.warning.details, /Resolve the flagged items/)
assert.doesNotMatch(haierView.body, /PROVISIONAL/)

const tsla = `> [WARNING] **PROVISIONAL — the automated finish-gate found an integrity issue; this thesis was committed UNVERIFIED.**
> The saved cases do not match.
>
> Resolve the flagged items — re-run the synthesizer and re-publish before relying on these numbers.

# TSLA`
assert.equal(reportIntegrityView(tsla).body, '# TSLA')

const dher = `> ⚠️ **PROVISIONAL — the automated finish-gate found an integrity issue; this thesis was committed UNVERIFIED.**
> The separate evidence check still found material issues.
>
> Resolve the remaining verification findings, re-run the check, and re-publish before relying on this thesis.

# DHER`
assert.equal(reportIntegrityView(dher).body, '# DHER')

const indiamart = dher.replace('Resolve the remaining verification findings, re-run the check, and re-publish before relying on this thesis.', 'Resolve the flagged issue(s) before relying on these numbers — see each violation above.')
assert.equal(reportIntegrityView(indiamart).body, '# DHER', 'every wording the finish-gate has used is taken out of the report text')

const ordinary = '# Clean report\n\nNo warning.'
assert.deepEqual(reportIntegrityView(ordinary), { body: ordinary, warning: null })

const laterQuote = `# Report\n\n> ⚠️ **PROVISIONAL — the automated finish-gate found an integrity issue; this thesis was committed UNVERIFIED.**\n> ordinary quoted evidence`
assert.deepEqual(reportIntegrityView(laterQuote), { body: laterQuote, warning: null })

const malformed = `> ⚠️ **PROVISIONAL — the automated finish-gate found an integrity issue; this thesis was committed UNVERIFIED.**\n> reason without the required resolution line\n\n# Report`
assert.deepEqual(reportIntegrityView(malformed), { body: malformed, warning: null })

console.log('reportIntegrity: 7 checks passed')

const idle = { running: false, queued: false, pending: false, loading: false, failed: false, warning: false }
assert.deepEqual(reportStatus({ ...idle, warning: true }), { label: 'Unverified', tone: 'pending' })
assert.deepEqual(reportStatus({ ...idle, warning: true, running: true }), { label: 'Running', tone: 'running' })
assert.equal(reportStatus({ ...idle, running: true, queued: true }).label, 'Queued')
assert.equal(reportStatus({ ...idle, loading: true }).label, 'Loading')
assert.equal(reportStatus({ ...idle, failed: true }).label, 'Unavailable')
assert.equal(reportStatus({ ...idle, pending: true }).label, 'Not run')
assert.equal(reportStatus(idle).label, 'Completed')
