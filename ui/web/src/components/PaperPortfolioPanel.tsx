import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { signedPercent as ret } from '../lib/callsTracking'
import { publishedPaperPortfolio } from '../lib/paperPortfolioView'
import type { IbkrPaperPortfolioRead } from '../lib/types'

function portfolioMoney(currency: string | null | undefined, value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  try {
    return new Intl.NumberFormat(undefined, {
      style: currency ? 'currency' : 'decimal', currency: currency || undefined,
      maximumFractionDigits: Math.abs(value) >= 1_000 ? 0 : 2,
    }).format(value)
  } catch {
    return `${currency || ''} ${value.toLocaleString()}`.trim()
  }
}

function historicalStateLabel(state: NonNullable<IbkrPaperPortfolioRead['history']['call_states']>[number]): string {
  if (state.state === 'blocked') return `Blocked · ${String(state.block_reason || 'safety check').replaceAll('_', ' ')}`
  if (state.state === 'no_position') return 'No position'
  return `${state.state === 'open' ? 'Open' : 'Closed'} · ${state.allocation_pct}% ${state.side}`
}

function historicalMarkLabel(state: NonNullable<IbkrPaperPortfolioRead['history']['call_states']>[number]): string {
  if (!state.price_as_of) return 'No price check available'
  if (state.mark_source === 'review') return `Review ${state.price_as_of}`
  if (state.mark_source === 'later_call') return `Closed ${state.price_as_of}`
  return `Call date ${state.price_as_of} · no later price check`
}

