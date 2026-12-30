// The filing-document read: fetch the ACTUAL disclosure when the event links to a PDF, not the page around it
// (the primary source, §4 tier 1-2, sits one fetch away). It fetches with hard byte/time bounds and extracts the
// text (news/pdf-text.ts) so the LLM read can lead with the announcement's own words.
//
// Exchanges whose terms forbid programs (barsPrograms, sources/approved-domains.ts) are never fetched here. That
// takes in the Australian exchange's document server, whose files its site only hands out behind a terms dialog.
//
// SSRF posture mirrors enrich.isSafeFetchUrl: http(s) only, no userinfo, default port, and the host must be an
// approved news-source domain. Redirects are re-validated per hop. Never throws.

import { barsPrograms, lookupSource } from './sources/approved-domains'
import { extractPdfText, looksLikePdf } from './pdf-text'

export interface FilingDocRef {
  docUrl: string
  kind: 'pdf'
}

/** The document an event links to, when it is one a program may read. */
export function resolveFilingDocUrl(rawUrl: string): FilingDocRef | null {
  let u: URL
  try { u = new URL(String(rawUrl || '')) } catch { return null }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const host = u.hostname.toLowerCase()
  if (/\.pdf(?:[?#]|$)/i.test(u.pathname + u.search) && lookupSource(host) && !barsPrograms(host)) return { docUrl: u.toString(), kind: 'pdf' }
  return null
}

/** SSRF gate for document fetches: approved-source domains that let programs read them. Exported for tests. */
export function isSafeDocUrl(raw: string): boolean {
  let u: URL
  try { u = new URL(raw) } catch { return false }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
  if (u.username || u.password) return false
  if (u.port && u.port !== '80' && u.port !== '443') return false
  const host = u.hostname.toLowerCase()
  if (!host || host.includes(':') || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false
  return !!lookupSource(host) && !barsPrograms(host)
}

export interface FilingDocText {
  ok: boolean
  text?: string
  note?: string
}

const DOC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
// PDF page furniture that isn't disclosure text: a side watermark and page numbers
const DOC_FURNITURE_RE = /^(?:for personal use only|page(?:\s+\d+(?:\s+of\s+\d+)?)?|\d{1,3})$/i

export interface FetchFilingDocDeps {
  fetchFn?: typeof fetch
  timeoutMs?: number // whole-fetch ceiling (default 8000)
  maxBytes?: number // refuse documents larger than this (default 10 MB)
}

/**
 * Fetch a filing document and extract its text. Bounded (bytes + wall clock), redirect hops
 * re-validated, never throws. `ok:false` carries a plain note for the honest degrade path.
 */
export async function fetchFilingDocText(docUrl: string, deps: FetchFilingDocDeps = {}): Promise<FilingDocText> {
  const fetchFn = deps.fetchFn || fetch
  const timeoutMs = deps.timeoutMs ?? 8000
  const maxBytes = deps.maxBytes ?? 10_000_000
  let current = docUrl
  for (let hop = 0; hop < 3; hop++) {
    if (!isSafeDocUrl(current)) return { ok: false, note: 'filing document is not on an approved host' }
    let res: Response
    try {
      res = await fetchFn(current, {
        headers: { 'user-agent': DOC_UA, accept: 'application/pdf,application/octet-stream,*/*;q=0.8' },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'manual',
      })
    } catch (e: any) {
      return { ok: false, note: e?.name === 'TimeoutError' ? 'filing document timed out' : 'could not reach the filing document' }
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) return { ok: false, note: `filing document returned HTTP ${res.status}` }
      try { current = new URL(loc, current).toString() } catch { return { ok: false, note: 'bad filing-document redirect' } }
      continue
    }
    if (!res.ok) return { ok: false, note: `filing document returned HTTP ${res.status}` }
    const len = Number(res.headers.get('content-length'))
    if (Number.isFinite(len) && len > maxBytes) return { ok: false, note: 'filing document too large' }
    let buf: Buffer
    try { buf = Buffer.from(await res.arrayBuffer()) } catch { return { ok: false, note: 'could not read the filing document' } }
    if (buf.length > maxBytes) return { ok: false, note: 'filing document too large' }
    const ct = (res.headers.get('content-type') || '').toLowerCase()
    if (!/pdf|octet-stream/.test(ct) && !looksLikePdf(buf)) return { ok: false, note: 'filing document is not a PDF' }
    if (!looksLikePdf(buf)) return { ok: false, note: 'filing document is not a readable PDF' }
    const raw = extractPdfText(buf)
    if (!raw) return { ok: false, note: 'filing document carries no extractable text (a scanned or protected PDF)' }
    // strip page furniture; the disclosure prose is what the read needs
    const text = raw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !DOC_FURNITURE_RE.test(l))
      .join('\n')
    const letters = (text.match(/[A-Za-z]/g) || []).length
    if (letters < 120) return { ok: false, note: 'filing document text too thin to read' }
    return { ok: true, text }
  }
  return { ok: false, note: 'too many filing-document redirects' }
}
