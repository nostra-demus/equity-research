// How the sources read on a theme lean, as one stacked bar (ui/web/DESIGN.md "Themes desk").
//
// Always three parts in the same order, left to right: agree, in two minds, disagree. A part's length is
// its share of the votes, each source counted once (`themeTally`). A view beside the theme's claim is no
// vote, and nor is a venture firm's: neither is in the bar. The order carries the meaning, so the
// bar reads without colour; the same counts are in words as its label and, on the theme page, printed
// under it. A part with no source is not drawn. The label beside the bar is derived from these same counts
// by the publish gate (THEME_BOARD.md §3), so the two cannot tell different stories.

import type { CSSProperties } from 'react'
import { agreementWords } from '../../lib/themeDesk'
import type { ThemeTally } from '../../../../shared/theme-board'

type Lean = Pick<ThemeTally, 'supports' | 'mixed' | 'challenges'>
const PARTS = [
  { key: 'supports', word: (n: number) => (n === 1 ? 'agrees' : 'agree') },
  { key: 'mixed', word: () => 'in two minds' },
  { key: 'challenges', word: (n: number) => (n === 1 ? 'disagrees' : 'disagree') },
] as const

export function AgreementBar({ tally, size }: { tally: Lean; size: 'mini' | 'full' }) {
  const words = agreementWords(tally)
  if (!words) return null
  return (
    <span className={`agree agree--${size}`} role="img" aria-label={words}>
      {PARTS.filter((p) => tally[p.key] > 0).map((p) => (
        <i key={p.key} className={`agree__part agree__part--${p.key}`} style={{ '--agree-n': tally[p.key] } as CSSProperties} />
      ))}
    </span>
  )
}

/** The same counts in words, each with the colour key of its part of the bar. */
export function AgreementCounts({ tally }: { tally: Lean }) {
  return (
    <span className="agree__counts" aria-hidden>
      {PARTS.filter((p) => tally[p.key] > 0).map((p) => (
        <span key={p.key}><i className={`agree__key agree__part--${p.key}`} /><b>{tally[p.key]}</b> {p.word(tally[p.key])}</span>
      ))}
    </span>
  )
}
