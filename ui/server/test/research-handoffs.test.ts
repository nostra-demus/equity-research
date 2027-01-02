import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { REPO_ROOT } from '../src/config'
import { buildSwarmGraph, downstreamCascade, moduleAncestors } from '../src/roster'
import { specialistDependencies } from '../src/completion'
import { loadCanonicalAgent } from '../src/providers/prompt-loader'

// The orb prompts are the program, and nothing compiles them. These checks read every research orb
// that discovery finds (no module or orb list to maintain, CLAUDE.md §26) and fail when a handoff
// written in prose does not match what the engine and the next orb can actually use.
const AGENTS = path.join(REPO_ROOT, '.claude/agents')
const graph = buildSwarmGraph('research', true)
const moduleNames = graph.modules.map((module) => module.name)
const problems: string[] = []

/** The text of one top-level `# HEADING` block, or '' when the prompt has none. */
function section(body: string, heading: string): string {
  const lines = body.split(/\r?\n/)
  const start = lines.findIndex((line) => line.startsWith(`# ${heading}`))
  if (start < 0) return ''
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => /^# /.test(line))
  return rest.slice(0, end < 0 ? undefined : end).join('\n')
}

for (const module of graph.modules) {
  const agents = Object.values(module.layers).flat()
  const layerOf = new Map(agents.map((agent) => [`${agent.nn}_${agent.slug}.md`, agent.layer]))
  const declared = specialistDependencies(module, 'research')
  const synthesis = agents.find((agent) => agent.isSynthesis)!
  const synthesisBody = fs.readFileSync(path.join(AGENTS, `${synthesis.key}.md`), 'utf8')
  const rollUp = synthesisBody.split(/\r?\n/).filter((line) => /^\s*(\||-|\d+\.)/.test(line)).join('\n')
  const finishedFirst = moduleAncestors(graph, module.name)

  for (const agent of agents) {
    const file = `${agent.nn}_${agent.slug}.md`
    const body = fs.readFileSync(path.join(AGENTS, module.name, file), 'utf8')

    // 1. Every path an orb names in another module must be a real orb there. A renamed or guessed
    //    file reads as "input not available" at run time and nobody notices.
    const crossRef = new RegExp(`(?:^|[^\\w-])(${moduleNames.join('|')})/(\\d\\d_[a-z0-9-]+)`, 'g')
    for (const [, target, stem] of body.matchAll(crossRef)) {
      if (!fs.existsSync(path.join(AGENTS, target, `${stem}.md`))) {
        problems.push(`${agent.key} points at ${target}/${stem}, which does not exist`)
      }
    }

    //    And its module must be one this module waits for. In a full run two modules with no dependency
    //    between them run side by side, so an orb that reads the other one gets a finished file, half a
    //    module or nothing, depending on which was quicker that day. `reads_from` does not order them.
    const asked = section(body, 'RUNTIME INPUTS') + section(body, 'WHAT TO READ')
    for (const [, target] of asked.matchAll(new RegExp(`(?:^|[^\\w-])(${moduleNames.join('|')})/\\d\\d`, 'g'))) {
      if (target === module.name || finishedFirst.has(target)) continue
      problems.push(`${agent.key} reads ${target}, which ${module.name} does not wait for (add it to depends_on)`)
    }
    if (agent.isSynthesis) continue

    // 2. A same-module file listed under RUNTIME INPUTS must also be on the single UPSTREAM_INPUTS
    //    line, because that line is all the reuse planner reads. Otherwise a saved orb is reused
    //    after its input changed.
    const deps = declared.get(file) ?? new Set<string>()
    const inputs = section(body, 'RUNTIME INPUTS').split(/\r?\n/)
      .filter((line) => !line.includes('OUTPUT_PATH')).join('\n')
    for (const [, target, stem] of inputs.matchAll(/(?:([a-z-]+)\/)?(\d\d_[a-z0-9-]+)\.md/g)) {
      const input = `${stem}.md`
      if ((target && target !== module.name) || !layerOf.has(input) || input === file) continue
      if (!deps.has(input)) problems.push(`${agent.key} reads ${input} but its UPSTREAM_INPUTS line does not name it`)
    }

    //    The same holds for an earlier orb named only in the working steps, such as a method line to
    //    read from the triage.
    for (const [, target, stem] of body.matchAll(/(?:([a-z-]+)\/)?(\d\d_[a-z0-9-]+)(?:\.md)?`/g)) {
      const input = `${stem}.md`
      if ((target && target !== module.name) || input === file || deps.has(input)) continue
      const layer = layerOf.get(input)
      const problem = `${agent.key} reads ${input} but its UPSTREAM_INPUTS line does not name it`
      if (layer !== undefined && layer < agent.layer && !problems.includes(problem)) problems.push(problem)
    }

    //    So does the triage when a step only calls it "triage" or `00`.
    const triage = [...layerOf.keys()].find((input) => input.startsWith('00_'))
    if (triage && file !== triage && !deps.has(triage)
      && /(?:from|per|and) (?:the )?(?:`00` )?triage\b|triage \(?`00`/i.test(body)) {
      problems.push(`${agent.key} takes facts from ${triage} but its UPSTREAM_INPUTS line does not name it`)
    }

    // 3. What an orb waits for must finish first.
    for (const input of deps) {
      const layer = layerOf.get(input)
      if (layer === undefined || layer >= agent.layer) {
        problems.push(`${agent.key} (layer ${agent.layer}) needs ${input} (layer ${layer ?? 'none'})`)
      }
    }

    // 4. The module synthesis must name every orb in a list or table, so no finding can drop out unseen.
    if (!rollUp.includes(agent.slug) && !rollUp.includes(agent.name)) {
      problems.push(`${synthesis.key} never lists ${agent.key}`)
    }
  }
}
assert.deepEqual(problems, [], `broken handoffs:\n${problems.join('\n')}`)

// ---- The two orbs added with this test -------------------------------------------------------------
function orb(moduleName: string, slug: string) {
  const module = graph.modules.find((candidate) => candidate.name === moduleName)!
  const agents = Object.values(module.layers).flat()
  const agent = agents.find((candidate) => candidate.slug === slug)
  assert.ok(agent, `${moduleName}/${slug} must be discovered with no roster edit`)
  assert.equal(agent.memoryProfile?.task, `${moduleName}.${slug}`)
  assert.equal(agent.memoryProfile?.maxContextTokens, 3000)
  assert.ok(loadCanonicalAgent(agent.name).tools.includes('Read'))
  const cascade = downstreamCascade(moduleName, slug)
  assert.equal(cascade[0].outputRel, `${agent.key}.md`)
  assert.equal(cascade.at(-1)?.key, 'master/synthesizer', `${slug} must reach the final thesis`)
  return { module, agent, deps: specialistDependencies(module, 'research').get(`${agent.nn}_${slug}.md`) }
}

const solvency = orb('balance-sheet-survival', 'financial-institution-solvency')
const stress = Object.values(solvency.module.layers).flat().find((agent) => agent.slug === 'downside-stress-test')!
assert.ok(solvency.agent.layer < stress.layer, 'capital and funding must be known before they are stressed')
assert.ok(specialistDependencies(solvency.module, 'research').get('06_downside-stress-test.md')
  ?.has('07_financial-institution-solvency.md'), 'the stress test must rerun when the capital read changes')

const runway = orb('business-model', 'industry-and-growth-runway')
for (const need of ['02_business-identity.md', '03_segment-map.md', '08_competitive-map.md', '10_external-dependency.md']) {
  assert.ok(runway.deps?.has(need), `the market read must rerun when ${need} changes`)
}

// The market size and the bank capital limit have to reach the orbs that size growth and payout.
const reads = (key: string, needle: string) =>
  assert.ok(fs.readFileSync(path.join(AGENTS, `${key}.md`), 'utf8').includes(needle), `${key} must read ${needle}`)
for (const key of ['valuation/04_intrinsic-dcf', 'valuation/05_reverse-dcf', 'valuation/07_scenario-and-fair-value',
  'earnings/02_revenue-drivers', 'synthesizer']) reads(key, '13_industry-and-growth-runway')
reads('valuation/04_intrinsic-dcf', 'balance-sheet-survival/07_financial-institution-solvency')

// A module command may only hand its orbs a folder that holds a finished synthesis. Picking the newest folder
// by name alone hands over a module that is still being written.
for (const module of graph.modules) {
  const command = fs.readFileSync(path.join(REPO_ROOT, '.claude/commands/research', `${module.name}.md`), 'utf8')
  assert.ok(!/ls -1d [^\n]*\|\s*head/.test(command), `${module.name} picks an upstream folder without checking that it finished`)

  // And it hands over every module its own module waits for, and no other. A dependency that is waited for but
  // never passed on reads as "not available" to the orb that needs it.
  const label = (name: string) => name[0].toUpperCase() + name.slice(1)
  const handed = [...new Set([...command.matchAll(/([A-Z][a-z-]+) cross-module path: </g)].map(([, name]) => name))].sort()
  assert.deepEqual(handed, module.dependsOn.map(label).sort(), `${module.name}'s command must hand over exactly what it waits for`)
}

console.log(`research handoffs hold across ${graph.modules.length} modules; new orbs discovered and wired`)
