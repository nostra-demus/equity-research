import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const result = spawnSync(process.execPath, [path.join(webRoot, 'scripts', 'build-snapshot.mjs')], {
  cwd: webRoot,
  encoding: 'utf8',
})
assert.equal(result.status, 0, result.stderr || result.stdout)

const snapshot = JSON.parse(readFileSync(path.join(webRoot, 'public', 'data', 'snapshot.json'), 'utf8'))
const modules = snapshot.swarmGraph?.modules ?? []
assert.ok(modules.length > 0, 'the static research graph must contain modules')
assert.ok(modules.every((module) => typeof module.exactResume === 'boolean'), 'every static module must carry exactResume')
assert.equal(modules.find((module) => module.name === 'management-governance')?.exactResume, true,
  'the exact-resume management-governance module must stay marked true')

// The static showcase must describe a saved check the way the live server does: a module's own plain name
// travels with it, and a run carries what its post-lock review concluded. The source of truth for both is
// the repository itself, so the expectation is read from there, not written down here.
const repoRoot = path.resolve(webRoot, '..', '..')
const screener = snapshot.swarmGraphs?.screener?.modules ?? []
assert.ok(screener.length > 0, 'the static screener graph must contain modules')
for (const module of screener) {
  const synthesis = readFileSync(path.join(repoRoot, '.claude', 'agents', 'screener', module.name, `99_${module.name}-synthesis.md`), 'utf8')
  const declared = /^stage_label:\s*(.+)$/m.exec(synthesis.split(/^---$/m)[1] || '')?.[1].trim()
  assert.equal(module.label, declared, `${module.name}: the static label must be the module's own stage_label`)
}
assert.ok(screener.some((module) => module.label), 'at least one screener module names itself')
assert.ok(modules.every((module) => !('label' in module)), 'no research module declares a label, so none may appear')
for (const [sig, run] of Object.entries(snapshot.screenerRuns ?? {})) {
  assert.ok('integrityReview' in run, `${sig}: the static run must say whether a review exists`)
  if (!run.integrityReview) continue
  const onDisk = JSON.parse(readFileSync(path.join(repoRoot, 'screener', 'runs', sig, run.integrityReview.file), 'utf8'))
  assert.equal(run.integrityReview.routing, onDisk.routing, `${sig}: the static review must carry the review's own routing`)
  assert.equal(run.integrityReview.confidence_note, typeof onDisk.confidence_note === 'string' ? onDisk.confidence_note.trim() : null)
  assert.equal(run.integrityReview.reviewer, typeof onDisk.reviewer === 'string' ? onDisk.reviewer.trim() : null, `${sig}: the static review must name the check that wrote it`)
}

console.log('build-snapshot.test.mjs: static exact-resume, stage-label and review truth passed')
