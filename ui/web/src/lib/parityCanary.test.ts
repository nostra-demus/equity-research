import assert from 'node:assert/strict'
import { CODEX_EXECUTION_PROFILE } from './testProfiles'
import { codexParityCanarySelection, providerParityCanaryPrefill, providerParityCanaryResponseMatches, providerParityCanaryRunRootIsValid, providerParityCanarySubject } from './parityCanary'

const runRoot = 'analyses/provider-parity/2026-08-23/codex/AMZN_2026-08-23'
const freezeReceipt = 'analyses/provider-parity/2026-08-23/freeze/AMZN_2026-08-23.json'
assert.equal(providerParityCanarySubject(runRoot), 'AMZN')
assert.equal(providerParityCanaryRunRootIsValid(runRoot), true)
assert.equal(providerParityCanaryRunRootIsValid('analyses/provider-parity/2026-08-23/codex/AMZN_2026-08-23/extra'), false)
assert.equal(providerParityCanarySubject('analyses/provider-parity/codex/not-a-bound-root'), null)
assert.deepEqual(providerParityCanaryPrefill(`?parityCanary=codex&runRoot=${encodeURIComponent(runRoot)}&freezeReceipt=${encodeURIComponent(freezeReceipt)}`), { runRoot, freezeReceipt })
assert.equal(providerParityCanaryPrefill(`?parityCanary=claude&runRoot=${encodeURIComponent(runRoot)}&freezeReceipt=${encodeURIComponent(freezeReceipt)}`), null)

const receipt = {
  provider: 'codex',
  profileKey: CODEX_EXECUTION_PROFILE.key,
  model: CODEX_EXECUTION_PROFILE.parentModel,
  reasoningLevel: CODEX_EXECUTION_PROFILE.parentReasoning,
  executionProfile: CODEX_EXECUTION_PROFILE,
}
const option = { key: receipt.profileKey, label: '6.2 Sol + 6.1 Terra', description: 'Best quality', model: receipt.model, reasoningLevel: receipt.reasoningLevel, executionProfile: CODEX_EXECUTION_PROFILE }
const codex = { provider: 'codex' as const, enabled: true, available: true, checked: true, status: 'available', defaultProfileKey: option.key, profiles: [option] }
const selection = codexParityCanarySelection({ claude: { ...codex, provider: 'claude' }, codex, catalogState: 'valid' })!
const response = { runId: 'run-1', preflight: { kind: 'full', ticker: 'AMZN', ...receipt } }
assert.equal(providerParityCanaryResponseMatches(response, 'AMZN', selection), true)
assert.equal(providerParityCanaryResponseMatches({ ...response, runId: '' }, 'AMZN', selection), false)
assert.equal(providerParityCanaryResponseMatches({ ...response, provider: 'claude' }, 'AMZN', selection), false, 'outer contradictions cannot be laundered by the preflight')
assert.equal(providerParityCanaryResponseMatches({ ...response, preflight: { ...response.preflight, model: 'rolled-model' } }, 'AMZN', selection), false)
assert.equal(providerParityCanaryResponseMatches({ ...response, preflight: { ...response.preflight, ticker: 'MSFT' } }, 'AMZN', selection), false)
assert.equal(selection.expectedProfileKey, option.key, 'the canary follows the server default')

console.log('parityCanary.test.ts: deep-link and exact launch receipt guards passed')
