// What new runs use (the app's own choice, shown read-only) and the three pickers of the desktop drawer: Ask
// model, style and theme, which share their desktop localStorage contracts.
import { Sheet } from './Sheet'
import { applyTheme, readTheme, saveChatStyle, type ChatStyle } from '../prefs'
import { PlanUsage, RunWith } from '../../components/RunParts'
import { useStore } from '../../lib/store'
import { useChatModelChoices } from '../../lib/useChatModels'

const STYLES: Array<{ id: ChatStyle; blurb: string }> = [
  { id: 'simple', blurb: 'plain English, like you’re 18 — no jargon' },
  { id: 'analyst', blurb: 'terse, technical buy-side notes' },
  { id: 'detailed', blurb: 'thorough, structured walkthrough' },
]

export function PrefsSheet({ open, model, style, onModel, onStyle, onClose }: {
  open: boolean
  model: string
  style: ChatStyle
  onModel: (m: string) => void
  onStyle: (s: ChatStyle) => void
  onClose: () => void
}) {
  const provider = useStore((s) => s.runProvider)
  const profileKey = useStore((s) => s.runProfileKeys[provider])
  const chatModels = useChatModelChoices(model)
  return (
    <Sheet open={open} onClose={onClose} label="Chat preferences">
      <div className="msheet__scroll">
      <div className="mrun__body">
        <RunWith provider={provider} profileKey={profileKey} />
        <PlanUsage provider={provider} profileKey={profileKey} />
      </div>
      <div className="msheet__head">Ask model</div>
      <div className="msheet__list msheet__list--tight">
        {chatModels.map((m) => (
          <button key={m.id} className={`msheet__row${model === m.id ? ' msheet__row--on' : ''}`} disabled={m.disabled} onClick={() => { if (!m.disabled) onModel(m.id) }}>
            <span className="msheet__rowlabel">{m.label}</span>
            <span className="msheet__rowsub">{m.provider === 'codex' ? 'Codex · ' : 'Claude · '}{m.sub}</span>
          </button>
        ))}
        {!chatModels.length && <div className="msheet__row"><span className="msheet__rowsub">No Ask models are enabled on this host.</span></div>}
      </div>
      <div className="msheet__head">Explain answers as…</div>
      <div className="msheet__list msheet__list--tight">
        {STYLES.map((s) => (
          <button key={s.id} className={`msheet__row${style === s.id ? ' msheet__row--on' : ''}`} onClick={() => { saveChatStyle(s.id); onStyle(s.id) }}>
            <span className="msheet__rowlabel">{s.id}</span>
            <span className="msheet__rowsub">{s.blurb}</span>
          </button>
        ))}
      </div>
      <div className="msheet__head">Theme</div>
      <div className="msheet__list msheet__list--tight">
        <button className="msheet__row" onClick={() => applyTheme(readTheme() === 'dark' ? 'light' : 'dark')}>
          <span className="msheet__rowlabel">Switch to {readTheme() === 'dark' ? 'light' : 'dark'}</span>
          <span className="msheet__rowsub">shared with the desktop app</span>
        </button>
      </div>
      </div>
    </Sheet>
  )
}
