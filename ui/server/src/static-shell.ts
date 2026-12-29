import { createHash } from 'node:crypto'

// Which SPA shell a non-asset URL falls back to. The cockpit ships two: the desktop app at / and the
// phone chat shell at /m/ (ui/dist/m/index.html). Pure so the routing rule is testable without booting
// Fastify — the caller's notFoundHandler has already 404'd /api/* and any path with a file extension.
//
// The prefix must match exactly /m, /m/, /m?…, /m#…, /m/anything — and never /moo or /mx: a path that
// merely STARTS with the letter m silently serving the wrong app would be the worst kind of bug (no
// error, just the desktop bundle where the phone one belongs).
export function shellForUrl(url: string): 'mobile' | 'desktop' {
  return /^\/m(?:[/?#]|$)/.test(url) ? 'mobile' : 'desktop'
}

import { isDiscoveryPage, type DiscoveryPage } from '../../shared/ideas-workspace'

/** Names the web app a built index.html belongs to. Its script and style names carry content hashes, so the
 *  id changes exactly when the app does. Null for a file a build is still writing: half a page is not a version. */
export const webBuildId = (indexHtml: string): string | null =>
  /<\/html>\s*$/i.test(indexHtml) ? createHash('sha256').update(indexHtml).digest('hex').slice(0, 16) : null

/** Tell the page which build it is. /api/health repeats the current id, and a tab that finds the two apart is
 *  running an old copy (ui/web/src/lib/freshVersion.ts). */
export const stampWebBuild = (indexHtml: string): string => {
  const id = webBuildId(indexHtml)
  return id ? indexHtml.replace('<head>', () => `<head><script>window.__WEB_BUILD__='${id}'</script>`) : indexHtml
}

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Called only for the live desktop home document. Static assets, mobile and deep links stay generic.
 *  `themeDesk`: the swarm served here declares a themes board, so its stage opens on the themes desk.
 *  The shell then says so (a paint hint the browser uses to hold a neutral stage until swarm discovery
 *  answers) and never paints the events preview, which is the first frame of a stage it no longer opens on. */
export function liveDesktopShell(html: string, landing: DiscoveryPage | null, opts: { themeDesk?: boolean } = {}): string {
  const marker = `<script>window.__ENGINE_LIVE__=true;window.__SCREENER_HOME__=true${opts.themeDesk ? ';window.__THEME_DESK_HOME__=true' : ''}</script>`
  // Begin the private request only for a saved Portfolio selection. Nothing from the account book
  // goes in the document, intermediary caches, persistent browser storage, or the static build.
  const preload = `<script>try{
    if(localStorage.getItem('nsw.personalScope')==='portfolio' && !(matchMedia('(pointer: coarse)').matches && matchMedia('(max-width: 820px)').matches && localStorage.getItem('nsw.forceDesktop')!=='1')){
      const controller=new AbortController();
      const deadline=setTimeout(()=>controller.abort(),15000);
      window.__portfolioBoot={at:Date.now(),read:fetch('/api/portfolio/membership',{credentials:'same-origin',cache:'no-store',priority:'high',signal:controller.signal}).then(r=>r.ok?r.json():null).catch(()=>null).finally(()=>clearTimeout(deadline))};
      setTimeout(()=>delete window.__portfolioBoot,15000)
    }
  }catch(e){}</script>`
  html = html.replace('<head>', '<head>' + marker + preload)
  if (opts.themeDesk) return html
  if (!landing || !isDiscoveryPage(landing) || landing.rows.some(row => row.kind !== 'event' || row.archive_reason !== null)) return html
  const json = JSON.stringify(landing).replace(/</g, '\\u003c')
  // A very large report family should take the normal API path, never hold up the document.
  if (Buffer.byteLength(json) > 64 * 1024) return html
  const titles = landing.rows.map(row => {
    const e = row.event!, source = e.reports[0]
    return `<article style="margin:1.2rem 0"><strong elementtiming="screener-content">${escapeHtml(e.title)}</strong><p>${escapeHtml(e.latest_change)}</p><a style="color:inherit" href="${escapeHtml(source.url)}" rel="noreferrer" target="_blank">Read ${escapeHtml(source.publisher)}</a></article>`
  }).join('')
  const preview = `<main aria-label="Developing events" style="min-height:100vh;padding:2rem clamp(1rem,5vw,5rem);font:16px/1.5 system-ui;background:#111317;color:#f4f5f6"><small>Nostra · Screener</small><h1>Developing events</h1><small>Global events · Checked ${escapeHtml(landing.projected_at)}</small>${titles || '<p elementtiming="screener-content">No developing events are available yet.</p>'}<p style="font-size:.85em">If the controls do not appear, <a style="color:inherit" href="">reload the dashboard</a>.</p></main>`
  // Use callback replacements: dollar sequences in a source headline must stay literal.
  return html.replace(/<link rel="stylesheet"(?=[\s>])/g,
      '<link rel="stylesheet" media="print" data-screener-style onload="this.media=\'all\'" onerror="this.media=\'all\'"')
    .replace(/<main aria-label="Dashboard startup"[\s\S]*?<\/main>/, () => preview)
    .replace('</head>', () => `<script type="application/json" id="screener-first-page">${json}</script></head>`)
}
