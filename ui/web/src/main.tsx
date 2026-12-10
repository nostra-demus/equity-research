import React, { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import { App } from './App'
import { startBrowserPerformanceMonitoring } from './lib/performance'

import { privateMemoTarget } from './lib/privateMemos'

const privateLink = new URLSearchParams(window.location.search).has('privateMemo')
const target = privateMemoTarget(window.location.search)
const MemoReader = lazy(() => import('./components/PrivateMemoReader'))
if (!privateLink) startBrowserPerformanceMonitoring()

function mount() {
  document.querySelectorAll<HTMLLinkElement>('link[data-screener-style]').forEach(link => { link.media = 'all' })
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      {privateLink ? <Suspense fallback={<p role="status">Loading memo reader…</p>}><MemoReader target={target} /></Suspense> : <App />}
    </React.StrictMode>,
  )
}

// A readable server-rendered feed can paint before the desktop CSS transfers. Keep it in place until
// the application can replace it with a styled interactive view (also recover on a stylesheet error).
const styles = [...document.querySelectorAll<HTMLLinkElement>('link[data-screener-style]')].filter(link => link.media !== 'all' && !link.sheet)
if (!styles.length) mount()
else {
  // A blocked inline handler or a lost CSS response must never strand the reader in the preview.
  let remaining = styles.length
  const finish = () => {
    clearTimeout(deadline)
    for (const link of styles) { link.removeEventListener('load', settled); link.removeEventListener('error', settled) }
    mount()
  }
  const settled = () => { if (--remaining === 0) finish() }
  const deadline = setTimeout(finish, 500)
  for (const link of styles) { link.addEventListener('load', settled); link.addEventListener('error', settled) }
}
