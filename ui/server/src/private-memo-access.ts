import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { FastifyRequest } from 'fastify'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { z } from 'zod'

const settings = z.strictObject({
  issuer: z.string().regex(/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/),
  audience: z.string().regex(/^[a-f0-9]{64}$/),
})
const humanEmail = z.string().trim().toLowerCase().max(254).email()
let keys: { issuer: string; resolver: ReturnType<typeof createRemoteJWKSet> } | undefined

// The on-disk pin is trusted only for this owner. Edits and removal apply to the next request.
// Keep the pin and signing-key discovery independent of every header and claim in the request.
function readSettings() {
  const uid = process.getuid?.()
  let directory = os.homedir()
  for (const segment of ['.', '.config', 'nostra-engine', 'private-memos']) {
    directory = path.join(directory, segment)
    const info = fs.lstatSync(directory)
    if (!info.isDirectory() || info.uid !== uid || (info.mode & (segment === 'private-memos' ? 0o077 : 0o022))) {
      throw new Error('unsafe private memo access directory')
    }
  }
  const fd = fs.openSync(path.join(directory, 'access.json'), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    const info = fs.fstatSync(fd)
    if (!info.isFile() || info.uid !== uid || info.nlink !== 1 || (info.mode & 0o077) || info.size > 2048) {
      throw new Error('unsafe private memo access config')
    }
    return settings.parse(JSON.parse(fs.readFileSync(fd, 'utf8')))
  } finally {
    fs.closeSync(fd)
  }
}

export async function privateMemoReader(req: FastifyRequest): Promise<string | null> {
  const assertion = req.headers['cf-access-jwt-assertion']
  if (typeof assertion !== 'string' || !assertion || assertion.length > 16_384) return null
  try {
    const { issuer, audience } = readSettings()
    if (keys?.issuer !== issuer) {
      keys = { issuer, resolver: createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer), { timeoutDuration: 3000 }) }
    }
    const { payload } = await jwtVerify(assertion, keys.resolver, {
      issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'type', 'sub', 'email'],
    })
    // Access signs both human and service application tokens. Its service token contains a
    // common_name and an empty sub. The login challenge and organization tokens have other types.
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
    if (audiences.length !== 1 || audiences[0] !== audience || payload.type !== 'app'
        || typeof payload.sub !== 'string' || !payload.sub.trim() || payload.common_name !== undefined
        || payload.service_token_id !== undefined || payload.service_token_status === true
        || !Number.isFinite(payload.exp) || !Number.isFinite(payload.iat) || payload.iat! > Date.now() / 1000) return null
    const email = humanEmail.safeParse(payload.email)
    return email.success ? email.data : null
  } catch {
    // Missing settings, invalid identity or unavailable signing keys cannot grant access.
    return null
  }
}
