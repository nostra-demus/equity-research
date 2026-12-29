// Pure helpers behind the leading-companies view (components/screener/LeadingCompanies.tsx): every company on
// the board, once per industry, with the page that shows its size and every theme that touches it.

import { CATEGORY_LABEL, THEME_CATEGORIES, type CompanySide, type InvestorTheme, type ProofOfScale, type ThemeBoard, type ThemeCategory } from '../../../shared/theme-board'

export interface CompanyTheme { theme: InvestorTheme; side: CompanySide }
export interface LeadingCompany {
  name: string
  ticker: string | null
  exchange: string | null
  country: string | null
  proof: ProofOfScale | null
  /** Every theme on the board that lists the company, in board order: a miner of two metals shows both. */
  themes: CompanyTheme[]
}
export interface CompanyIndustry { name: string; companies: LeadingCompany[] }
export interface CompanyGroup { category: ThemeCategory; label: string; industries: CompanyIndustry[]; companies: number }

/** The board has a leading-companies view only when it lists companies for their size. */
export const hasLeadingCompanies = (board: Pick<ThemeBoard, 'themes'>): boolean =>
  board.themes.some((t) => t.companies.some((c) => c.proof_of_scale))

/** Companies grouped the way a reader looks for them: kind of goods, then industry. Order follows the board. */
export function companyGroups(board: Pick<ThemeBoard, 'themes'>): CompanyGroup[] {
  const themesOf = new Map<string, CompanyTheme[]>()
  for (const theme of board.themes) {
    for (const c of theme.companies) themesOf.set(c.name, [...(themesOf.get(c.name) ?? []), { theme, side: c.side }])
  }
  return THEME_CATEGORIES.flatMap((category) => {
    const industries = new Map<string, Map<string, LeadingCompany>>()
    for (const theme of board.themes) {
      if (theme.category !== category) continue
      for (const c of theme.companies) {
        const industry = c.sub_sector ?? c.sector ?? 'Other'
        const rows = industries.get(industry) ?? new Map<string, LeadingCompany>()
        const known = rows.get(c.name)
        if (!known) {
          rows.set(c.name, {
            name: c.name, ticker: c.ticker, exchange: c.exchange, country: c.country ?? null, proof: c.proof_of_scale ?? null,
            themes: themesOf.get(c.name) ?? [],
          })
        } else if (!known.proof && c.proof_of_scale) known.proof = c.proof_of_scale
        industries.set(industry, rows)
      }
    }
    if (!industries.size) return []
    const list = [...industries].map(([name, rows]) => ({ name, companies: [...rows.values()] }))
    return [{ category, label: CATEGORY_LABEL[category], industries: list, companies: new Set(list.flatMap((i) => i.companies.map((c) => c.name))).size }]
  })
}

/** How many different companies and countries the board covers. */
export function companyReach(board: Pick<ThemeBoard, 'themes'>): { companies: number; countries: number } {
  const all = board.themes.flatMap((t) => t.companies)
  return { companies: new Set(all.map((c) => c.name)).size, countries: new Set(all.flatMap((c) => (c.country ? [c.country] : []))).size }
}
