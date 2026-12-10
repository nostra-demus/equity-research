export type PrivateMemoTarget = { ticker: string; date: string }
const validTicker = (v: string) => /^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(v)
const validDate = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const day = new Date(v + 'T00:00:00Z')
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === v
}

export function privateMemoTarget(search: string): PrivateMemoTarget | null {
  const values = new URLSearchParams(search).getAll('privateMemo')
  if (values.length !== 1) return null
  const [ticker, date, ...extra] = values[0].split('/')
  return !extra.length && validTicker(ticker) && validDate(date) ? { ticker, date } : null
}

export function privateMemoHref({ ticker, date }: PrivateMemoTarget) {
  return '/?privateMemo=' + encodeURIComponent(ticker) + '/' + encodeURIComponent(date)
}

// Both live HTML entry points receive this marker from the engine. The static build never does.
// It is a UI capability hint only. The server authenticates the owner on every list and detail read.
export const privateMemoLive = () => typeof window !== 'undefined' && (window as Window & { __ENGINE_LIVE__?: boolean }).__ENGINE_LIVE__ === true

async function read(ticker: string, date: string | null, signal: AbortSignal) {
  if (!privateMemoLive() || !validTicker(ticker) || (date !== null && !validDate(date))) return null
  const url = '/api/private-memos/' + encodeURIComponent(ticker) + (date ? '/' + encodeURIComponent(date) : '')
  const response = await fetch(url, { cache: 'no-store', mode: 'same-origin', credentials: 'same-origin',
    redirect: 'error', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) })
  if ([401, 403, 404].includes(response.status)) return null
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Memo unavailable')
  return response.json()
}

export async function privateMemoDates(ticker: string, signal: AbortSignal): Promise<string[]> {
  const data = await read(ticker, null, signal)
  if (data === null) return []
  if (!Array.isArray(data?.memos)) throw new Error('Memo list unavailable')
  return [...new Set<string>(data.memos.flatMap((row: { date?: unknown } | null) =>
    typeof row?.date === 'string' && validDate(row.date) ? [row.date] : []))].sort().reverse()
}

export async function privateMemoBody({ ticker, date }: PrivateMemoTarget, signal: AbortSignal): Promise<string> {
  const data = await read(ticker, date, signal)
  if (typeof data?.markdown !== 'string' || !data.markdown.trim()) throw new Error('Memo unavailable')
  return data.markdown
}
