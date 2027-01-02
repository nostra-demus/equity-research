// What happens to a finished report when one of its inputs turns up late, never, or from an older run?
//
// `down` reads `up`. Only one of its orbs (02) does so directly, 03 builds on 02, and 01 needs neither. Each
// case below puts files on disk in the order a real run would and asks the planner what must run again. The
// point is that no verdict is ever rebuilt on an orb that read a missing or replaced input, and that nothing
// else is paid for twice. A real run did the first: governance ran beside the survival module, missed its
// debt stack, and reported year-end leverage as stable while survival reported it rising.
// Isolated in a temp repo, no CLI and no spend. Run: npx tsx test/late-upstream-inputs.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fs.mkdtempSync(path.join(os.tmpdir(), 'late-inputs-'))
process.env.ENGINE_REPO_ROOT = REPO
process.env.ENGINE_STATE_DIR = path.join(REPO, '.state')

function write(rel: string, body: string, minutesAgo = 0) {
  const abs = path.join(REPO, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, body)
  const at = new Date(Date.now() - minutesAgo * 60_000)
  fs.utimesSync(abs, at, at)
}
const orb = (name: string, layer: number, extra = '', body = 'body') => `---\nname: ${name}\nlayer: ${layer}\n${extra}---\n# ${name}\n${body}\n`
write('.claude/agents/up/00_triage.md', orb('up-triage', 0, 'fail_fast: true\n'))
write('.claude/agents/up/01_stack.md', orb('up-stack', 1))
write('.claude/agents/up/99_up-synthesis.md', orb('up-synthesis', 99, 'depends_on: []\n'))
write('.claude/agents/down/01_own.md', orb('down-own', 1))
write('.claude/agents/down/02_reader.md', orb('down-reader', 1, '', '- `UPSTREAM_INPUTS` — none required in-module. Optionally cross-module: `up/01_stack.md`.'))
write('.claude/agents/down/03_follow.md', orb('down-follow', 2, '', '- `UPSTREAM_INPUTS` — `02_reader.md`.'))
write('.claude/agents/down/99_down-synthesis.md', orb('down-synthesis', 99, 'depends_on: [up]\n'))

