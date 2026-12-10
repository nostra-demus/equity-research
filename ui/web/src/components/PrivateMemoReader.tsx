import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { privateMemoBody, privateMemoLive, type PrivateMemoTarget } from '../lib/privateMemos'
import './PrivateMemos.css'

// A standalone document. No chat, feedback, downloads, automatic link previews or performance collector.
// The only data retained by this reader lives in component state while the owner is viewing it.
export default function PrivateMemoReader({ target }: { target: PrivateMemoTarget | null }) {
  const [body, setBody] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const live = privateMemoLive()
  useEffect(() => {
    if (!target || !live) return
    const controller = new AbortController()
    setBody(null)
    setFailed(false)
    privateMemoBody(target, controller.signal).then(text => {
      if (!controller.signal.aborted) setBody(text)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    // A history restoration must recheck authorization rather than reuse the previous owner's text.
    const leaving = () => { controller.abort(); flushSync(() => setBody(null)) }
    const restored = (e: PageTransitionEvent) => { if (e.persisted) retry(n => n + 1) }
    window.addEventListener('pagehide', leaving)
    window.addEventListener('pageshow', restored)
    return () => { controller.abort(); window.removeEventListener('pagehide', leaving); window.removeEventListener('pageshow', restored) }
  }, [target, attempt, live])
  return <main className="privatememo-reader">
    <header><a href={window.location.pathname} referrerPolicy="no-referrer">Back to dashboard</a>
      <h1>{target ? target.ticker + ' research memo' : 'Private research memo'}</h1>
      {target && <p>Owner access · {target.date}</p>}
    </header>
    {!target || !live ? <p role="status">This memo is available only from its private link on the live dashboard.</p>
    : failed ? <p role="alert">This memo couldn’t be opened. Check your dashboard sign-in or <button onClick={() => retry(n => n + 1)}>try again</button>.</p>
    : body === null ? <p role="status">Loading the full memo…</p>
    : <article aria-label="Full memo"><ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} disallowedElements={['img', 'input']}
        components={{ a: ({ children }) => <>{children}</> }}>{body}</ReactMarkdown></article>}
  </main>
}
