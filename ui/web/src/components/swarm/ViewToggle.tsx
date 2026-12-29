import { useEffect } from 'react'
import { useStore } from '../../lib/store'
import { handleRovingRadioKeyDown, rovingRadioTabStopIndex } from '../../lib/rovingRadio'
import { isRunView, type ResearchView } from '../../lib/researchView'
import { useStageView } from '../answer/useStageView'

// Stage-anchored tabs for what the stage is showing: the answer, how the run got there, and (research only,
// they need the research price feed and book) three cross-company lists.
//
// The map of checks has two renderings of one scene, flat and globe. That is a smaller choice than which tab
// you are on, so it is its own switch, shown only while the map is.
//
// Keyboard: each group is one tab stop and arrows move between its pills, skipping a disabled one.
export function ViewToggle() {
  const { view, answer, why } = useStageView()
  const runView = useStore((s) => s.runView)
  const setView = useStore((s) => s.setResearchView)
  const webglOK = useStore((s) => s.webglOK)
  const isResearch = useStore((s) => s.constellationSwarm === 'research')
  const metCount = useStore((s) => s.watchlistMetCount)
  // Unread watchlist messages when the engine keeps them; an older engine counts conditions met instead.
  const countsUnread = useStore((s) => typeof s.watchlist?.watch?.unread === 'number')
  const loadWatchlist = useStore((s) => s.loadWatchlist)

  // The badge is the whole point of showing a count here: it has to be right while you are looking at
  // another tab, not only once you open the list. The load is TTL-gated, so calling it
  // on mount and on a slow interval costs one request a few minutes at most.
  useEffect(() => {
    if (!isResearch) return
    void loadWatchlist()
    const id = setInterval(() => void loadWatchlist(), 5 * 60_000)
    return () => clearInterval(id)
  }, [isResearch, loadWatchlist])

  const onRun = isRunView(view)
  const options: { id: ResearchView; label: string; on: boolean; enabled: boolean; title?: string }[] = [
    { id: 'answer', label: 'Answer', on: view === 'answer', enabled: answer !== 'none', title: why },
    { id: runView, label: 'How it ran', on: onRun, enabled: true },
    ...(isResearch ? ([['watchlist', 'Watchlist'], ['portfolio', 'Portfolio'], ['tasks', 'Tasks']] as const)
      .map(([id, label]) => ({ id, label, on: view === id, enabled: true })) : []),
  ]
  const tabStop = rovingRadioTabStopIndex(options.findIndex((o) => o.on), options.map((o) => o.enabled))

  return (
    <div className="viewbar">
      {onRun && (
        <div className="viewtoggle" role="radiogroup" aria-label="How to draw the map of checks">
          {([['constellation', 'Flat'], ['globe', 'Globe']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={view === id}
              disabled={id === 'globe' && !webglOK}
              tabIndex={view === id ? 0 : -1}
              title={id === 'globe' && !webglOK ? 'This browser cannot draw the 3D view' : undefined}
              className={`viewtoggle__btn${view === id ? ' is-on' : ''}`}
              onKeyDown={handleRovingRadioKeyDown}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="viewtoggle" role="radiogroup" aria-label="What to show">
        {options.map((o, i) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={o.on}
            disabled={!o.enabled}
            tabIndex={i === tabStop ? 0 : -1}
            title={o.title}
            className={`viewtoggle__btn${o.on ? ' is-on' : ''}`}
            onKeyDown={handleRovingRadioKeyDown}
            onClick={() => setView(o.id)}
          >
            {o.label}
            {/* Unread watchlist messages, so something that changed is visible from the other views rather
                than only once you go looking (from an older engine: conditions met). Same badge the wire's
                refine control uses. */}
            {o.id === 'watchlist' && metCount > 0 && (
              <span
                className="evrefine__badge"
                title={countsUnread
                  ? `${metCount} unread watchlist ${metCount === 1 ? 'message' : 'messages'}`
                  : `${metCount} watchlist ${metCount === 1 ? 'condition has' : 'conditions have'} been met`}
              >
                {metCount}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
