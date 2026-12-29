// The two-shell fallback rule: /m-prefixed non-asset paths get the phone shell, everything else the
// desktop one. The dangerous failure is silent — /moo serving the mobile bundle, or /m/history serving
// the desktop one, is no error anywhere, just the wrong app. Run: npx tsx test/static-shell.test.ts
import assert from 'node:assert/strict'
import { liveDesktopShell, shellForUrl, stampWebBuild, webBuildId } from '../src/static-shell'

let passed = 0
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

check('every spelling of the mobile prefix routes to the phone shell', () => {
  for (const u of ['/m', '/m/', '/m/history', '/m/anything/deep', '/m?x=1', '/m#frag', '/m/?utm=1']) {
    assert.equal(shellForUrl(u), 'mobile', u)
  }
})

check('paths that merely START with m stay on the desktop shell', () => {
  for (const u of ['/', '/moo', '/mx', '/mobile', '/market', '/m2', '/am', '/screener/m']) {
    assert.equal(shellForUrl(u), 'desktop', u)
  }
})

check('the page names its own build, and only a different build changes the name', () => {
  const html = (js: string) => `<!doctype html><html><head><script src="/assets/${js}.js"></script></head><body></body></html>`
  const id = webBuildId(html('index-abc'))
  assert.match(String(id), /^[0-9a-f]{16}$/)
  for (const half of ['', html('index-abc').slice(0, 60)]) {
    assert.equal(webBuildId(half), null, 'a file a build is still writing is not a version')
    assert.equal(stampWebBuild(half), half)
  }
  assert.equal(webBuildId(html('index-abc')), id)
  assert.notEqual(webBuildId(html('index-def')), id)
  assert.ok(stampWebBuild(html('index-abc')).includes(`<head><script>window.__WEB_BUILD__='${id}'</script>`))
})

check('global events are readable without JS, untrusted text stays inert, and a missing snapshot cannot claim an empty feed', () => {
  const html = '<head><link rel="stylesheet" href="/example.css"></head><main aria-label="Dashboard startup">Loading</main>'
  const title = 'Deal </script><script>alert(1)</script> & $&'
  const at = '2026-10-01T12:00:00Z'
  const card = { key: 'event-' + 'a'.repeat(24), kind: 'event', aliases: ['family:id'], sides: [], listings: { long: null, short: null },
    updated_at: at, priority: 1, payload: {}, expired: false, archive_reason: null, archived_at: null, action_revision: null,
    event: { title, latest_change: title, implications: [], summary_status: 'reports_only', regions: [], topics: [], independent_stories: 1,
      reports: [{ event_id: 'event', family: 'id', headline: title, at, time_basis: 'source', publisher: 'Wire', url: 'https://example.com/report', stance: 'reported' }] } }
  const page = { schema_version: 'ideas-workspace/v1', rows: [structuredClone(card)], total: 1, hidden: 0, next_cursor: null, notices: [], projected_at: at }
  const out = liveDesktopShell(html, page as import('../../shared/ideas-workspace').DiscoveryPage)
  assert.match(out, /Read Wire/)
  assert.match(out, /&lt;script&gt;alert/)
  assert.doesNotMatch(out, /<script>alert|Dashboard startup/)
  assert.equal(JSON.parse(out.match(/id="screener-first-page">([^<]+)<\/script>/)![1]).rows[0].event.title, title)
  for (const event of [undefined, { ...card.event, reports: [] }]) {
    const malformed = { ...page, rows: [{ ...card, event }] } as unknown as import('../../shared/ideas-workspace').DiscoveryPage
    assert.match(liveDesktopShell(html, malformed), /Dashboard startup/, 'no verified source means no partial or misleading preview')
  }
  assert.match(liveDesktopShell(html, null), /Dashboard startup/)
  assert.doesNotMatch(liveDesktopShell(html, null), /No developing events|data-screener-style/)
})
check('a swarm that opens on the themes desk says so in the shell and never paints the events preview', () => {
  const html = '<head><link rel="stylesheet" href="/example.css"></head><main aria-label="Dashboard startup">Loading</main>'
  const at = '2026-10-01T12:00:00Z'
  const page = { schema_version: 'ideas-workspace/v1', total: 1, hidden: 0, next_cursor: null, notices: [], projected_at: at, rows: [{
    key: 'event-' + 'a'.repeat(24), kind: 'event', aliases: ['family:id'], sides: [], listings: { long: null, short: null },
    updated_at: at, priority: 1, payload: {}, expired: false, archive_reason: null, archived_at: null, action_revision: null,
    event: { title: 'A developing event', latest_change: 'It moved', implications: [], summary_status: 'reports_only', regions: [], topics: [], independent_stories: 1,
      reports: [{ event_id: 'event', family: 'id', headline: 'A developing event', at, time_basis: 'source', publisher: 'Wire', url: 'https://example.com/report', stance: 'reported' }] } }] } as unknown as import('../../shared/ideas-workspace').DiscoveryPage
  assert.match(liveDesktopShell(html, page), /Read Wire/, 'the same page does paint when the desk is not declared')
  const desk = liveDesktopShell(html, page, { themeDesk: true })
  assert.match(desk, /window\.__ENGINE_LIVE__=true;window\.__SCREENER_HOME__=true;window\.__THEME_DESK_HOME__=true/)
  assert.match(desk, /Dashboard startup/)
  assert.doesNotMatch(desk, /Read Wire|screener-first-page|data-screener-style/)
  for (const plain of [liveDesktopShell(html, page), liveDesktopShell(html, null), liveDesktopShell(html, null, {})]) {
    assert.doesNotMatch(plain, /__THEME_DESK_HOME__/, 'no hint unless the desk is declared')
  }
})
const EXPECTED_CHECKS = 4
assert.ok(passed >= EXPECTED_CHECKS, `only ${passed} checks ran, expected at least ${EXPECTED_CHECKS}`)
console.log(`\nstatic-shell.test.ts: ${passed} checks passed`)
