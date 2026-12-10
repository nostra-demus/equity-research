import { create } from 'zustand'
import { useMemo } from 'react'
import { api, type CompanyFacet, type SymbolGroup } from './api'
import { useStore } from './store'
import type { WatchlistRead } from './types'
import { cleanTicker, coreCompanyName, groupListingCountry, normTicker, tickerHitAny } from './symbology'
import { companyMatches, type Filterable, type CompanyPick } from '../components/screener/FeedFilters'
import { mergeCompanyOptions } from '../components/screener/CompanyFilter'

export type PersonalMember = CompanyPick & { listingMarkets?: { ticker: string; country?: string }[] }

export type PersonalScope = 'portfolio' | 'watchlist' | 'universe'
export const SCOPE_LABELS = { portfolio: 'Portfolio', watchlist: 'Watchlist', universe: 'Universe' }
// Same currency-to-market fallback as the portfolio quote lane; EUR has no single market.
const CURRENCY_MARKET: Record<string, string> = { USD: 'US', INR: 'IN', NOK: 'NO', GBP: 'GB', JPY: 'JP', HKD: 'HK', CHF: 'CH', SEK: 'SE', DKK: 'DK', ISK: 'IS', CAD: 'CA', AUD: 'AU', NZD: 'NZ', SAR: 'SA', AED: 'AE', QAR: 'QA', KWD: 'KW', OMR: 'OM', BHD: 'BH', ILS: 'IL', ZAR: 'ZA', NGN: 'NG', EGP: 'EG', KRW: 'KR', TWD: 'TW', SGD: 'SG', CNY: 'CN', CNH: 'CN', MYR: 'MY', IDR: 'ID', THB: 'TH', PHP: 'PH', VND: 'VN', BRL: 'BR', MXN: 'MX', CLP: 'CL', ARS: 'AR', PEN: 'PE', COP: 'CO', PLN: 'PL', TRY: 'TR', CZK: 'CZ', HUF: 'HU' }
export function memberCountry(ticker: string, exchange: string | null = '', currency: string | null = ''): string | undefined {
  return groupListingCountry(ticker, [], (exchange || '').split(':')[0]) || CURRENCY_MARKET[(currency || '').toUpperCase()]
}
const STORAGE_KEY = 'nsw.personalScope'
export function readPersonalScope(): PersonalScope {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'portfolio' || saved === 'watchlist' || saved === 'universe') return saved
  } catch { /* private browsing */ }
  return 'universe'
}

export function portfolioMembers(positions: { symbol: string; currency: string | null }[]): PersonalMember[] {
  const members = new Map<string, PersonalMember>()
  for (const position of positions) {
    const ticker = cleanTicker(position.symbol)
    if (!ticker) continue
    const listingCountry = memberCountry(ticker, '', position.currency || '')
    members.set(`${ticker}|${listingCountry || ''}`, { ticker, name: '', listingCountry })
  }
  return [...members.values()]
}
export function watchlistMembers(read: WatchlistRead): PersonalMember[] {
  return read.rows.filter((row) => !row.archive || row.resurfaced).map((row) => ({
    ticker: row.ticker, name: row.company_name || '',
    listingCountry: memberCountry(row.ticker, row.exchange || '', row.currency || ''),
  }))
}

