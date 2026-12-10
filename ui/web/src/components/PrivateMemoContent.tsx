import { useEffect, useState } from 'react'
import { whilePrivateMemoVisible } from '../lib/privateMemoVisibility'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { privateMemoBody, privateMemoLive, type PrivateMemoTarget } from '../lib/privateMemos'
// Never put the document in the global store. This hook rechecks ownership on each visible visit.
export function usePrivateMemoContent(target: PrivateMemoTarget | null) {
  const [body, setBody] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const live = privateMemoLive()
  useEffect(() => {
    if (!target || !live) return
    setBody(null)
    setFailed(false)
    return whilePrivateMemoVisible(signal => {
      privateMemoBody(target, signal).then(text => {
        if (!signal.aborted) setBody(text)
      }).catch(() => { if (!signal.aborted) setFailed(true) })
    }, () => { setBody(null); setFailed(false) })
  }, [target, attempt, live])
  return { body, failed, live, retry: () => retry(n => n + 1) }
}

export function PrivateMemoMarkdown({ children }: { children: string }) {
  return <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} disallowedElements={['img', 'input']}
    components={{ a: ({ children }) => <>{children}</> }}>{children}</ReactMarkdown>
}
