import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { FastifyRequest } from 'fastify'
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose'
import { privateMemoReader } from '../src/private-memo-access'

const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'private-memo-access-'))
const originalHome = process.env.HOME
const originalFetch = globalThis.fetch
const config = path.join(root, '.config/nostra-engine/private-memos/access.json')
const issuer = 'https://example-team.cloudflareaccess.com'
const audience = 'a'.repeat(64)
const pin = (value: unknown = { issuer, audience }) => fs.writeFileSync(config, JSON.stringify(value), { mode: 0o600 })
const request = (token?: string | string[]) => ({
  headers: { 'cf-access-jwt-assertion': token, 'cf-access-authenticated-user-email': 'not-the-token-owner@example.net' },
}) as unknown as FastifyRequest

try {
  process.env.HOME = root
  fs.mkdirSync(path.dirname(config), { recursive: true, mode: 0o700 })
  const key = await generateKeyPair('RS256')
  const otherKey = await generateKeyPair('RS256')
  const jwk = { ...await exportJWK(key.publicKey), kid: 'fixture', alg: 'RS256' }
  const now = Math.floor(Date.now() / 1000)
  const claims = { type: 'app', sub: 'human-subject', email: 'Test.Owner@Example.net',
    exp: now + 180, iat: now, nbf: now, iss: issuer, aud: [audience] }
  const sign = (changes: JWTPayload = {}, signingKey = key.privateKey) => new SignJWT({ ...claims, ...changes })
    .setProtectedHeader({ alg: 'RS256', kid: 'fixture' }).sign(signingKey)
  const good = await sign()
  let fetchCount = 0
  let available = true
  globalThis.fetch = async (resource, options) => {
    ++fetchCount
    assert.equal(String(resource), issuer + '/cdn-cgi/access/certs')
    assert.equal(options?.redirect, 'manual')
    return available ? Response.json({ keys: [jwk] }) : new Response(null, { status: 503 })
  }
  assert.equal(await privateMemoReader(request(good)), null, 'unenrolled')
  pin()
  for (const h of [undefined, '', ['duplicated', 'assertion'], 'invalid.token']) {
    assert.equal(await privateMemoReader(request(h)), null, 'email header alone cannot authenticate')
  }
  available = false
  assert.equal(await privateMemoReader(request(good)), null, 'JWKS failure')
  available = true
  assert.equal(await privateMemoReader(request(good)), 'test.owner@example.net', 'uses signed normalized human identity')
  // Cached keys avoid a network call on every report or another lookup for an invalid signature.
  const afterVerified = fetchCount
  assert.equal(await privateMemoReader(request(good)), 'test.owner@example.net')
  assert.equal(await privateMemoReader(request(await sign({}, otherKey.privateKey))), null)
  assert.equal(fetchCount, afterVerified)
  for (const invalid of [
    { aud: 'b'.repeat(64) }, { aud: [audience, 'b'.repeat(64)] }, { aud: undefined },
    { iss: 'https://other.cloudflareaccess.com' }, { exp: now - 1 }, { exp: undefined },
    { iat: now + 60 }, { iat: undefined }, { nbf: now + 60 },
    { type: 'org' }, { type: 'meta' }, { sub: '' }, { email: undefined }, { email: 'local' },
    { common_name: 'service.access' }, { service_token_status: true }, { service_token_id: 'service' },
  ]) {
    assert.equal(await privateMemoReader(request(await sign(invalid))), null, JSON.stringify(invalid))
  }
  const hmac = await new SignJWT(claims).setProtectedHeader({ alg: 'HS256', kid: 'fixture' })
    .sign(new Uint8Array(32).fill(2))
  assert.equal(await privateMemoReader(request(hmac)), null, 'unsupported signature algorithm')

  // An enrollment change or removal takes effect immediately, even with a hot signing-key cache.
  pin({ issuer, audience: 'b'.repeat(64) })
  assert.equal(await privateMemoReader(request(good)), null)
  for (const badSettings of [[], { issuer }, { issuer, audience: 'short' }, { issuer: issuer + '/', audience },
    { issuer: issuer + '.example.org', audience }, { issuer: 'http://example-team.cloudflareaccess.com', audience },
    { issuer, audience, jwks: 'https://external.invalid/keys' }]) {
    pin(badSettings)
    assert.equal(await privateMemoReader(request(good)), null)
  }
  pin()
  fs.chmodSync(config, 0o644)
  assert.equal(await privateMemoReader(request(good)), null, 'not owner-only')
  fs.chmodSync(config, 0o600)
  const moved = config + '.saved'
  fs.renameSync(config, moved); fs.symlinkSync(moved, config)
  assert.equal(await privateMemoReader(request(good)), null, 'symlink')
  fs.unlinkSync(config); fs.linkSync(moved, config)
  assert.equal(await privateMemoReader(request(good)), null, 'hard link')
  fs.unlinkSync(config); fs.renameSync(moved, config)
  fs.chmodSync(path.dirname(config), 0o755)
  assert.equal(await privateMemoReader(request(good)), null, 'public enrollment directory')
  fs.chmodSync(path.dirname(config), 0o700)
  assert.equal(await privateMemoReader(request(good)), 'test.owner@example.net')
  fs.unlinkSync(config)
  assert.equal(await privateMemoReader(request(good)), null)
  assert.equal(fetchCount, afterVerified, 'never fetched signing keys from malformed configuration')
  console.log('Private memo access pins, signed identities, key cache and fail-closed cases passed')
} finally {
  if (originalHome === undefined) delete process.env.HOME
  else process.env.HOME = originalHome
  globalThis.fetch = originalFetch
  fs.rmSync(root, { recursive: true, force: true })
}
