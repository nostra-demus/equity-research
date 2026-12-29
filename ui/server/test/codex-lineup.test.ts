import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  CODEX_BUILT_IN_LINEUP,
  codexLineup,
  codexLineupFromCatalogue,
  codexModelLabel,
  resolveCodexProfile,
  setCodexLineup,
  type CodexCatalogueModel,
} from '../src/providers/codex-contract'
import { adoptCodexCatalogue, loadRememberedCodexLineup } from '../src/providers/codex-lineup'
import {
  assertCodexModelsOffered,
  codexAvailabilityFromError,
  codexProviderAdapter,
  createCodexProbeCoordinator,
} from '../src/providers/codex'

// The list Codex CLI 0.180.0 really prints (`codex debug models`), cut down to the fields the cockpit reads.
const real: CodexCatalogueModel[] = JSON.parse(
  fs.readFileSync(new URL('./fixtures/codex-models-0.180.0.json', import.meta.url), 'utf8'),
).models
const model = (slug: string, priority: number, extra: Record<string, unknown> = {}): CodexCatalogueModel => ({
  ...real.find((row) => row.slug === 'gpt-6.2-sol'), slug, priority, ...extra,
})
const keys = (models: CodexCatalogueModel[]) => codexLineupFromCatalogue(models)?.options.map((option) => option.key)

// 1. Today's list gives today's newest models. The retired 5.6 family is never offered again.
assert.deepEqual(codexLineupFromCatalogue(real), CODEX_BUILT_IN_LINEUP, 'the built-in list is stale: refresh it from the account list')
assert.deepEqual(codexLineupFromCatalogue(real)!.options.map((option) => option.label), [
  'GPT-6.2 Sol + GPT-6.1 Terra', 'GPT-6.2 Sol only', 'GPT-6.3 Astra only',
])

// 2. A model released tomorrow is used with nobody editing the code, and version numbers are compared as
// numbers (6.10 is newer than 6.2).
assert.deepEqual(keys([...real, model('gpt-6.10-sol', 0)]), [
  'codex|gpt-6.10-sol:max|gpt-6.1-terra:xhigh', 'codex|gpt-6.10-sol:max|gpt-6.10-sol:max',
], 'an older Astra that OpenAI ranks below the new Sol is no longer worth offering')
assert.deepEqual(keys([...real, model('gpt-7-terra', 4)])?.[0], 'codex|gpt-6.2-sol:max|gpt-7-terra:xhigh')

// 3. A model this account cannot use is skipped in favour of the newest one it can.
for (const unusable of [
  { visibility: 'hide' }, { supported_in_api: false }, { multi_agent_version: 'v1' }, { supports_search_tool: false },
  { supports_parallel_tool_calls: false }, { upgrade: { model: 'gpt-9-sol' } },
]) assert.equal(keys([...real, model('gpt-8-sol', 0, unusable)])?.[0], 'codex|gpt-6.2-sol:max|gpt-6.1-terra:xhigh')

// 4. Renamed families still work. Research is never handed to a smaller model silently.
assert.deepEqual(keys([model('gpt-9-nova', 1), model('gpt-9-luna', 5)]), ['codex|gpt-9-nova:max|gpt-9-nova:max'])
assert.equal(keys([model('gpt-9-sol', 1, { supported_reasoning_levels: [{ effort: 'medium' }, { effort: 'high' }] })])?.[0],
  'codex|gpt-9-sol:high|gpt-9-sol:high', 'the deepest level on offer, never a guess')
assert.equal(codexLineupFromCatalogue(real.filter((row) => row.visibility === 'hide')), null)
assert.equal(codexModelLabel('gpt-6.2-sol'), 'GPT-6.2 Sol')

// 5. The list is remembered across restarts, and a damaged or useless one changes nothing.
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-codex-lineup-'))
try {
  const file = path.join(folder, 'codex-models.json')
  assert.ok(adoptCodexCatalogue([...real, model('gpt-7-sol', 0)], file))
  assert.equal(codexProviderAdapter.profile.defaultProfileKey, 'codex|gpt-7-sol:max|gpt-6.1-terra:xhigh')
  assert.equal(codexProviderAdapter.profile.profiles[0].label, 'GPT-7 Sol + GPT-6.1 Terra', 'the popup follows the live list')
  assert.equal(adoptCodexCatalogue([], file), null)
  assert.equal(resolveCodexProfile({}).model, 'gpt-7-sol', 'an unusable list never replaces a good one')
  setCodexLineup(CODEX_BUILT_IN_LINEUP)
  assert.equal(loadRememberedCodexLineup(file)?.newest.sol, 'gpt-7-sol')
  assert.equal(codexLineup().newest.sol, 'gpt-7-sol')
  setCodexLineup(CODEX_BUILT_IN_LINEUP)
  fs.writeFileSync(file, '{')
  assert.equal(loadRememberedCodexLineup(file), null)
  assert.equal(codexLineup(), CODEX_BUILT_IN_LINEUP)
} finally { fs.rmSync(folder, { recursive: true, force: true }) }

// 6. The bug behind "it keeps checking": OpenAI had retired both pinned models, and that definite answer was
// reported as "not known yet", so the popup asked again for ever. It is now a plain no with the way forward.
const retired = resolveCodexProfile({ profileKey: 'codex|gpt-5.6-sol:max|gpt-5.6-terra:xhigh' })
assert.equal(retired.model, 'gpt-5.6-sol', 'a run that began on an older model keeps its own identity')
const gone = real.filter((row) => !String(row.slug).startsWith('gpt-5.6'))
let refusal: unknown
try { assertCodexModelsOffered(gone, retired) } catch (error) { refusal = error }
assert.deepEqual(codexAvailabilityFromError(refusal), {
  available: false,
  availability: 'unavailable',
  reason: 'GPT-5.6 Sol is not offered to this ChatGPT account. Newest models offered now: GPT-6.2 Sol + GPT-6.1 Terra.',
})

// 7. A launch is proved for the exact models it will use. The proof used to be made for the default choice, so
// a run on any other choice was refused after the check had passed.
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-codex-proof-'))
  try {
    const asked: Array<string | undefined> = []
    const coordinator = createCodexProbeCoordinator({
      probe: async (_env, _root, options) => {
        asked.push(options?.profileKey)
        return {
          command: process.execPath, commandIdentity: 'fixture', cliVersion: 'codex-cli 0.180.0', models: real,
          ...(options?.retainAuthLease ? { authLease: { arm() {}, assertValid() {}, cleanup() {} } as any } : {}),
        }
      },
    })
    const env = { PATH: process.env.PATH, HOME: home, CODEX_HOME: home, CODEX_BIN: process.execPath }
    const other = codexProviderAdapter.profile.profiles[2].key
    const proofId = '00000000-0000-4000-8000-000000000001'
    assert.equal((await coordinator.getAvailability({ refresh: true, proofId }, env, home, other)).available, true)
    assert.equal((await coordinator.probeForLaunch(env, home, other, proofId)).cliVersion, 'codex-cli 0.180.0')
    await coordinator.getAvailability({ refresh: true }, env, home)
    assert.deepEqual(asked, [other, undefined], 'one proof per launch, and a display check is tied to no profile')
  } finally { fs.rmSync(home, { recursive: true, force: true }) }
}

console.log('codex-lineup: the newest usable models are followed, remembered and proved by exact name')
