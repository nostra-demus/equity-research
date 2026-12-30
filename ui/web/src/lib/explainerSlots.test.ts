// No paragraph explains the page (DESIGN.md §12). Each class below was a slot whose only job was to hold a
// sentence of explanation under a heading, a form or a button: what the control does, what happens behind
// the scenes, how to read the picture. The owner asked for all of it to go ("remove fluff and make pages
// cleaner so we set the best format"), so the words became tooltips or were dropped and the slots were
// deleted. This reads every component and stylesheet and fails when one of those slots comes back.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((name) => /\.(tsx|css)$/.test(name))

/** The retired slot, and where its words went. */
const RETIRED: Record<string, string> = {
  tpp__hint: 'the run plan: its rows and pills carry their own tooltips',
  'tpp__intake-note': 'the run plan: what the new-data check did is on the plan itself',
  iplan__foot: 'the new-data plan: each button says in its tooltip what it opens and that nothing spends yet',
  vpg__sub: 'the valuation playground: the header is the company and the answer',
  vpg__savenote: 'the valuation playground: the tooltip of "Save my view"',
  promptbanner__blurb: 'the report reader: the banner names the step, not what a step is',
  stopctl__note: 'the Status menu: the tooltip of "Stop everything"',
  scorewhy__rwhy: 'the news event page: each score row carries its reason as a tooltip',
  newschat__rule: 'the news chat: no rule line under the input',
  newscheck__sub: '"Check a news event": the form starts at its field',
  'dneed__filing-copy': 'the data requests panel: the tooltip of "Add filing"',
  dpipe__sub: 'the data pipeline panel: the title is enough',
  diag__sub: 'the news scanner panel: the title is enough',
  review__sub: 'batch review: each button already shows its own keyboard letter',
}

assert.ok(files.length > 150, 'the components and stylesheets were found and read')
for (const name of files) {
  const text = fs.readFileSync(path.join(src, name), 'utf8')
  for (const [slot, went] of Object.entries(RETIRED)) {
    assert.ok(!new RegExp(`(?<![\\w-])${slot}(?![\\w-])`).test(text), `${name} brings back .${slot}. ${went}`)
  }
}

console.log('explainerSlots: no slot that only held an explaining sentence has come back')