// Resolve only a unique directory identity. Search results are suggestions, not proof that every
// returned company is owned. Ambiguous bare symbols retain exact ticker matching without name expansion.
export function enrichMember(member: PersonalMember, groups: SymbolGroup[]): PersonalMember {
  const listingsOf = (group: SymbolGroup) => {
    const listings = group.listings?.length ? group.listings : [group.symbol, ...(group.aliases || [])].map((symbol) => ({
      symbol, exchange: group.aliasExchanges?.[symbol] || (normTicker(symbol) === normTicker(group.symbol) ? group.exchange : ''),
    }))
    return listings.map((listing) => ({ ticker: normTicker(listing.symbol), country: groupListingCountry(listing.symbol, [], listing.exchange) }))
  }
  const eligible = groups.filter((group) => listingsOf(group).some((listing) =>
    tickerHitAny(member.ticker, [listing.ticker]) && (!member.listingCountry || !listing.country || listing.country === member.listingCountry)))
  const exact = eligible.filter((g) => [g.symbol, ...(g.aliases || [])].some((s) => normTicker(s) === normTicker(member.ticker)))
  const candidates = exact.length ? exact : eligible.filter((g) => tickerHitAny(member.ticker, [g.symbol, ...(g.aliases || [])].map(normTicker)))
  if (candidates.length !== 1) return member
  const option = mergeCompanyOptions([], candidates)[0]
  return { ...option, listingMarkets: listingsOf(candidates[0]), ticker: member.ticker, tickerAliases: [option.ticker!, ...(option.tickerAliases || [])], aliases: member.name ? [member.name] : undefined }
}

export function memberWithFacets(member: PersonalMember, facets: CompanyFacet[]): PersonalMember {
  const identityNames = [member.name, ...(member.aliases || [])].map(coreCompanyName).filter(Boolean)
  const matches = facets.filter((facet) => identityNames.length > 0
    && [facet.name, ...(facet.aliases || [])].some((name) => identityNames.includes(coreCompanyName(name)))
    && tickerHitAny(facet.ticker, [member.ticker || '', ...(member.tickerAliases || [])].map(normTicker))
    && (!member.listingCountry || !facet.listingCountry || member.listingCountry === facet.listingCountry))
  return { ...member, aliases: [...(member.aliases || []), ...matches.flatMap((facet) => [facet.name, ...(facet.aliases || [])])] }
}

export function matchesPersonalScope(item: Filterable, scope: PersonalScope, members: readonly PersonalMember[]): boolean {
  return scope === 'universe' || members.some((member) => {
    // A cross-listed issuer has no single country. Check the matching listing's own market instead:
    // NHY/NO remains a match for NHYDY, while CAT/AU is not a match for Caterpillar's CAT/US + CAT.DE.
    const companies = member.listingMarkets?.length ? item.companies?.filter((company) => {
      if (!company.listing_country || !company.ticker) return true
      const matching = member.listingMarkets!.filter((listing) => tickerHitAny(company.ticker, [listing.ticker]))
      return !matching.length || matching.some((listing) => !listing.country || listing.country === company.listing_country)
    }) : item.companies
    return companyMatches({ ...item, companies }, member.listingMarkets?.length ? { ...member, listingCountry: undefined } : member)
  })
}

