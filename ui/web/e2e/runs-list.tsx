// Harness for the tracked-ideas list (e2e/runs-list.spec.ts). It mounts the Activity drawer of the screener
// exactly as the app does and lets it read the board through the store's own loader. The board and the
// hide calls are answered by the spec's route mocks, so no engine, no network and no run is involved, and
// nothing here can start one. The app's toast is drawn in its plainest form so Undo can be pressed.
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { PipelineBoard } from '../src/components/screener/PipelineBoard'
import { useStore } from '../src/lib/store'

declare global { interface Window { __ENGINE_LIVE__?: boolean; __bookStore?: typeof useStore } }
window.__ENGINE_LIVE__ = true
const params = new URLSearchParams(window.location.search)
if (params.get('theme') === 'light') document.documentElement.dataset.theme = 'light'
useStore.setState({ activeSwarm: 'screener', staticMode: false, health: 'online', pipelineOpen: true })
window.__bookStore = useStore

function Toast() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div role="status" style={{ position: 'fixed', left: 12, bottom: 12, zIndex: 99 }}>
      <span>{toast.msg}</span>
      {toast.action && <button type="button" onClick={toast.action.onClick}>{toast.action.label}</button>}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <main className="app" data-swarm="screener" style={{ height: '100vh' }}>
    <div className="stage" style={{ position: 'relative', height: '100%' }}><PipelineBoard /></div>
    <Toast />
  </main>,
)
