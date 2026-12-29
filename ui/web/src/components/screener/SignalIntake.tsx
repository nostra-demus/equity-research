import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../../lib/store'
import { Spin } from '../Spin'
import { RunChoice, useRunPrice } from '../RunParts'
import { providerLaunchBlockedReason } from '../../lib/provider'

// The Phase 0.1 intake doc's input_nature enum — kept verbatim so the agent-side schema validates.
const NATURES = [
  ['news_headline', 'News headline'],
  ['human_prompt', 'My own observation'],
  ['regulatory_filing', 'Regulatory filing'],
  ['earnings_release', 'Earnings release'],
  ['earnings_call_transcript', 'Earnings call'],
  ['company_press_release', 'Press release'],
  ['exchange_announcement', 'Exchange announcement'],
  ['price_alert', 'Price alert'],
  ['commodity_price_move', 'Commodity move'],
  ['shipping_rate_move', 'Shipping rates'],
  ['options_flow_alert', 'Options flow'],
  ['chart_pattern', 'Chart pattern'],
  ['geopolitical_event', 'Geopolitical event'],
  ['macro_data_release', 'Macro data'],
] as const

// On-list origins (the swarm doctrine's Gate-0 firewall): shown as a hint — the gate agent is the
// authority; an off-list source is recorded as watchlist_no_source rather than blocked client-side.
const SOURCES = ['Reuters', 'Bloomberg', 'Financial Times', 'The Wall Street Journal', 'CNBC', 'MarketWatch', 'The Economic Times', 'Business Standard', 'LiveMint', 'Moneycontrol', 'SEC EDGAR', 'BSE / NSE Exchange Filing', 'Company Investor Relations Page', 'Official Government Statement']

export function SignalIntake() {
  const open = useStore((s) => s.signalIntakeOpen)
  const close = useStore((s) => s.closeSignalIntake)
  const submit = useStore((s) => s.submitSignal)
  const starting = useStore((s) => s.launchPending?.key === 'signal:intake')
  const seed = useStore((s) => s.signalIntakeSeed)
  const provider = useStore((s) => s.runProvider)
  const setProvider = useStore((s) => s.setRunProvider)
  const profileKey = useStore((s) => s.runProfileKeys[provider])
  const setProfile = useStore((s) => s.setRunProfile)
  const providers = useStore((s) => s.providers)
  const readyProvider = useStore((s) => s.readyProvider)
  const price = useRunPrice('signal', open)
  const providerProblem = providerLaunchBlockedReason(providers[provider], providers.catalogState)
  const [nature, setNature] = useState<string>('news_headline')
  const [headline, setHeadline] = useState('')
  const [url, setUrl] = useState('')
  const [source, setSource] = useState('')
  const [note, setNote] = useState('')
  const isHuman = nature === 'human_prompt'
  const valid = headline.trim().length >= 8 && (isHuman || (url.trim().length > 0 && source.trim().length > 0))

  // A news-chat answer can open this form with a draft. A normal "Check an event" open has no seed
  // and gets a clean form. The user can still edit every field before spending money on the checks.
  useEffect(() => {
    if (!open) return
    setNature(seed?.input_nature || 'news_headline')
    setHeadline(seed?.headline || '')
    setUrl(seed?.source_url || '')
    setSource(seed?.source_name || '')
    setNote(seed?.human_prompt_note || seed?.body_text || '')
  }, [open, seed])

  // The start button below stays off while the provider is refused, so an old refusal is checked again on opening.
  useEffect(() => {
    if (open) readyProvider(provider)
  }, [open])

  const onSubmit = () => {
    if (!valid || providerProblem) return
    void submit({
      headline: headline.trim(),
      input_nature: nature,
      source_url: isHuman ? undefined : url.trim(),
      source_name: isHuman ? undefined : source.trim(),
      human_prompt_note: isHuman ? (note.trim() || headline.trim()) : undefined,
      body_text: !isHuman && note.trim() ? note.trim() : undefined,
    })
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            className="modal newscheck"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="newscheck__title">Check a news event</div>
            <div className="newscheck__sub">Paste one event. The system checks it step by step, then decides: drop it, watch it, or turn it into an investment idea. Most events get dropped — that is normal, and it is cheap.</div>

            <label className="newscheck__label">Run with</label>
            <RunChoice provider={provider} profileKey={profileKey} disabled={starting} onProvider={(choice) => { setProvider(choice); readyProvider(choice) }} onProfile={(key) => setProfile(provider, key)} />

            <label className="newscheck__label">What kind of event is this?</label>
            <div className="newscheck__natures">
              {NATURES.map(([k, label]) => (
                <button key={k} className={`chip newscheck__nature${nature === k ? ' newscheck__nature--on' : ''}`} onClick={() => setNature(k)}>
                  {label}
                </button>
              ))}
            </div>

            <label className="newscheck__label">{isHuman ? 'What did you notice? (in your own words)' : 'Headline (paste it exactly as published)'}</label>
            <textarea className="newscheck__input" rows={2} value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={isHuman ? 'e.g. Capesize rates have jumped 30% in a week while iron-ore volumes are flat' : 'Paste the headline exactly as published'} />

            {!isHuman && (
              <>
                <label className="newscheck__label">Source URL</label>
                <input className="newscheck__input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
                <label className="newscheck__label">Source name <span className="newscheck__hint">only trusted sources pass the first check — anything else goes to the Watching pile</span></label>
                <input className="newscheck__input" list="gate0-sources" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Reuters, Bloomberg, Moneycontrol…" />
                <datalist id="gate0-sources">
                  {SOURCES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </>
            )}

            <label className="newscheck__label">{isHuman ? 'Anything else worth knowing' : 'Body / summary (optional)'}</label>
            <textarea className="newscheck__input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />

            <div className="newscheck__actions">
              <span className="newscheck__est">{price && `Past checks: ${price}. `}Stops early when a check says no.</span>
              <button className="btn btn--ghost" onClick={close}>Cancel</button>
              <button className="btn btn--amber" disabled={!valid || starting || !!providerProblem} title={providerProblem || undefined} onClick={onSubmit}>{starting ? <><Spin /> Starting…</> : <>Start the checks ▸</>}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