type Membership = { members: PersonalMember[]; status: 'idle' | 'loading' | 'ready' | 'error'; error: string | null; asOf: string | null; unresolved: number; warning?: string | null; resolving?: boolean }
const emptyMembership = (): Membership => ({ members: [], status: 'idle', error: null, asOf: null, unresolved: 0 })
interface PersonalScopeState {
  scope: PersonalScope
  portfolio: Membership
  watchlist: Membership
  setScope: (scope: PersonalScope) => void
  refresh: (scope: PersonalScope) => Promise<void>
}
type Lane = Exclude<PersonalScope, 'universe'>
const pending = new Map<Lane, Promise<void>>()
const generation = { portfolio: 0, watchlist: 0 }
const resolvedMembers = new Map<string, { member: PersonalMember; at: number }>()
const directoryReads = new Map<string, Promise<SymbolGroup[]>>()
function directoryGroups(q: string) {
  const pending = directoryReads.get(q)
  if (pending) return pending
  const read = api.symbolSearch(q).catch(() => []).finally(() => directoryReads.delete(q))
  directoryReads.set(q, read)
  return read
}
export const usePersonalScopeStore = create<PersonalScopeState>((set) => ({
  scope: readPersonalScope(), portfolio: emptyMembership(), watchlist: emptyMembership(),
  setScope: (scope) => { set({ scope }); try { localStorage.setItem(STORAGE_KEY, scope) } catch { /* private browsing */ } },
  refresh: (kind) => {
    if (kind === 'universe') return Promise.resolve()
    const running = pending.get(kind)
    if (running) return running
    const version = ++generation[kind]
    set((s) => ({ [kind]: { ...s[kind], status: 'loading' } }))
    const load = async () => {
      try {
        const read = kind === 'portfolio' ? await api.portfolioMembership() : await api.watchlist()
        if (!read) throw new Error(`Could not read your ${kind}.`)
        if ('error' in read && read.error) throw new Error(String(read.error))
        const warning = 'unreadable' in read && read.unreadable.length
          ? `${read.unreadable.length} watchlist entries could not be read; showing the readable companies.` : null
        const members = 'positions' in read ? portfolioMembers(read.positions) : watchlistMembers(read)
        const asOf = 'positions' in read ? read.asOf : read.as_of
        const key = (m: PersonalMember) => JSON.stringify([kind, m.ticker, m.listingCountry, m.name])
        const cached = members.map(m => resolvedMembers.get(key(m)))
        const known = members.map((m, i) => cached[i]?.member || m)
        const todo = members.map((_, i) => i).filter(i => !cached[i] || Date.now() - cached[i]!.at > 600_000)
        // The next authoritative read may proceed even if today's directory lookup is still slow.
        pending.delete(kind)
        const base = { status: 'ready', error: null, warning, asOf, unresolved: 0 } as const
        set({ [kind]: { ...base, members: [...known], resolving: todo.length > 0 } })
        // Exact, market-qualified members are usable immediately. Limit background directory traffic
        // so a large portfolio cannot monopolize the browser's connections during startup.
        let next = 0, unresolved = 0
        const enrich = async () => {
          while (version === generation[kind] && next < todo.length) {
            const i = todo[next++], member = members[i]
            const groups = await directoryGroups(member.ticker || member.name)
            if (version !== generation[kind]) return
            const enriched = enrichMember(member, groups)
            if (enriched !== member) { resolvedMembers.set(key(member), { member: enriched, at: Date.now() }); known[i] = enriched }
            else unresolved++
          }
        }
        await Promise.all(Array.from({ length: Math.min(3, todo.length) }, enrich))
        if (version === generation[kind] && todo.length) set({ [kind]: { ...base, members: [...known], unresolved, resolving: false } })
      } catch (error) {
        if (version !== generation[kind]) return
        set({ [kind]: { members: [], status: 'error', error: error instanceof Error ? error.message : 'Could not load companies.', asOf: null, unresolved: 0 } })
      }
    }
    const promise = load().finally(() => { if (pending.get(kind) === promise) pending.delete(kind) })
    pending.set(kind, promise)
    return promise
  },
}))

export function usePersonalScope(enabled = true) {
  const selected = usePersonalScopeStore((s) => s.scope)
  const portfolio = usePersonalScopeStore((s) => s.portfolio)
  const watchlist = usePersonalScopeStore((s) => s.watchlist)
  const facets = useStore((s) => s.scFacets?.companies)
  const scope = enabled ? selected : 'universe'
  // Universe does not depend on holdings, watchlist refresh status, or company facets.
  const membership = scope === 'universe' ? null : scope === 'watchlist' ? watchlist : portfolio
  const scopeFacets = scope === 'universe' ? undefined : facets
  return useMemo(() => {
    const members = membership && (membership.status === 'ready' || membership.status === 'loading') ? membership.members.map((member) => memberWithFacets(member, scopeFacets || [])) : []
    return ({
    scope, label: SCOPE_LABELS[scope], membership,
    matches: (item: Filterable) => matchesPersonalScope(item, scope, members),
    company: (ticker?: string | null, name = '', listingCountry?: string | null) => matchesPersonalScope({ headline: '', companies: [{ ticker: ticker || null, name, listing_country: listingCountry }] }, scope, members),
  }) }, [scope, membership, scopeFacets])
}
