import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { digest, ensure, passwordHash, sessionHash, setSession, verify } from './security'

type Account = { email: string; password: string; name?: string }
type LoginInfo = { id?: string; password_hash?: string }
const headers = { 'Cache-Control': 'private, no-store' }

// Only the Next.js server can initiate this transport. Never relay client headers,
// cookies, requested URLs or arbitrary authentication commands to the storage API.
export async function hosted(req: NextRequest, path: string[], body: unknown, account?: Account) {
  const origin = process.env.CAMPUS_STORE_ORIGIN
  const token = process.env.CAMPUS_STORE_TOKEN
  ensure(
    origin &&
      token &&
      token.length >= 48 &&
      origin.startsWith('https://') &&
      new URL(origin).origin === origin,
    503,
    'Storage is not configured.',
  )
  const previous = sessionHash(req)
  async function send(action: string, payload: object) {
    const res = await fetch(origin + '/edutrack-store', {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      headers: { 'content-type': 'application/json', 'x-edutrack-token': token!, origin: origin! },
      body: JSON.stringify({ action, previous, ...payload }),
    })
    ensure(res.headers.get('content-type')?.includes('application/json'), 503, 'Storage unavailable.')
    const data = await res.json()
    if (!res.ok) ensure(false, res.status, data.error || 'Please try again later.')
    return { data, status: res.status }
  }
  if (account) {
    const { email, password, name } = account
    const registering = name !== undefined
    const info = (await send('check', { email, registering })).data as LoginInfo
    const value = randomBytes(32).toString('base64url')
    const hash = digest(value)
    if (registering) {
      await send('register', { email, name, password_hash: await passwordHash(password), hash })
    } else {
      ensure(
        (await verify(password, info.password_hash)) && info.id,
        401,
        'Incorrect credentials or inactive account.',
      )
      await send('login', { id: info.id, hash })
    }
    const reply = NextResponse.json({ ok: true }, { status: registering ? 201 : 200, headers })
    setSession(reply, value)
    return reply
  }
  if (req.method === 'POST' && path.join('/') === 'auth/logout') {
    await send('logout', {})
    const reply = NextResponse.json({ ok: true }, { headers })
    setSession(reply, '')
    return reply
  }
  ensure(path.length <= 3 && path.every((p) => /^[a-z0-9_-]{1,128}$/i.test(p)), 404, 'Unknown endpoint.')
  ensure(req.nextUrl.search.length < 4096, 400, 'Query too long.')
  const result = await send('request', { method: req.method, path, query: req.nextUrl.search, body })
  return NextResponse.json(result.data, { status: result.status, headers })
}
