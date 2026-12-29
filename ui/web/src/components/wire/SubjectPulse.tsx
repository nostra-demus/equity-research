// The SUBJECT PULSE strip — one tile per subject above the resting main view, for a wire that declares a
// pulse. A tile answers what a commodity desk asks first, and nothing else: what it costs and whether it is
// moving, how the year has gone (the line), whether supply is tight, which way the big funds are betting,
// and the engine's own last call. The words come from lib/pulseTile.ts; each line renders ONLY when the
// server has it (absent = not shown, never a fake number), and hovering a line shows the numbers behind it.
//
// States: skeleton shimmer while the first snapshot loads → per-line omission → a quiet strip-level line
// when the snapshot is stale or missing entirely, with a retry. The strip never blocks the rail.

import { useEffect } from 'react'
import { callLine, dayMove, fundsLine, LINE_BOX, linePath, moveText, priceText, subjectName, supplyLine, tileGroups, type Move } from '../../lib/pulseTile'
import { useStore } from '../../lib/store'
import type { WirePulseSubject } from '../../lib/wire'
import { useWireConfig } from './WireContext'

const ARROW = { up: '▲', down: '▼', flat: '' }

function MoveMark({ move }: { move: Move }) {
  return (
    <span className={`subjectpulse__move subjectpulse__move--${move.dir}`}>
      {move.dir !== 'flat' && <span aria-label={move.dir}>{ARROW[move.dir]}</span>} {move.text}
    </span>
  )
}

function YearLine({ trend }: { trend: NonNullable<WirePulseSubject['trend']> }) {
  const line = linePath(trend.points)
  if (!line) return null
  return (
    <svg className="subjectpulse__line" viewBox={`0 0 ${LINE_BOX.w} ${LINE_BOX.h}`} width={LINE_BOX.w} height={LINE_BOX.h} aria-hidden>
      <path d={line.d} />
      <circle cx={line.end.x} cy={line.end.y} r="2.5" />
    </svg>
  )
}

function PulseCard({ subject, data, running, onRun }: { subject: string; data: WirePulseSubject | undefined; running: boolean; onRun: () => void }) {
  const name = subjectName(subject)
  const { price, trend, cot, verdict } = data ?? {}
  const cost = price && priceText(price.last, price.unit)
  const day = price && dayMove(price, Date.now())
  const supply = supplyLine(price?.curve)
  const funds = fundsLine(cot)
  const call = callLine(verdict)
  return (
    <article className={`subjectpulse__card${running ? ' subjectpulse__card--running' : ''}`} aria-label={name}>
      <div className="subjectpulse__head">
        <h4 className="subjectpulse__name">{name}</h4>
        {trend && <YearLine trend={trend} />}
      </div>
      {cost ? (
        <div className="subjectpulse__price" title={`${price.unit} · ${new Date(price.as_of).toLocaleString()} · CNBC, delayed`}>
          <span className="subjectpulse__last">{cost.amount}</span> <span className="subjectpulse__unit">{cost.per}</span>
        </div>
      ) : (
        <div className="subjectpulse__price subjectpulse__price--none">No free live price</div>
      )}
      <dl className="subjectpulse__lines">
        {day && <div><dt>{day.when}</dt><dd><MoveMark move={day} /></dd></div>}
        {trend && <div title={`Front-month futures price, since ${trend.from}`}><dt>Past year</dt><dd><MoveMark move={moveText(trend.change_pct, 0)} /></dd></div>}
        {supply && <div title={supply.why}><dt>Supply</dt><dd>{supply.text}</dd></div>}
        {funds && <div title={funds.why}><dt>Funds</dt><dd>{funds.text}</dd></div>}
      </dl>
      <div className="subjectpulse__foot">
        <button type="button" className="subjectpulse__run" onClick={onRun} disabled={running} title={running ? 'A full run is already in flight' : `Run the full research pipeline on ${name}`}>
          {running ? 'running…' : 'Run full ▸'}
        </button>
        {call && <span className="subjectpulse__call" title={call.why}>{call.text}</span>}
      </div>
    </article>
  )
}

export function SubjectPulse() {
  const cfg = useWireConfig()
  const pulse = useStore((s) => s.wirePulse)
  const pulseAt = useStore((s) => s.wirePulseAt)
  const stale = useStore((s) => s.wirePulseStale)
  const refresh = useStore((s) => s.refreshWirePulse)
  const activeRuns = useStore((s) => s.activeRunsByTicker)
  const requestFullForSubject = useStore((s) => s.requestFullForSubject)
  useEffect(() => { void refresh() }, [refresh])
  if (!cfg.pulse) return null
  const loading = pulseAt === null
  const empty = !loading && Object.keys(pulse).length === 0
  return (
    <div className="subjectpulse" role="region" aria-label="Prices at a glance">
      {loading ? (
        // skeleton shimmer — sized like real cards so nothing jumps when data lands
        <div className="subjectpulse__tiles">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="subjectpulse__card subjectpulse__card--skeleton" aria-hidden />)}
        </div>
      ) : empty ? (
        <div className="subjectpulse__note">
          Prices could not be loaded · <button type="button" className="subjectpulse__retry" onClick={() => void refresh(true)}>Try again</button>
        </div>
      ) : (
        <>
          {tileGroups(cfg.subjects, pulse).map(({ group, subjects }) => (
            <section key={group} className="subjectpulse__group" aria-label={group || undefined}>
              {group && <h3 className="subjectpulse__heading">{group}</h3>}
              <div className="subjectpulse__tiles">
                {subjects.map((s) => (
                  <PulseCard key={s} subject={s} data={pulse[s]} running={activeRuns.has(s)} onRun={() => void requestFullForSubject(s)} />
                ))}
              </div>
            </section>
          ))}
          {stale && <div className="subjectpulse__note" title="One of the price sources did not answer just now. This is the last good read.">Last prices we could get</div>}
        </>
      )}
    </div>
  )
}
