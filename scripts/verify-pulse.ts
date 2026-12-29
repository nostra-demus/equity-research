// Live verifier for the commodity pulse sources (frameworks/commodity/pulse_sources.json). Does
// EXACTLY what production does: it calls the production getPulse() against a throwaway state folder and
// prints, per subject, what the tile will and will not be able to say — the price and its last move, the
// year of closes, the tight-or-plentiful read, and the funds' position. A dash is an honest absence, so a
// column of dashes means that source has changed. Informational by default (exit 0); --strict exits 1 when
// a subject lacks something its config asks for.
//
// Run: npx tsx scripts/verify-pulse.ts [pulse_sources.json] [--out results.json] [--strict]

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPulse, loadPulseConfig } from '../ui/server/src/news/commodity-pulse'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_CONFIG = path.join(REPO_ROOT, 'frameworks', 'commodity', 'pulse_sources.json')

async function main() {
  const args = process.argv.slice(2)
  const outIdx = args.indexOf('--out')
  const outPath = outIdx > -1 ? args[outIdx + 1] : ''
  const positional = args.filter((a, i) => !a.startsWith('--') && (outIdx < 0 || i !== outIdx + 1))
  const configPath = positional[0] ? path.resolve(positional[0]) : DEFAULT_CONFIG
  const cfg = loadPulseConfig(configPath)
  if (!cfg) {
    console.error(`could not load/parse ${configPath}`)
    process.exit(1)
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-pulse-'))
  try {
    const snap = await getPulse('verify', {
      stateDir, repoRoot: path.dirname(configPath),
      manifest: { id: 'verify', wire: { pulse: path.basename(configPath) } },
    })
    const gaps: string[] = []
    for (const [subject, src] of Object.entries(cfg.subjects)) {
      const { price, trend, cot } = snap?.subjects[subject] ?? {}
      const curve = price?.curve
      if (src.cnbc && !price) gaps.push(`${subject}:price`)
      if (price && !trend) gaps.push(`${subject}:year`)
      if (price && src.contractsPerYear && !curve) gaps.push(`${subject}:curve`)
      if (src.cotCode && !cot) gaps.push(`${subject}:funds`)
      console.error(`${subject.padEnd(12)} ` + [
        price ? `${price.last} ${price.unit}, ${price.change_pct ?? '–'}% ${price.settled ? `on ${price.settle_date}` : 'live'} (${price.label ?? price.symbol})` : 'price –',
        trend ? `year ${trend.change_pct}% since ${trend.from}` : 'year –',
        curve ? `${curve.state} ${curve.spread_pct}% (${curve.near} vs ${curve.far})` : 'curve –',
        cot ? `funds ${cot.net_share_pct}% net, rank ${cot.percentile ?? '–'} of ${cot.weeks} weeks (${cot.market}, ${cot.report_date})` : 'funds –',
      ].join(' | '))
    }
    console.error(`\n=== ${gaps.length ? `MISSING: ${gaps.join(', ')}` : 'every configured read resolved'} ===`)
    if (outPath) fs.writeFileSync(outPath, JSON.stringify(snap, null, 2) + '\n')
    if (args.includes('--strict') && (gaps.length || snap?.stale !== false)) process.exitCode = 1
  } finally {
    fs.rmSync(stateDir, { recursive: true, force: true })
  }
}

main()
