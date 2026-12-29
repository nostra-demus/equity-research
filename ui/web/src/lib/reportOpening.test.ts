import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { reportIntegrityView } from './reportIntegrity'
import { openReport, reportHeading, sentence, wholeRunOf } from './reportOpening'

const thesis = `# TSLA — Investment Dossier (2026-07-25)

Tesla designs, builds, and sells electric vehicles.

**Run metadata:** Ticker TSLA | Modules: earnings (carried forward)

> **ERRATUM (appended 2026-08-10).** The headline return is wrong.

## Table of Contents

- Part I — Investment Committee Decision
- Part II — Cross-Cutting Analysis

---

## §0. Vintage & Carry-Forward Notice

Five of six modules are stamped from an earlier run.

---

# PART I — INVESTMENT COMMITTEE DECISION

## 1. One-Line Decision

Short candidate.

\`\`\`
# PART II — not a heading, this is inside a code block
\`\`\`

# PART II — CROSS-CUTTING ANALYSIS

Run date: 2026-07-25 appears here in the text and stays.

# PART III — SOMETHING NEW

Later.`

const read = openReport(thesis, true)
assert.deepEqual(read.parts.map((part) => part.name), ['Decision', 'Whole picture', 'Something new'])
assert.match(read.intro, /^Tesla designs/, 'the header already says whose report it is')
assert.match(read.intro, /ERRATUM/, 'a correction changes what a number means, so it is never folded away')
assert.doesNotMatch(read.intro, /Run metadata|Contents|Vintage/)
assert.match(read.made, /Run metadata/)
assert.match(read.made, /Five of six modules/)
assert.match(read.parts[0].text, /inside a code block/)
assert.match(read.parts[1].text, /appears here in the text/, 'only the opening is sorted')
assert.doesNotMatch(read.parts[0].text, /PART I —/)

// A file that joins many reports repeats those headings in the middle: it is never cut there.
const joined = openReport(`# Audit Dossier — TSLA\n\n> Deterministic, lossless concatenation of every file.\n\n- Generated: 2026-07-25\n\n## Table of Contents\n\n- one\n\n${thesis}`)
assert.equal(joined.parts.length, 1)
assert.match(joined.parts[0].text, /## Table of Contents/)
assert.match(joined.made, /lossless concatenation[\s\S]*Generated/)

assert.match(openReport('# AKAM — Corrected Investment Dossier (2026-09-15)\n\n## Summary\n\nText').parts[0].text, /^# AKAM — Corrected/)
const bare = 'A note with no headings.\n\nDate: not known.'
assert.deepEqual(openReport(bare), { intro: '', parts: [{ key: '0', name: '', text: bare }], made: '' })

// Every saved thesis: five parts, and no line lost but its title and its contents list.
const runs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../analyses')
let checked = 0
for (const run of fs.existsSync(runs) ? fs.readdirSync(runs) : []) {
  const file = path.join(runs, run, 'final_thesis.md')
  if (!fs.existsSync(file)) continue
  const body = reportIntegrityView(fs.readFileSync(file, 'utf8')).body
  const got = openReport(body, true)
  const shown = new Set([got.intro, got.made, ...got.parts.map((part) => part.text)].join('\n').split('\n').map((line) => line.trim()))
  const contents = /^## Table of Contents[\s\S]*?(?=^#{1,2} )/m.exec(body)?.[0] ?? ''
  const lost = body.replace(contents, '').split('\n').map((line) => line.trim())
    .filter((line) => line && !/^-{3,}$/.test(line) && !shown.has(line) && !/^#{1,2} part /i.test(line))
  assert.ok(lost.length <= 1 && lost.every((line) => /^# .*(?:dossier|thesis)/i.test(line)), `${run}: ${lost.slice(0, 3).join(' | ')}`)
  assert.equal(got.parts.length, 5, run)
  assert.doesNotMatch(got.intro, /PROVISIONAL|^Run date/m, run)
  checked += 1
}

assert.deepEqual(reportHeading({ title: 'Investment Thesis — TSLA', subject: 'TSLA', company: 'Tesla, Inc.', date: '25 Jul 2026' }), { who: 'Tesla, Inc.', what: 'Investment thesis · 25 Jul 2026' })
assert.deepEqual(reportHeading({ title: 'balance sheet survival — Synthesis', subject: 'V', date: '23 Sep 2026' }), { who: 'V', what: 'Balance sheet survival synthesis · 23 Sep 2026' })
assert.deepEqual(reportHeading({ title: 'Company shortlist' }), { who: 'Company shortlist', what: '' })
assert.equal(sentence('intrinsic-dcf'), 'Intrinsic DCF')
assert.equal(wholeRunOf('analyses/TSLA_2026-07-25/final_thesis.md'), 'analyses/TSLA_2026-07-25')
assert.equal(wholeRunOf('analyses/TSLA_2026-07-25/earnings/99_earnings-synthesis.md'), null)

console.log(`reportOpening: ok (${checked} saved reports)`)