/** `tick` re-reads the account when the panel's own Refresh is pressed. */
export function PaperPortfolioPanel({ staticMode, tick }: { staticMode: boolean; tick: number }) {
  const [portfolio, setPortfolio] = useState<IbkrPaperPortfolioRead | null>(null)
  const [loading, setLoading] = useState(true)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const onRefresh = useCallback(async () => {
    try {
      const read = publishedPaperPortfolio(await api.paperPortfolio())
      if (mounted.current) setPortfolio(read)
    } catch {
      if (mounted.current) setPortfolio(null)
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    void onRefresh()
    const id = setInterval(onRefresh, 15_000)
    return () => clearInterval(id)
  }, [onRefresh, tick])
  const setToast = useStore((s) => s.setToast)
  const [busy, setBusy] = useState<string | null>(null)
  const account = portfolio?.account
  const targetPositions = portfolio?.target.positions ?? []
  const actualPositions = account?.positions ?? []
  const openOrders = portfolio?.open_orders ?? []
  const history = portfolio?.history
  const historyAvailable = history?.available === true
  const status = portfolio?.status ?? (loading ? 'loading' : 'unavailable')
  const statusLabel = status === 'connected' ? 'Connected' : status === 'loading' ? 'Connecting…' : status === 'disabled' && staticMode ? 'Live only' : 'Disconnected'
  const targetLabel = portfolio?.target.valid
    ? targetPositions.length
      ? `${targetPositions.length} sized target${targetPositions.length === 1 ? '' : 's'}`
      : '100% cash · no trade'
    : 'Target blocked'
  const ready = portfolio?.execution.status === 'ready' && portfolio.execution.can_execute && !staticMode
  const syncNeeded = targetPositions.length > 0 || actualPositions.length > 0 || openOrders.some((row) => row.nostra_managed)
  const automatic = portfolio?.execution.automatic
  const lastAutomatic = automatic?.last_attempt

  const act = async (key: string, question: string, run: () => Promise<{ detail: string; skipped: { ticker: string; reason: string }[] }>) => {
    if (!window.confirm(question)) return
    setBusy(key)
    try {
      const result = await run()
      const skipped = result.skipped.length ? ` ${result.skipped.map((row) => `${row.ticker}: ${row.reason}`).join(' ')}` : ''
      setToast({ msg: `${result.detail}${skipped}`, tone: result.skipped.length ? 'info' : 'good' })
      await onRefresh()
    } catch (error: any) {
      setToast({ msg: String(error?.message || 'IBKR Paper action failed'), tone: 'info' })
    } finally { setBusy(null) }
  }

  return (
    <section className={`paperport paperport--${status}`} aria-label="IBKR simulated paper portfolio" aria-busy={busy !== null}>
      <div className="paperport__head">
        <div>
          <span className="paperport__eyebrow">Simulated · paper only</span>
          <strong>Nostra automated portfolio</strong>
          <small>{portfolio?.connection.detail || (loading ? 'Reading the local TWS paper account…' : 'IBKR Paper is temporarily unavailable.')}</small>
        </div>
        <span className="paperport__status" role="status" aria-live="polite"><i />{statusLabel}</span>
      </div>
      <div className="paperport__model">
        <div className="paperport__modelhead">
          <div><span>Historical model portfolio</span><strong>{historyAvailable ? `${history!.present_value.toFixed(2)} NAV` : '—'}</strong><small>{history?.detail || 'Reading all published calls…'}</small></div>
          <div><span>Result</span><strong className={(history?.total_return_pct ?? 0) < 0 ? 'tone--bad' : 'tone--good'}>{historyAvailable ? ret(history!.total_return_pct) : '—'}</strong><small>{historyAvailable ? `${history!.cash_value.toFixed(2)} cash · ${history!.invested_value.toFixed(2)} invested` : 'Unavailable'}</small></div>
          <div><span>Old calls shown</span><strong>{historyAvailable ? history!.calls_examined : '—'}</strong><small>{historyAvailable ? `${history!.trade_calls} model trades · ${history!.non_trade_calls} intentional no-trades` : 'No cash signal inferred'}</small></div>
        </div>
        {[...(history?.call_states ?? [])].reverse().map((state) => (
          <div className={`paperport__callstate paperport__callstate--${state.state}`} key={state.call_id} title={state.detail}>
            <span><b>{state.ticker}</b> {state.decision}<small>{state.decision_date || 'date unavailable'} · confidence {state.confidence ?? '—'}</small></span>
            <span><b>{historicalStateLabel(state)}</b><small>{state.allocation_pct ? `${state.conviction} conviction sizing` : 'No model cash used'}</small></span>
            <span><b>{state.entry_price === null ? 'Price unavailable' : `${state.currency || ''} ${state.entry_price}${state.mark_source === 'decision' || state.current_price === null ? '' : ` → ${state.current_price}`}`}</b><small>{state.position_return_pct !== null && state.mark_source !== 'decision' ? `Position result ${ret(state.position_return_pct)} · value ${state.current_value_units?.toFixed(2)} from ${state.allocation_pct?.toFixed(2)}` : state.price_move_pct !== null ? `Price move ${ret(state.price_move_pct)} · not portfolio P&L` : 'No later result yet'}</small></span>
            <span><b>{state.current_action || 'Not reviewed yet'}</b><small>{historicalMarkLabel(state)}{state.next_check_date ? ` · Next ${state.next_check_label || 'check'} ${state.next_check_date}` : ''}</small></span>
            <small className="paperport__callstate-detail">{state.detail}{state.current_action_reason ? ` Current review: ${state.current_action_reason}` : ''}</small>
          </div>
        ))}
      </div>
      <div className="paperport__metrics">
        <div><span>Portfolio value</span><strong>{portfolioMoney(account?.currency, account?.net_liquidation)}</strong></div>
        <div><span>Cash</span><strong>{portfolioMoney(account?.currency, account?.total_cash)}</strong></div>
        <div><span>Invested</span><strong>{portfolioMoney(account?.currency, account?.gross_position_value)}</strong></div>
        <div><span>Unrealized P&amp;L</span><strong>{portfolioMoney(account?.currency, account?.unrealized_pnl)}</strong></div>
      </div>
      <div className="paperport__truth">
        <div>
          <span>Nostra target</span>
          <strong>{targetLabel}</strong>
          <small>{portfolio?.target.detail || 'Building the current target from published Calls history.'}{portfolio?.target.generated_at ? ` · ${portfolio.target.generated_at}` : ''}</small>
        </div>
        <div>
          <span>IBKR Paper now</span>
          <strong>{actualPositions.length ? `${actualPositions.length} holding${actualPositions.length === 1 ? '' : 's'}` : account ? '100% cash · no holdings' : 'Not available'}</strong>
          <small>{portfolio?.reconciliation.detail || 'Open TWS in Paper mode on port 7497 to compare.'}</small>
        </div>
      </div>
      {(targetPositions.length > 0 || actualPositions.length > 0) && (
        <div className="paperport__positions">
          {targetPositions.map((row) => <span key={`target-${row.ticker}`}><b>{row.ticker}</b> {row.decision} · target {ret(row.model_weight_pct)} · {row.conviction} {row.confidence}</span>)}
        </div>
      )}
      {(openOrders.length > 0 || actualPositions.length > 0) && (
        <div className="paperport__brokerrows">
          {openOrders.map((row) => (
            <div className="paperport__brokerrow" key={`order-${row.order_id}`}>
              <span><b>{row.symbol}</b> {row.action} {row.total_quantity ?? '—'} · {row.status} · {row.nostra_managed ? 'Nostra' : 'manual/other'}</span>
              {row.can_cancel && <button className="btn btn--ghost btn--mini" disabled={!ready || busy !== null} onClick={() => act(`cancel-${row.order_id}`, `Cancel this unfilled ${row.symbol} PAPER order?`, () => api.paperOrderCancel(row.order_id))}>{busy === `cancel-${row.order_id}` ? 'Cancelling…' : 'Cancel order'}</button>}
            </div>
          ))}
          {actualPositions.map((row) => (
            <div className="paperport__brokerrow" key={`position-${row.contract_id}`}>
              <span><b>{row.symbol}</b> {row.quantity} shares · {ret(row.portfolio_weight_pct)} · P&amp;L {portfolioMoney(row.currency, row.unrealized_pnl)}</span>
              <button className="btn btn--ghost btn--mini" disabled={!ready || busy !== null} onClick={() => act(`close-${row.contract_id}`, `Close the entire ${row.symbol} PAPER position at market? Its value returns to cash after the fill.`, () => api.paperPositionClose(row.contract_id))}>{busy === `close-${row.contract_id}` ? 'Closing…' : 'Close to cash'}</button>
            </div>
          ))}
        </div>
      )}
      <div className={`paperport__lock${ready ? ' paperport__lock--ready' : ''}`} role="status" aria-live="polite">
        <span>{automatic?.enabled ? 'Automatic paper execution on' : ready ? 'Paper execution ready' : portfolio?.execution.status === 'ready' ? 'View only · operator controls locked' : 'Execution locked'}</span>
        <small title="Sizes: low conviction 5%, high conviction 10% at confidence 75 or more.">{portfolio?.execution.detail || 'No order can be sent.'}{lastAutomatic ? ` Last automatic result: ${lastAutomatic.outcome.replace(/_/g, ' ')} at ${lastAutomatic.at}${lastAutomatic.ticker ? ` after ${lastAutomatic.ticker} research` : ''} — ${lastAutomatic.detail}` : automatic?.enabled ? ' Waiting for the next verified published Research call.' : ''}</small>
        {ready && <button className="btn btn--amber btn--mini" disabled={busy !== null || !portfolio?.target.valid || !syncNeeded} onClick={() => act('sync', `Reconcile IBKR PAPER to the verified current Nostra target now${targetPositions.length ? ` (${targetPositions.length} position${targetPositions.length === 1 ? '' : 's'})` : ' (100% cash)'}? Any required close must fill before a replacement opens. Historical calls will not be backdated.`, () => api.paperPortfolioSync())}>{busy === 'sync' ? 'Sending…' : syncNeeded ? 'Sync now' : 'No trade now'}</button>}
      </div>
    </section>
  )
}
