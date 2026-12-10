import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { privateMemoDates, privateMemoHref, privateMemoLive } from '../lib/privateMemos'
import './PrivateMemos.css'

export function PrivateMemos({ ticker }: { ticker: string }) {
  return privateMemoLive() ? <MemoList key={ticker} ticker={ticker} /> : null
}

function MemoList({ ticker }: { ticker: string }) {
  const [dates, setDates] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    privateMemoDates(ticker, controller.signal).then((rows) => {
      if (!controller.signal.aborted) setDates(rows)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    // Browser history may restore the whole page after the dashboard owner has changed.
    // Remove even the dates before the page is cached, then recheck access after restoration.
    const leaving = () => {
      controller.abort()
      flushSync(() => { setDates([]); setFailed(false) })
    }
    const restored = (event: PageTransitionEvent) => { if (event.persisted) retry(n => n + 1) }
    window.addEventListener('pagehide', leaving)
    window.addEventListener('pageshow', restored)
    return () => {
      controller.abort()
      window.removeEventListener('pagehide', leaving)
      window.removeEventListener('pageshow', restored)
    }
  }, [ticker, attempt])
  if (!dates.length && !failed) return null
  return <section className="privatememos" aria-label="Private research memos">
    <strong>Completed research · Private</strong>
    {failed ? <button onClick={() => retry(n => n + 1)}>Couldn’t load memos. Retry</button> : dates.map(date =>
      <a key={date} href={privateMemoHref({ ticker, date })}>Read full memo · {date}</a>)}
  </section>
}
