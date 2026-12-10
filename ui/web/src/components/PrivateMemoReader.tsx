import type { PrivateMemoTarget } from '../lib/privateMemos'
import { PrivateMemoMarkdown, usePrivateMemoContent } from './PrivateMemoContent'
import './PrivateMemos.css'

// A standalone document. No chat, feedback, downloads, automatic link previews or performance collector.
// The only data retained by this reader lives in component state while the owner is viewing it.
export default function PrivateMemoReader({ target }: { target: PrivateMemoTarget | null }) {
  const { body, failed, live, retry } = usePrivateMemoContent(target)
  return <main className="privatememo-reader">
    <header><a href={window.location.pathname} referrerPolicy="no-referrer">Back to dashboard</a>
      <h1>{target ? target.ticker + ' research memo' : 'Private research memo'}</h1>
      {target && <p>Owner access · {target.date}</p>}
    </header>
    {!target || !live ? <p role="status">This memo is available only from its private link on the live dashboard.</p>
    : failed ? <p role="alert">This memo couldn’t be opened. Check your dashboard sign-in or <button onClick={retry}>try again</button>.</p>
    : body === null ? <p role="status">Loading the full memo…</p>
    : <article aria-label="Full memo"><PrivateMemoMarkdown>{body}</PrivateMemoMarkdown></article>}
  </main>
}
