// Harness for the tracked-ideas list (e2e/runs-list.spec.ts). It mounts the Activity drawer of the screener
// exactly as the app does and lets it read the board through the store's own loader. The board and the
// hide calls are answered by the spec's route mocks, so no engine, no network and no run is involved, and
// nothing here can start one. The app's toast is drawn in its plainest form so Undo can be pressed.
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { PipelineBoard } from '../src/components/screener/PipelineBoard'
import { type ProviderExecutionProfile, type ProviderProfileOption, type RunProvider } from '../src/lib/provider'
import { CODEX_EXECUTION_PROFILE } from '../src/lib/testProfiles'
import { useStore } from '../src/lib/store'

declare global { interface Window { __ENGINE_LIVE__?: boolean; __bookStore?: typeof useStore } }
window.__ENGINE_LIVE__ = true
const params = new URLSearchParams(window.location.search)
if (params.get('theme') === 'light') document.documentElement.dataset.theme = 'light'
// Both providers are ready, as on a healthy engine, so "Check now" can freeze the run choice. The spec
// answers the launch itself: nothing here can reach a provider.
const CLAUDE_PROFILE: ProviderExecutionProfile = { key: 'claude:opus:default', parentModel: 'opus', parentReasoning: 'default' }
const option = (provider: RunProvider, profile: ProviderExecutionProfile): ProviderProfileOption => ({
  key: profile.key, label: provider === 'claude' ? 'Opus' : 'Sol + Terra', description: '',
  model: profile.parentModel!, reasoningLevel: profile.parentReasoning, executionProfile: profile,
})
const ready = (provider: RunProvider, profile: ProviderExecutionProfile) => ({
  provider, enabled: true, available: true, checked: true, status: 'available',
  profile, defaultProfileKey: profile.key, profiles: [option(provider, profile)],
})
useStore.setState({
  activeSwarm: 'screener', staticMode: false, health: 'online', pipelineOpen: true,
  runProvider: 'claude', runProfileKeys: { claude: CLAUDE_PROFILE.key, codex: CODEX_EXECUTION_PROFILE.key },
  providers: { claude: ready('claude', CLAUDE_PROFILE), codex: ready('codex', CODEX_EXECUTION_PROFILE), catalogState: 'valid' },
})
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
