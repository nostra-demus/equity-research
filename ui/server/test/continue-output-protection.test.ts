// Continue reused-output write boundary.
// Run: npx tsx test/continue-output-protection.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  bindPreparedImmutableReusedOutputsForTest,
  potentialOutputLineagePathsForTest,
  providerProtectionPathsForTest,
  providerWritablePaths,
  verifyPreparedImmutableReusedOutputsForTest,
} from '../src/launcher'
import { DATA_DIR, REPO_ROOT } from '../src/config'
import { claudeSandboxSettings } from '../src/providers/claude'
import { codexSandboxConfig } from '../src/providers/codex'
import { createRun } from '../src/registry'
import type { ExpectedAgent, RunState } from '../src/registry'
import type { ProviderLaunchContext, RunProvider } from '../src/providers/types'

const fixtureRoot = path.join(REPO_ROOT, 'analyses', `.continue-output-protection-${process.pid}`)

const executionProfile = (provider: RunProvider) => provider === 'claude'
  ? { key: 'claude:sonnet:default', parentModel: 'sonnet', parentReasoning: 'default' as const }
  : { key: 'codex:gpt-test:default', parentModel: 'gpt-test', parentReasoning: 'default' as const }

const buildRun = (
  provider: RunProvider,
  kind: 'full' | 'module',
  runRoot: string,
  expected: Map<string, ExpectedAgent>,
): RunState => createRun({
  kind,
  ticker: 'ZZIMMUTABLE',
  ...(kind === 'module' ? { module: 'earnings' } : {}),
  provider,
  model: provider === 'claude' ? 'sonnet' : 'gpt-test',
  reasoningLevel: 'default',
  profileKey: provider === 'claude' ? 'claude:sonnet:default' : 'codex:gpt-test:default',
  executionProfile: executionProfile(provider),
  prompt: kind === 'full' ? '/research:full ZZIMMUTABLE' : '/research:earnings ZZIMMUTABLE',
  user: 'tester',
  userVia: 'local',
  runRoot,
  willCommitToMain: true,
  writeTargetsAbs: [],
  coveredModules: kind === 'full' ? ['earnings'] : ['earnings'],
  readDepsAbs: [],
  expected: new Map(expected),
})

const providerContext = (run: RunState, protection: ReturnType<typeof providerProtectionPathsForTest>): ProviderLaunchContext => ({
  prompt: run.prompt,
  kind: run.kind,
  profile: {
    provider: run.provider,
    profileKey: run.profileKey,
    model: run.model,
    reasoningLevel: run.reasoningLevel,
    executionProfile: run.executionProfile,
  },
  cwd: REPO_ROOT,
  additionalWritableDataRoot: DATA_DIR,
  writablePaths: providerWritablePaths(run),
  protectedWritePaths: protection.protectedWritePaths,
  protectedReadPaths: protection.protectedReadPaths,
  readOnlyCapabilityPaths: [],
  env: { PATH: '/bin', NOSTRA_COCKPIT_RUN: '1' },
  guard: { maxTurns: 1, budgetUsd: 1 },
})

