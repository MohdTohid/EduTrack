import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { NextRequest, NextResponse } from 'next/server'
import type { Query } from './database'
import type { User } from '../lib/models'
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function ensure(ok: unknown, status: number, msg: string): asserts ok {
  if (!ok) throw new Problem(status, msg)
}
export const digest = (raw: string) => createHash('sha256').update(raw).digest('hex')
export const userColumns = 'id,name,email,role,department,active'
const secure = process.env.APP_ORIGIN?.startsWith('https://') === true
const cookie = secure ? '__Host-edutrack' : 'edutrack'
export function checkOrigin(req: NextRequest) {
  const host = req.headers.get('host') || ''
  const origin = process.env.APP_ORIGIN
  if (origin)
    ensure(
      secure && new URL(origin).origin === origin,
      503,
      'Configure an HTTPS origin without a trailing slash.',
    )
  if (!origin)
    ensure(/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host), 403, 'Set APP_ORIGIN for this host.')
  if (req.method !== 'GET') {
    ensure(
      req.headers.get('origin') === (origin || 'http://' + host),
      403,
      'Request origin is not allowed.',
    )
    ensure(req.headers.get('content-type')?.split(';')[0] === 'application/json', 415, 'Use JSON.')
  }
}
export const sessionHash = (req: NextRequest) => digest(req.cookies.get(cookie)?.value || '')
export function setSession(res: NextResponse, value: string) {
  res.cookies.set(cookie, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: value ? 604800 : 0,
  })
}
export async function newSession(q: Query, userId: string) {
  const token = randomBytes(32).toString('base64url')
  await q('DELETE FROM sessions WHERE expires < now()')
  await q("INSERT INTO sessions(hash,user_id,expires) VALUES($1,$2,now()+interval '7 days')", [
    digest(token),
    userId,
  ])
  return token
}
export async function current(q: Query, req: NextRequest) {
  return (
    (
      await q<User>(
        'SELECT ' +
          userColumns +
          ' FROM users WHERE active AND id=(SELECT user_id FROM sessions WHERE hash=$1 AND expires>now())',
        [sessionHash(req)],
      )
    )[0] || null
  )
}
function derive(password: string, salt: string) {
  return new Promise<Buffer>((ok, fail) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (e, b) =>
      e ? fail(e) : ok(b),
    ),
  )
}
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + (await derive(password, salt)).toString('hex')
}
export async function verify(password: string, stored?: string) {
  const [salt, hash] = (stored || 'missing:' + '00'.repeat(64)).split(':')
  return timingSafeEqual(await derive(password, salt), Buffer.from(hash, 'hex')) && !!stored
}
export async function throttle(q: Query, req: NextRequest, action: string, account: string) {
  const ip = process.env.TRUST_PROXY === 'true' ? req.headers.get('x-real-ip') || 'global' : 'global'
  await q('DELETE FROM attempts WHERE expires<now()')
  for (const [scope, max] of [
    [ip, ip === 'global' ? 200 : 35],
    ['account:' + account, 10],
  ] as const) {
    const [r] = await q<{ hits: number }>(
      "INSERT INTO attempts(key,hits,expires) VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET hits=attempts.hits+1 RETURNING hits",
      [digest(action + ':' + scope)],
    )
    ensure(r.hits <= max, 429, 'Too many attempts. Try again in 10 minutes.')
  }
}
