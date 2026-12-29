// Mobile entry. Imports tokens.css (the shared design contract) + the computed-card stylesheet (the
// shared what-if card) + mobile.css — and deliberately NOT global.css (362 KB of desktop layout) or
// the desktop store. The dependency graph of this file IS the phone's download size; keep it small.
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/tokens.css'
import '../styles/computed-card.css'
import '../styles/run-parts.css'
import './styles/mobile.css'
import { MobileApp } from './MobileApp'

import { privateMemoTarget } from '../lib/privateMemos'

const privateLink = new URLSearchParams(window.location.search).has('privateMemo')
const target = privateMemoTarget(window.location.search)
const MemoReader = lazy(() => import('../components/PrivateMemoReader'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {privateLink ? <Suspense fallback={<p role="status">Loading memo reader…</p>}><MemoReader target={target} /></Suspense> : <MobileApp />}
  </StrictMode>,
)
