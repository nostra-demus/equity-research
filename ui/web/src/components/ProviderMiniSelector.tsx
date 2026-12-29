import { useStore } from '../lib/store'
import { providerLabel, selectedProviderProfile, type RunProvider } from '../lib/provider'
import { planRows, providerNotice } from '../lib/runPopup'

/** The run choice in one line, for places where a button starts a run without a popup. */
export function ProviderMiniSelector({ className = '' }: { className?: string }) {
  const provider = useStore((s) => s.runProvider)
  const providers = useStore((s) => s.providers)
  const profileKey = useStore((s) => s.runProfileKeys[provider])
  const setProvider = useStore((s) => s.setRunProvider)
  const setProfile = useStore((s) => s.setRunProfile)
  const readyProvider = useStore((s) => s.readyProvider)
  const status = providers[provider]
  const profile = selectedProviderProfile(status, profileKey)
  const notice = providerNotice(provider, providers)
  const used = Math.max(-1, ...planRows(status.usage, profile?.label).map((row) => row.percent ?? 100))
  return (
    <span className={`provider-mini${className ? ` ${className}` : ''}`} onClick={(event) => event.stopPropagation()}>
      <span className="providerseg" role="radiogroup" aria-label="Run with">
        {(['claude', 'codex'] as RunProvider[]).map((choice) => (
          <button
            key={choice}
            type="button"
            role="radio"
            aria-checked={provider === choice}
            className={`providerseg__btn${provider === choice ? ' providerseg__btn--on' : ''}`}
            disabled={providers[choice].checked && !providers[choice].enabled}
            onClick={() => { setProvider(choice); readyProvider(choice) }}
          >{providerLabel(choice)}</button>
        ))}
      </span>
      {profile && (
        <select className="provider-mini__model" aria-label={`${providerLabel(provider)} model`} value={profile.key} title={profile.description} onChange={(event) => setProfile(provider, event.target.value)}>
          {status.profiles!.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
      )}
      <span className={`provider-mini__status${notice?.tone === 'bad' ? ' provider-mini__status--bad' : ''}`} title={notice ? [notice.text, notice.detail].filter(Boolean).join(' ') : undefined}>
        {notice?.tone === 'wait' ? 'Checking…' : notice ? notice.text : used >= 0 ? `${used}% of plan used` : ''}
      </span>
      {notice?.again && <button type="button" className="provider-mini__again" onClick={() => readyProvider(provider, true)}>Check again</button>}
    </span>
  )
}
