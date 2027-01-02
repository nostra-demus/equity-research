import { useStore } from '../lib/store'
import { providerLabel, RUN_PROVIDER_ORDER, selectedProviderProfile } from '../lib/provider'
import { providerNotice } from '../lib/runPopup'

/** What a button that starts a run without a popup will run on, in one line. Nobody chooses it: the app takes
 * the first provider that can run and its newest model (lib/provider.ts, pickRunProvider). When none can, the
 * line says so, with a way to ask again. */
export function RunWithMini({ className = '' }: { className?: string }) {
  const provider = useStore((s) => s.runProvider)
  const providers = useStore((s) => s.providers)
  const profileKey = useStore((s) => s.runProfileKeys[provider])
  const readyProvider = useStore((s) => s.readyProvider)
  const model = selectedProviderProfile(providers[provider], profileKey)?.label
  const notice = providerNotice(provider, providers)
  const bad = notice?.tone === 'bad' ? notice : null
  return (
    <span className={`provider-mini${className ? ` ${className}` : ''}`} onClick={(event) => event.stopPropagation()}>
      <span className={`provider-mini__status${bad ? ' provider-mini__status--bad' : ''}`} title={bad ? [bad.text, bad.detail].filter(Boolean).join(' ') : undefined}>
        {bad ? bad.text : [providerLabel(provider), model].filter(Boolean).join(' · ')}
      </span>
      {bad?.again && <button type="button" className="provider-mini__again" onClick={() => RUN_PROVIDER_ORDER.forEach((each) => readyProvider(each, true))}>Check again</button>}
    </span>
  )
}
