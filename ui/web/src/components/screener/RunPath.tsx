import type { CSSProperties, ReactNode } from 'react'
import type { PathKind, PathStep, RunPath as RunPathModel, StepState } from '../../lib/runPath'
import './runpath.css'

// A finished event check as a path of steps: what passed, where it stopped, and why in one line
// (DESIGN.md §10, "The event check"). The path itself comes from lib/runPath; this file only draws it. Every state is said in
// words under its step, so the colour and the mark are never the only signal.

const TONE: Record<PathKind, 'bad' | 'hold' | 'good' | 'quiet'> = { rejected: 'bad', held: 'hold', backed: 'good', partial: 'quiet', empty: 'quiet' }
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

function Mark({ state, n }: { state: StepState; n: number }) {
  const svg = { width: 18, height: 18, viewBox: '0 0 18 18', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  if (state === 'passed') return <svg {...svg}><path d="M4 9.5l3.2 3.2L14 5.8" /></svg>
  if (state === 'broke') return <svg {...svg}><path d="M5 5l8 8M13 5l-8 8" /></svg>
  if (state === 'held') return <svg {...svg}><path d="M6.5 4.5v9M11.5 4.5v9" /></svg>
  return <span className="runpath__num" aria-hidden>{n}</span>
}

function ChipMark({ kind }: { kind: PathKind }) {
  const state: StepState | null = kind === 'rejected' ? 'broke' : kind === 'backed' ? 'passed' : kind === 'held' ? 'held' : null
  if (!state) return null
  return <span className="runpath__chipmark"><Mark state={state} n={0} /></span>
}

export function RunPath({ path, headline, original, facts, onOpenStep, tools, actions, hint, after }: {
  path: RunPathModel
  /** The news this check was run on. */
  headline: string
  /** The headline in its own language, when `headline` is a translation of it. */
  original?: string | null
  /** Short facts beside the outcome: where the news came from, when it was checked. */
  facts: string[]
  onOpenStep: (step: PathStep) => void
  /** Buttons at the top right (read the review, show how it ran). */
  tools?: ReactNode
  /** Run controls for a check that can go on (continue, override). */
  actions?: ReactNode
  hint?: string | null
  /** A line under the reason: what a person did with the idea after this check. */
  after?: string | null
}) {
  const tone = TONE[path.kind]
  return (
    <section className="runpath" aria-label="How this check ended">
      <header className="runpath__head">
        <div className="runpath__lead">
          <p className="runpath__line">
            <span className={`runpath__chip runpath__chip--${tone}`} data-testid="runpath-outcome"><ChipMark kind={path.kind} />{path.chip}</span>
            {facts.map((f) => <span key={f}>{f}</span>)}
          </p>
          {headline && <h2 className="runpath__headline" title={original || undefined}>{headline}</h2>}
        </div>
        {tools && <div className="runpath__tools">{tools}</div>}
      </header>

      <ol className="runpath__steps" aria-label="The steps of the check, in order" style={{ '--steps': path.steps.length } as CSSProperties}>
        {path.steps.map((step, i) => (
          <li key={step.module} className={`runpath__step runpath__step--${step.state}`} data-step={step.module} data-state={step.state}>
            {step.reportKey ? (
              <button type="button" className="runpath__dot" onClick={() => onOpenStep(step)} title="Open this step's report" aria-label={`Open the report for ${step.label}`}>
                <Mark state={step.state} n={i + 1} />
              </button>
            ) : (
              <span className="runpath__dot"><Mark state={step.state} n={i + 1} /></span>
            )}
            <span className="runpath__name">{cap(step.label)}</span>
            <span className="runpath__note">{step.note}</span>
          </li>
        ))}
      </ol>

      {(path.why || after) && (
        <div className="runpath__why">
          {path.why && (
            <>
              <h3>{path.why.title}</h3>
              <p data-testid="runpath-why">{path.why.text}</p>
            </>
          )}
          {after && <p className="runpath__after">{after}</p>}
        </div>
      )}

      {(actions || hint) && (
        <div className="runpath__next">
          {hint && <p className="runpath__hint">{hint}</p>}
          {actions}
        </div>
      )}
    </section>
  )
}
