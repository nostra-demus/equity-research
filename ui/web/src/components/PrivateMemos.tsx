import { useEffect, useState } from 'react'
import { whilePrivateMemoVisible } from '../lib/privateMemoVisibility'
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
    setFailed(false)
    return whilePrivateMemoVisible(signal => {
      privateMemoDates(ticker, signal).then(rows => {
        if (!signal.aborted) setDates(rows)
      }).catch(() => { if (!signal.aborted) setFailed(true) })
    }, () => { setDates([]); setFailed(false) })
  }, [ticker, attempt])
  if (!dates.length && !failed) return null
  return <section className="privatememos" aria-label="Private research memos">
    <strong>Completed research · Private</strong>
    {failed ? <button onClick={() => retry(n => n + 1)}>Couldn’t load memos. Retry</button> : dates.map(date =>
      <a key={date} href={privateMemoHref({ ticker, date })}>Read full memo · {date}</a>)}
  </section>
}