try {
  fs.rmSync(fixtureRoot, { recursive: true, force: true })
  fs.mkdirSync(fixtureRoot, { recursive: true })

  // A rerun rewrites the decision, so its FIRST process must be able to finish the publication contract in
  // .claude/commands/research/rerun.md Steps 9A-9D under either provider. TTWO_2026-11-19 (Claude) completed
  // all seven modules and the thesis, then lost the run because these files were read-only.
  {
    const rerunRoot = path.join(fixtureRoot, 'rerun')
    const retired = path.join(rerunRoot, 'zz-retired-module')
    fs.mkdirSync(retired, { recursive: true })
    fs.writeFileSync(path.join(retired, '99_zz-retired-module-synthesis.md'), 'saved\n')
    fs.mkdirSync(path.join(rerunRoot, 'earnings'))
    for (const name of ['01_historical-financials.md', '99_earnings-synthesis.md']) {
      fs.writeFileSync(path.join(rerunRoot, 'earnings', name), 'paid work\n')
    }
    // An uninspectable folder must stay read-only and must not end the scan before later siblings.
    const unreadable = path.join(rerunRoot, 'aa-unreadable')
    fs.mkdirSync(unreadable)
    const realReaddir = fs.readdirSync
    fs.readdirSync = ((target: fs.PathLike, ...rest: unknown[]) => {
      if (String(target) === unreadable) throw Object.assign(new Error('EACCES'), { code: 'EACCES' })
      return (realReaddir as (...args: unknown[]) => unknown)(target, ...rest)
    }) as typeof fs.readdirSync
    const publicationFiles = [
      'verification_report.json', 'verification_report_v2.json', 'pre_mortem.json', 'pre_mortem_v3.json',
      'expectations_gap_v2.json', 'idea_projection_manifest.json', 'idea_3_6m.json', 'idea_admission.json',
      'RUN_METADATA.md', 'RUN_FAILURE.md', '.requires_idea_publication', '.defer_module_memos',
      'final_thesis.md', 'decision_record.json', 'intake/receipt.json',
    ]
    const within = (candidate: string, roots: readonly string[]) => roots.some((root) => (
      candidate === root || candidate.startsWith(`${root}${path.sep}`)))
    const writableUnder = (provider: RunProvider, run: RunState): ((relative: string) => boolean) => {
      const protection = providerProtectionPathsForTest(run)
      if (provider === 'claude') {
        const { allowWrite, denyWrite } = (claudeSandboxSettings(providerContext(run, protection)) as any)
          .sandbox.filesystem
        return (relative) => {
          const candidate = path.join(rerunRoot, relative)
          return within(candidate, allowWrite) && !within(candidate, denyWrite)
        }
      }
      const config = codexSandboxConfig({
        repoRoot: REPO_ROOT, dataRoot: DATA_DIR,
        leaseAuthPath: path.join(fixtureRoot, 'codex-lease', 'auth.json'),
        sourceAuthPath: path.join(fixtureRoot, 'codex-source', 'auth.json'),
        writablePaths: providerWritablePaths(run), protectedWritePaths: protection.protectedWritePaths,
        protectedReadPaths: protection.protectedReadPaths, readOnlyCapabilityPaths: [],
      })
      // Codex resolves the most specific entry, so walk up to the first ancestor the config names.
      return (relative) => {
        for (let at = path.join(rerunRoot, relative); at !== path.dirname(at); at = path.dirname(at)) {
          const access = ['write', 'read', 'deny', 'none']
            .find((value) => config.includes(`${JSON.stringify(at)} = "${value}"`))
          if (access) return access === 'write'
        }
        return false
      }
    }
    for (const provider of ['claude', 'codex'] as const) {
      const rerun = (module: string, coveredModules: string[], swarmId = 'research') => {
        const run = buildRun(provider, 'full', path.relative(REPO_ROOT, rerunRoot), new Map())
        Object.assign(run, {
          kind: 'rerun', module, coveredModules, swarmId,
          writeTargetsAbs: ['final_thesis.md', 'memo.md', 'audit_dossier.md', 'decision_record.json']
            .map((name) => path.join(rerunRoot, name)),
        })
        return writableUnder(provider, run)
      }
      const master = rerun('master', [])
      for (const file of [...publicationFiles, 'earnings/earnings_memo.md', 'earnings/earnings_dossier.md',
        'earnings/99_earnings-synthesis.md']) {
        assert.ok(master(file), `${provider}: the first master process can write ${file}`)
      }
      for (const file of ['earnings/01_historical-financials.md', 'aa-unreadable/x.md',
        'reviews/2099-01-01_decision_review.json']) {
        assert.ok(!master(file), `${provider}: the master process cannot rewrite ${file}`)
      }

      const scoped = rerun('valuation', ['valuation', 'catalyst'])
      for (const file of [...publicationFiles, 'valuation/99_valuation-synthesis.md']) {
        assert.ok(scoped(file), `${provider}: a valuation rerun can write ${file}`)
      }
      for (const file of ['earnings/99_earnings-synthesis.md', 'zz-retired-module/99_zz-retired-module-synthesis.md',
        'aa-unreadable/x.md',
        'reviews/2099-01-01_decision_review.json']) {
        assert.ok(!scoped(file), `${provider}: a valuation rerun cannot write ${file}`)
      }

      // Commodity has no master orb, so not even a Codex continuation used to reach these files.
      const commodity = rerun('supply-demand', ['supply-demand', 'commodity-thesis'], 'commodity')
      for (const file of ['decision_record.json', 'pre_mortem_v2.json', 'commodity-thesis/99_commodity-thesis-synthesis.md']) {
        assert.ok(commodity(file), `${provider}: a commodity rerun can write ${file}`)
      }
      for (const file of ['market-structure/99_market-structure-synthesis.md', 'decisions/x/decision_record.json']) {
        assert.ok(!commodity(file), `${provider}: a commodity rerun cannot write ${file}`)
      }
    }
    fs.readdirSync = realReaddir
  }

  for (const kind of ['full', 'module'] as const) {
    const caseRoot = path.join(fixtureRoot, kind)
    const runRoot = path.relative(REPO_ROOT, caseRoot)
    const reused: ExpectedAgent = {
      key: 'earnings/01_reused', module: 'earnings', name: 'Reused', layer: 1,
      outputRel: 'earnings/01_reused.md',
    }
    const payable: ExpectedAgent = {
      key: 'earnings/02_payable', module: 'earnings', name: 'Payable', layer: 2,
      outputRel: 'earnings/02_payable.md',
    }
    const expected = new Map([[reused.key, reused], [payable.key, payable]])
    const reusedAbs = path.join(caseRoot, reused.outputRel)
    const payableAbs = path.join(caseRoot, payable.outputRel)
    fs.mkdirSync(path.dirname(reusedAbs), { recursive: true })
    fs.writeFileSync(reusedAbs, 'lineage-attested reused bytes\n')
    fs.writeFileSync(payableAbs, 'old payable bytes may be replaced\n')

    const protections = new Map<RunProvider, ReturnType<typeof providerProtectionPathsForTest>>()
    for (const provider of ['claude', 'codex'] as const) {
      const run = buildRun(provider, kind, runRoot, expected)
      bindPreparedImmutableReusedOutputsForTest(run, [reused.key])
      verifyPreparedImmutableReusedOutputsForTest(run)

      const protection = providerProtectionPathsForTest(run)
      protections.set(provider, protection)
      assert.ok(protection.protectedWritePaths.includes(reusedAbs),
        `${provider} ${kind} Continue protects an already-paid exact output`)
      assert.ok(!protection.protectedWritePaths.includes(payableAbs),
        `${provider} ${kind} Continue leaves the payable exact output writable`)
      assert.ok(!potentialOutputLineagePathsForTest(run).includes(reused.outputRel),
        `${provider} ${kind} Continue cannot re-attest a reused output`)
      assert.ok(potentialOutputLineagePathsForTest(run).includes(payable.outputRel),
        `${provider} ${kind} Continue still settles newly payable output lineage`)

      if (provider === 'claude') {
        const settings: any = claudeSandboxSettings(providerContext(run, protection))
        assert.ok(settings.sandbox.filesystem.denyWrite.includes(reusedAbs),
          'Claude OS-denies writes to the reused exact file')
        assert.ok(!settings.sandbox.filesystem.denyWrite.includes(payableAbs),
          'Claude does not deny the payable exact file')
      } else {
        const config = codexSandboxConfig({
          repoRoot: REPO_ROOT,
          dataRoot: DATA_DIR,
          leaseAuthPath: path.join(fixtureRoot, 'codex-lease', 'auth.json'),
          sourceAuthPath: path.join(fixtureRoot, 'codex-source', 'auth.json'),
          writablePaths: providerWritablePaths(run),
          protectedWritePaths: protection.protectedWritePaths,
          protectedReadPaths: protection.protectedReadPaths,
          readOnlyCapabilityPaths: [],
        })
        assert.ok(config.includes(`${JSON.stringify(reusedAbs)} = "read"`),
          'Codex reduces the reused exact file from its writable parent to read-only')
        assert.ok(!config.includes(`${JSON.stringify(payableAbs)} = "read"`),
          'Codex leaves the payable exact file under the writable parent')
      }
    }
    assert.deepEqual(
      protections.get('claude')?.protectedWritePaths,
      protections.get('codex')?.protectedWritePaths,
      `${kind} Continue gives Claude and Codex the identical immutable-output boundary`,
    )

    const tamperRun = buildRun('codex', kind, runRoot, expected)
    bindPreparedImmutableReusedOutputsForTest(tamperRun, [reused.key])
    fs.writeFileSync(reusedAbs, 'tampered reused bytes\n')
    assert.throws(
      () => verifyPreparedImmutableReusedOutputsForTest(tamperRun),
      /reused Continue output changed across the paid child boundary/,
      `${kind} Continue fails its post-child exact-byte proof after any reused-output change`,
    )
  }

  const launcherSource = fs.readFileSync(path.join(REPO_ROOT, 'ui/server/src/launcher.ts'), 'utf8')
  assert.match(launcherSource,
    /await transaction\.activate\(\)[\s\S]*?bindPreparedImmutableReusedOutputs\(run, transaction\.preparation\.doneOrbKeys\)/,
    'every prepared Continue binds its immutable reused-output set before provider construction')
  assert.match(launcherSource,
    /function captureRunOutputLineage[\s\S]*?verifyPreparedImmutableReusedOutputs\(run\)[\s\S]*?captureOutputLineageAttempt/,
    'the final synchronous pre-spawn boundary verifies immutable reused bytes')
  assert.match(launcherSource,
    /function settleRunOutputLineage[\s\S]*?verifyPreparedImmutableReusedOutputs\(run\)[\s\S]*?settleOutputLineageAttempt/,
    'the post-process-extinction boundary verifies immutable reused bytes before settlement')

  console.log('continue output protection tests passed')
} finally {
  fs.rmSync(fixtureRoot, { recursive: true, force: true })
}
