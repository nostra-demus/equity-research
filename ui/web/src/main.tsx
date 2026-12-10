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

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {privateLink ? <Suspense fallback={<p role="status">Loading memo reader…</p>}><MemoReader target={target} /></Suspense> : <App />}
  </React.StrictMode>,
)