const day = (offset: number) => {
  const d = new Date(Date.now() + offset * 86_400_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const TODAY = day(0)
const YESTERDAY = day(-1)
const TWO_AGO = day(-2)
const up = (root: string, minutesAgo = 0) => {
  write(`${root}/up/00_triage.md`, '# Triage\n\nVerdict: Sufficient\n', minutesAgo)
  write(`${root}/up/01_stack.md`, '# Stack\n', minutesAgo)
  write(`${root}/up/99_up-synthesis.md`, '# Up\n', minutesAgo)
}
const down = (root: string, minutesAgo = 0, synthesis = true) => {
  for (const file of ['01_own', '02_reader', '03_follow']) write(`${root}/down/${file}.md`, `# ${file}\n`, minutesAgo)
  if (synthesis) write(`${root}/down/99_down-synthesis.md`, '# Down\n', minutesAgo)
}

const { thesisPlan, prepareModuleResume } = await import('../src/completion')
const { hasFailFastModuleOutcome, buildSwarmGraph } = await import('../src/roster')
const entry = (ticker: string, module = 'down') => thesisPlan(ticker).modules.find((m) => m.module === module)!

/** The reader, the orb that builds on it, and the verdict run again. The orb that needed neither is kept. */
function readersRunAgain(ticker: string, why: string) {
  const plan = entry(ticker)
  assert.equal(plan.state, 'partial', why)
  assert.deepEqual(plan.doneOrbKeys, ['down/01_own'], `${why}: only the orb that never read it is reused`)
  assert.equal(plan.willRunAgents, 3, `${why}: 02, 03 and the synthesis are what is paid for`)
}
function allReused(ticker: string, why: string) {
  const plan = thesisPlan(ticker)
  assert.ok(plan.reuse.includes('down'), why)
}

// ---- delayed: the upstream finished after the reader had already run -------------------------------
{
  const root = `analyses/LATE_${TODAY}`
  down(root, 30)
  up(root, 10)
  readersRunAgain('LATE', 'the upstream landed twenty minutes after its reader')
  prepareModuleResume('LATE', 'down', undefined, thesisPlan('LATE'))
  assert.deepEqual(fs.readdirSync(path.join(REPO, root, 'down')).filter((file) => file.endsWith('.md') && /^\d\d/.test(file)),
    ['01_own.md'], 'the outdated reports are gone from the folder, so the pipeline cannot skip them as done')

  // The rerun itself settles it: nothing is asked for a second time.
  down(root, 0)
  allReused('LATE', 'once its readers have run on the finished upstream, the module is done')

  const halted = `analyses/LATEPART_${TODAY}`
  down(halted, 30, false)
  up(halted, 10)
  readersRunAgain('LATEPART', 'a module that stopped before its synthesis')

  const inOrder = `analyses/INORDER_${TODAY}`
  up(inOrder, 30)
  down(inOrder, 10)
  allReused('INORDER', 'an upstream that finished first changes nothing')
  console.log('✅ delayed upstream: its readers, and what builds on them, run again exactly once')
}

// ---- absent: no upstream, half an upstream, and one that was stopped for lack of data --------------
{
  const root = `analyses/NONE_${YESTERDAY}`
  down(root)
  assert.deepEqual(thesisPlan('NONE').run, ['up', 'down'], 'the missing upstream runs, so its reader cannot be reused')
  readersRunAgain('NONE', 'the reader ran with no upstream at all')

  const half = `analyses/HALF_${TODAY}`
  write(`${half}/up/01_stack.md`, '# Stack\n', 30)
  down(half, 10)
  assert.equal(entry('HALF', 'up').state, 'partial', 'files without a synthesis are not a finished upstream')
  readersRunAgain('HALF', 'the reader ran beside a half-written upstream')

  // "Insufficient" is the upstream's final answer for this data. Nothing will arrive, so nothing is repaid.
  const stopped = `analyses/STOPPED_${TODAY}`
  write(`${stopped}/up/00_triage.md`, '# Triage\n\nVerdict: Insufficient\n', 30)
  down(stopped, 10)
  assert.ok(hasFailFastModuleOutcome(path.join(REPO, stopped, 'up'), buildSwarmGraph().modules.find((m) => m.name === 'up')))
  allReused('STOPPED', 'an upstream stopped at its triage leaves its reader alone')
  console.log('✅ absent upstream: the reader waits for one that will run and is left alone by one that will not')
}

// ---- reused: an older upstream is fine, a newer one is not ------------------------------------------
{
  up(`analyses/OLDER_${TWO_AGO}`)
  down(`analyses/OLDER_${YESTERDAY}`)
  assert.deepEqual(thesisPlan('OLDER').reuse, ['up', 'down'], 'the reader ran after the reused upstream: both are kept')

  down(`analyses/NEWER_${TWO_AGO}`)
  up(`analyses/NEWER_${YESTERDAY}`)
  readersRunAgain('NEWER', 'the reused upstream is a day newer than its reader')

  // A copied folder keeps its own date, so carrying an old upstream into today's run is not a new input.
  const carried = `analyses/CARRIED_${TODAY}`
  up(carried)
  write(`${carried}/up/CARRIED_FORWARD.md`, `<!-- carried-from: analyses/CARRIED_${TWO_AGO} | run-date: ${TWO_AGO} -->\n`)
  down(`analyses/CARRIED_${YESTERDAY}`)
  allReused('CARRIED', 'an upstream carried from two days ago is older than yesterday\'s reader')
  console.log('✅ reused upstream: compared by the date it was researched, not the date it was copied')
}

// ---- the module command: which upstream folders does it hand to its orbs? ---------------------------
{
  const command = fs.readFileSync(fileURLToPath(new URL('../../../.claude/commands/research/management-governance.md', import.meta.url)), 'utf8')
  const block = command.match(/```\n(if \[ "\$\{NOSTRA_EXACT_MODULE_RESUME:-\}" = "1" \]; then\n {2}EXACT_INPUTS=[\s\S]*?)```/)?.[1]
  assert.ok(block, 'the command still resolves its upstream folders in one shell block')
  const older = `analyses/GOV_${TWO_AGO}/balance-sheet-survival`
  const current = `analyses/GOV_${TODAY}`
  const survival = (env: Record<string, string> = {}) => /balance-sheet-survival=(.*)/.exec(execFileSync('bash', ['-c',
    block.replaceAll('${ARGUMENTS}', 'GOV')], { cwd: REPO, encoding: 'utf8', env: { PATH: process.env.PATH!, RUN_ROOT: current, ...env } }))![1]
  const chain = { NOSTRA_CONTINUATION_RUN_ROOT: current }
  const exact = { NOSTRA_EXACT_MODULE_RESUME: '1', NOSTRA_EXACT_MODULE_INPUTS: 'earnings,balance-sheet-survival' }

  assert.equal(survival(), '', 'absent: nothing is handed over')
  write(`${older}/99_balance-sheet-survival-synthesis.md`, '# done\n')
  write(`${current}/balance-sheet-survival/01_capital-structure-and-leverage.md`, '# still being written\n')
  assert.equal(survival(), `${older}/`, 'delayed: a standalone run uses the last finished folder, not the half-written newer one')
  assert.equal(survival(chain), '', 'delayed: a full run never reaches back to an older run')
  assert.equal(survival(exact), '', 'delayed: a named input still has to be finished')
  write(`${current}/balance-sheet-survival/99_balance-sheet-survival-synthesis.md`, '# done\n')
  for (const env of [{}, chain, exact]) {
    assert.equal(survival(env), `${current}/balance-sheet-survival/`, 'reused: a finished folder in this run is handed over')
  }
  console.log('✅ the governance command hands over finished survival folders only')

  // Valuation needs the same survival files, for net debt and for a bank's payout limit.
  const valuation = fs.readFileSync(fileURLToPath(new URL('../../../.claude/commands/research/valuation.md', import.meta.url)), 'utf8')
    .match(/```\n(if \[ -n "\$\{NOSTRA_CONTINUATION_RUN_ROOT:-\}" \]; then\n[\s\S]*?)```/)?.[1]
  assert.ok(valuation, 'the valuation command still resolves its upstream folders in one shell block')
  const handed = (env: Record<string, string> = {}) => /balance-sheet-survival=(.*)/.exec(execFileSync('bash', ['-c',
    valuation.replaceAll('${ARGUMENTS}', 'GOV')], { cwd: REPO, encoding: 'utf8', env: { PATH: process.env.PATH!, ...env } }))![1]
  assert.equal(handed(chain), `${current}/balance-sheet-survival/`, 'a full run hands valuation the finished survival folder')
  fs.rmSync(path.join(REPO, current, 'balance-sheet-survival/99_balance-sheet-survival-synthesis.md'))
  assert.equal(handed(chain), '', 'and never a half-written one')
  assert.equal(handed(), `${older}/`, 'a standalone run uses the last finished folder')
  console.log('✅ the valuation command hands over finished survival folders only')
}

fs.rmSync(REPO, { recursive: true, force: true })
console.log('late upstream inputs: delayed, absent and reused cases all hold')
