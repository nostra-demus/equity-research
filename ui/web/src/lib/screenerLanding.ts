import { isDiscoveryPage, type DiscoveryPage } from '../../../shared/ideas-workspace'

export const hasScreenerHome = typeof window !== 'undefined'
  && (window as Window & { __SCREENER_HOME__?: boolean }).__SCREENER_HOME__ === true

/** The live shell's paint hint: the swarm it serves opens on the themes desk. It only decides what the
 *  stage shows while swarm discovery is still in flight; the desk itself mounts on the manifest field alone. */
export const themeDeskHinted = typeof window !== 'undefined'
  && (window as Window & { __THEME_DESK_HOME__?: boolean }).__THEME_DESK_HOME__ === true

export function firstEventsPage(): DiscoveryPage | null {
  if (!hasScreenerHome) return null
  try {
    const raw = document.getElementById('screener-first-page')?.textContent
    const page = raw && JSON.parse(raw)
    return isDiscoveryPage(page) && page.rows.every(c => c.kind === 'event' && c.archive_reason === null)
      ? page : null
  } catch { return null }
}
