// How a report opens on screen. The words are the report's own: this only decides what a reader meets first,
// and moves the notes about how the file was made to the end. Downloads always carry the untouched file.

export interface ReportPart { key: string; name: string; text: string }
export interface OpenedReport {
  /** what stands before the first part: what the company does, and any correction made since */
  intro: string
  /** the report's own parts, or one unnamed part when it has none */
  parts: ReportPart[]
  /** notes on how the report was put together */
  made: string
}

const HEADING = /^#{1,2}\s+/
const PART = /^#{1,2}\s+\**part\s+(?:[ivx]+|\d+)\b\**\s*[—–:.-]*\s*(.*?)\**\s*$/i
// The header already says which report this is. "Corrected" is news, so that title stays.
const OWN_TITLE = /^#\s+(?!.*\bcorrected\b)[^\n]*\b(?:(?:investment|commodity) (?:dossier|thesis)|colleague (?:investment )?memo)\b[^\n]*/i
// The first words of the notes the engine writes about its own run.
const MAKING = /^(?:run (?:date|metadata|root)|date|generated|system commit|re-synthesis note|refresh note|deterministic, lossless concatenation)\b/i
const MAKING_SECTION = /\b(?:vintage|carry-?forward)\b/i
const CONTENTS = /^#{1,2}\s+\**(?:table of )?contents\b/i

const PART_NAMES: [RegExp, string][] = [
  [/^(?:investment committee decision|executive summary)/i, 'Decision'],
  [/^cross-cutting analysis/i, 'Whole picture'],
  [/^module chapters/i, 'Each check'],
  [/^module appendices/i, 'Details'],
  [/^evidence and process/i, 'Evidence'],
]
const partName = (heading: string, at: number): string =>
  PART_NAMES.find(([own]) => own.test(heading))?.[1] ?? (sentence(heading) || `Part ${at + 1}`)

/** "INVESTMENT Thesis" and "intrinsic-dcf" both read as a plain phrase. */
export function sentence(text: string): string {
  const calm = /[a-z]/.test(text) || !text.includes(' ') ? text : text.toLowerCase()
  const words = calm.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b[A-Z][a-z]+\b/g, (word) => word.toLowerCase())
    .replace(/\bdcf\b/gi, 'DCF')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const plain = (block: string): string => block.replace(/^[\s>*_-]+/, '')
const tidy = (text: string): string => text.replace(/^(?:\s*(?:-{3,}|\*{3,})\s*\n)+/, '').replace(/(?:\n\s*(?:-{3,}|\*{3,})\s*)+$/, '').trim()

/** Split into blocks at each heading of the kinds above, never inside a code fence. */
function atHeadings(lines: string[], starts: (line: string) => boolean): string[][] {
  const out: string[][] = [[]]
  let fenced = false
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) fenced = !fenced
    if (!fenced && starts(line)) out.push([])
    out[out.length - 1].push(line)
  }
  return out
}

/** `whole` marks the run's own thesis, the one report written in parts. A file that joins many reports
 *  together repeats those headings in the middle, so splitting it there would misplace the rest. */
export function openReport(markdown: string, whole = false): OpenedReport {
  const lines = markdown.split(/\r?\n/)
  const [front, ...found] = whole ? atHeadings(lines, (line) => PART.test(line)) : [lines]
  const split = found.length > 1
  const sections = atHeadings(split ? front : lines, (line) => /^##\s/.test(line))
  const kept: string[] = [], made: string[] = []

  // Before the first section: single paragraphs, each kept or folded as it stands.
  if (split || sections.length > 1) {
    for (const block of sections[0].join('\n').split(/\n\s*\n/)) {
      const body = block.replace(OWN_TITLE, '').trim()
      if (body) (MAKING.test(plain(body)) ? made : kept).push(body)
    }
  } else kept.push(sections[0].join('\n'))
  for (const section of sections.slice(1)) {
    if (split && CONTENTS.test(section[0])) continue // the row of parts says the same, and works
    ;(HEADING.test(section[0]) && MAKING_SECTION.test(section[0]) && split ? made : kept).push(section.join('\n'))
  }

  const text = tidy(kept.join('\n\n'))
  return {
    intro: split ? text : '',
    parts: split
      ? found.map((part, i) => ({ key: String(i), name: partName(PART.exec(part[0])?.[1] ?? '', i), text: tidy(part.slice(1).join('\n')) }))
      : [{ key: '0', name: '', text }],
    made: tidy(made.join('\n\n')),
  }
}

/** Whose report it is, then which one and from when: "Tesla, Inc." and "Investment thesis · 25 Jul 2026". */
export function reportHeading({ title, subject, company, date }: { title: string; subject?: string; company?: string; date?: string }): { who: string; what: string } {
  const pieces = title.split(/\s+—\s+/).filter((piece) => piece && piece !== subject)
  const kind = sentence(pieces.join(' '))
  if (!subject) return { who: title, what: '' }
  return { who: company || subject, what: [kind, date].filter(Boolean).join(' · ') }
}

/** The run a whole-run report belongs to, read off its path. Null for one check, one part, or anything else. */
export function wholeRunOf(path?: string | null): string | null {
  return /^(analyses\/[^/]+)\/(?:final_thesis|memo|audit_dossier)\.md$/.exec(path ?? '')?.[1] ?? null
}
