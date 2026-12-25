import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { timingSafeEqual } from 'node:crypto'
import { database } from '@/server/database'
import { hosted } from '@/server/hosted'
import { adminRead, classes, clean, manage, paging } from '@/server/admin'
import {
  current,
  checkOrigin,
  ensure,
  digest,
  newSession,
  passwordHash,
  Problem,
  sessionHash,
  setSession,
  throttle,
  userColumns,
  verify,
} from '@/server/security'
import type { User } from '@/lib/models'
import { accountIssue, type AccountField } from '@/lib/account'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
type Context = { params: Promise<{ path: string[] }> }
function accountField(field: AccountField) {
  return z.string({ error: accountIssue(field, '') }).superRefine((value, ctx) => {
    const message = accountIssue(field, value)
    if (message) ctx.addIssue({ code: 'custom', message })
  })
}
const login = z
  .object({
    email: accountField('email').trim().toLowerCase(),
    password: accountField('password'),
  })
  .strict()
const register = login.extend({ name: accountField('name').trim() })
const response = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

async function read(req: NextRequest) {
  const reader = req.body?.getReader()
  if (!reader) return {}
  let size = 0,
    raw = ''
  const decoder = new TextDecoder()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    ensure(size <= 16384, 413, 'Request too large.')
    raw += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(raw + decoder.decode()) as unknown
  } catch {
    throw new Problem(400, 'Invalid JSON.')
  }
}
async function run(req: NextRequest, path: string[]) {
  const method = req.method,
    route = path.join('/'),
    op = method + ' ' + route
  checkOrigin(req)
  const body = method === 'GET' ? {} : await read(req)
  const data =
    op === 'POST auth/register'
      ? register.parse(body)
      : op === 'POST auth/login'
        ? login.parse(body)
        : undefined
  if (process.env.CAMPUS_STORE_ORIGIN || process.env.CAMPUS_STORE_TOKEN)
    return hosted(req, path, body, data)
  const db = await database(),
    q = db.query
  if (op === 'GET health') {
    await q('SELECT 1')
    return response({ ok: true })
  }
  if (data) {
    await throttle(q, req, route, data.email)
    const hash = 'name' in data ? await passwordHash(data.password) : null
    let accountId: string | undefined
    if (!hash) {
      const [account] = await q<{ id: string; password_hash: string; active: boolean }>(
        'SELECT id,password_hash,active FROM users WHERE email=$1',
        [data.email],
      )
      ensure(
        (await verify(data.password, account?.password_hash)) && account?.active,
        401,
        'Incorrect credentials or inactive account.',
      )
      accountId = account.id
    }
    const token = await db.transaction(async (tx) => {
      const uid =
        'name' in data
          ? (
              await tx<{ id: string }>(
                'INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id',
                [data.name, data.email, hash],
              )
            )[0].id
          : accountId!
      await tx('DELETE FROM sessions WHERE hash=$1', [sessionHash(req)])
      return newSession(tx, uid)
    })
    const res = response({ ok: true }, 'name' in data ? 201 : 200)
    setSession(res, token)
    return res
  }
  if (op === 'POST auth/logout') {
    await q('DELETE FROM sessions WHERE hash=$1', [sessionHash(req)])
    const res = response({ ok: true })
    setSession(res, '')
    return res
  }
  if (op === 'GET places') {
    const params = req.nextUrl.searchParams
    const [limit, offset] = paging(req.nextUrl)
    const filters = ['kind', 'building_id', 'floor', 'category']
    const values: unknown[] = ['%' + (params.get('q') || '').slice(0, 120) + '%']
    const clauses = ["concat_ws(' ',name,code,category,description) ILIKE $1"]
    for (const field of filters) {
      if (params.has(field)) clauses.push(field + '=$' + values.push(params.get(field)))
    }
    const list = await q(
      'SELECT * FROM places WHERE ' +
        clauses.join(' AND ') +
        ' ORDER BY name,id LIMIT $' +
        (values.length + 1) +
        ' OFFSET $' +
        (values.length + 2),
      [...values, limit, offset],
    )
    return response(list)
  }
  const user = await current(q, req)
  if (op === 'GET campus') {
    const [places, saved, timetable, announcements, admins] = await Promise.all([
      q('SELECT * FROM places ORDER BY artwork ASC NULLS LAST,name,code'),
      user ? q('SELECT place_id FROM saved WHERE user_id=$1', [user.id]) : [],
      user ? q(classes + ' WHERE user_id=$1 ORDER BY day,starts', [user.id]) : [],
      q(
        "SELECT * FROM announcements WHERE audience='all' OR audience=$1 OR $1='admin' ORDER BY updated_at DESC",
        [user?.role ?? 'visitor'],
      ),
      user && db.code ? q("SELECT id FROM users WHERE role='admin' LIMIT 1") : [],
    ])
    return response({
      user,
      places,
      saved: saved.map((p) => p.place_id),
      timetable,
      announcements,
      setup: !!user && !!db.code && admins.length === 0,
    })
  }
  ensure(user, 401, 'Sign in to continue.')
  if (op === 'GET profile') return response(user)
  if (op === 'PATCH profile') {
    const v = z
      .object({ name: clean(90), department: z.string().trim().max(100) })
      .strict()
      .parse(body)
    return response(
      (
        await q<User>(
          'UPDATE users SET name=$1,department=$2,updated_at=now() WHERE id=$3 RETURNING ' + userColumns,
          [v.name, v.department, user.id],
        )
      )[0],
    )
  }
  if (op === 'POST auth/setup') {
    await throttle(q, req, route, user.id)
    const { code } = z.object({ code: clean(200) }).parse(body)
    ensure(
      db.code &&
        db.code.length >= 20 &&
        timingSafeEqual(Buffer.from(digest(code)), Buffer.from(digest(db.code))),
      403,
      'Invalid setup code.',
    )
    await db.transaction(async (tx) => {
      await tx('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE')
      ensure(
        !(await tx("SELECT id FROM users WHERE role='admin'")).length,
        409,
        'Setup is already complete.',
      )
      await tx("UPDATE users SET role='admin',updated_at=now() WHERE id=$1", [user.id])
      await tx("INSERT INTO activity(actor_id,action) VALUES($1,'Activated first administrator')", [
        user.id,
      ])
    })
    return response({ ok: true })
  }
  if (path[0] === 'saved' && path.length === 2 && ['PUT', 'DELETE'].includes(method)) {
    await q(
      method === 'PUT'
        ? 'INSERT INTO saved(user_id,place_id) VALUES($1,$2) ON CONFLICT DO NOTHING'
        : 'DELETE FROM saved WHERE user_id=$1 AND place_id=$2',
      [user.id, path[1]],
    )
    return response({ ok: true })
  }
  if (path[0] === 'admin') {
    ensure(user.role === 'admin', 403, 'Administrator access required.')
    if (op === 'GET admin') return response(await adminRead(q, req.nextUrl))
    ensure(path.length === 2 || path.length === 3, 404, 'Unknown endpoint.')
    return response(
      await db.transaction(async (tx) => {
        if (path[1] === 'users') await tx('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE')
        const actor = await current(tx, req)
        ensure(actor?.role === 'admin', 403, 'Administrator access required.')
        return manage(tx, actor, path[1], path[2], method, body)
      }),
      method === 'POST' ? 201 : 200,
    )
  }
  throw new Problem(404, 'Unknown endpoint.')
}
async function handler(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params
  try {
    return await run(req, path)
  } catch (e) {
    if (e instanceof z.ZodError)
      return response(
        { error: [e.issues[0].path.join('.'), e.issues[0].message].filter(Boolean).join(' — ') },
        400,
      )
    if (e instanceof Problem) return response({ error: e.message }, e.status)
    const code = (e as { code?: string }).code
    if (code === '23505')
      return response(
        {
          error:
            path.join('/') === 'auth/register'
              ? 'This email is already in use.'
              : 'This code or time is already in use.',
        },
        409,
      )
    if (code === '23503' || code === '23001')
      return response({ error: 'Check linked records and remove dependencies before deleting.' }, 409)
    if (['23514', '22P02', '22003', '22007'].includes(code || ''))
      return response({ error: 'Check the values and try again.' }, 400)
    console.error('EduTrack API failure', req.method, path[0], code || 'server')
    return response({ error: 'Service unavailable. Try again shortly.' }, 503)
  }
}
export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE }
