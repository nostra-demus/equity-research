import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { privateMemoBody, privateMemoLive, type PrivateMemoTarget } from '../lib/privateMemos'
import { whilePrivateMemoVisible } from '../lib/privateMemoVisibility'

type ReadResult = PrivateMemoTarget & { body: string | null }

// Never put the document in the global store. This hook rechecks ownership on each visible visit.
export function usePrivateMemoContent(target: PrivateMemoTarget | null) {
  const [result, setResult] = useState<ReadResult | null>(null)
  const [attempt, retry] = useState(0)
  const ticker = target?.ticker, date = target?.date
  const live = privateMemoLive()
  useEffect(() => {
    setResult(null)
    if (!ticker || !date || !live) return
    return whilePrivateMemoVisible(signal => {
      const finish = (body: string | null) => {
        if (!signal.aborted) setResult({ ticker, date, body })
      }
      privateMemoBody({ ticker, date }, signal).then(finish, () => finish(null))
    }, () => setResult(null))
  }, [ticker, date, attempt, live])
  const current = live && result?.ticker === ticker && result?.date === date ? result : null
  return { body: current?.body ?? null, failed: current?.body === null, live, retry: () => retry(n => n + 1) }
}

export function PrivateMemoMarkdown({ children }: { children: string }) {
  return <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} disallowedElements={['img', 'input']}
    components={{ a: ({ children }) => <>{children}</> }}>{children}</ReactMarkdown>
}
