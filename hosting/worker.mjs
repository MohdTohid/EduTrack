import { z } from 'zod'
import { emailAction, emailUser } from './email.mjs'
import { clean, models, paging } from '../server/validation'
const assets = EDU_ASSETS
const places = EDU_CAMPUS
const exposed = 'id,name,email,role,active,department'
const reply = (obj, status = 200) =>
  Response.json(obj, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
const fail = (status, error) => reply({ error }, status)
const now = () => new Date().toISOString()
const asUser = (row) => ({ ...row, active: !!row.active })
let initialized
async function seed(db) {
  if (await db.prepare('SELECT version FROM campus_versions WHERE version=1').first()) return
  const keys = Object.keys(places[0])
  const statement = db.prepare(
    `INSERT INTO places (${keys.join(',')}, updated_at) SELECT ${keys.map((k) => "json_extract(value,'$." + k + "')").join(',')},? FROM json_each(?) WHERE NOT EXISTS (SELECT 1 FROM campus_versions WHERE version=1)`,
  )
  const queries = []
  for (let i = 0; i < places.length; i += 25)
    queries.push(statement.bind(now(), JSON.stringify(places.slice(i, i + 25))))
  queries.push(db.prepare('INSERT OR IGNORE INTO campus_versions VALUES(1)'))
  await db.batch(queries)
}
async function identity(req, db) {
  // These are verified identity headers provided by Sites dispatch. Never expose this worker directly.
  const key = req.headers.get('oai-authenticated-user-id')
  const email = req.headers.get('oai-authenticated-user-email')
  if (!key || !email) return null
  const find = () =>
    db
      .prepare('SELECT ' + exposed + ' FROM users WHERE identity_key=?')
      .bind(key)
      .first()
  let user = await find()
  if (!user) {
    let name = email.split('@')[0]
    if (
      req.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf8' ||
      req.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8'
    ) {
      try {
        name =
          decodeURIComponent(req.headers.get('oai-authenticated-user-full-name') || '').trim() || name
      } catch {}
    }
    await db
      .prepare('INSERT OR IGNORE INTO users(id,identity_key,email,name) VALUES(?,?,?,?)')
      .bind(crypto.randomUUID(), key, email, name.slice(0, 90))
      .run()
    user = await find()
  }
  return user?.active ? asUser(user) : null
}
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}
async function admin(db, user, url) {
  const args = paging(url)
  const [users, classes, notices, activity, totals] = await db.batch([
    db.prepare('SELECT ' + exposed + ' FROM users ORDER BY name,id LIMIT ? OFFSET ?').bind(...args),
    db.prepare('SELECT * FROM timetable ORDER BY day,starts,id LIMIT ? OFFSET ?').bind(...args),
    db.prepare('SELECT * FROM announcements ORDER BY updated_at DESC,id LIMIT ? OFFSET ?').bind(...args),
    db.prepare(
      "SELECT a.id,coalesce(u.name,'Deleted account') AS actor,action,created_at FROM activity a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 50",
    ),
    db.prepare(
      'SELECT (SELECT count(*) FROM users) AS user_count,(SELECT count(*) FROM timetable) AS class_count',
    ),
  ])
  return reply({
    users: users.results.map(asUser),
    timetable: classes.results,
    announcements: notices.results,
    activity: activity.results,
    ...totals.results[0],
  })
}
async function manage(db, user, table, key, method, body) {
  if (!Object.hasOwn(models, table)) return fail(404, 'Unknown collection.')
  if (!(
    (method === 'POST' && !key && table !== 'users') ||
    (key && ['DELETE', 'PATCH'].includes(method))
  ))
    return fail(405, 'Unsupported method.')
  if (table === 'users' && key === user.id) return fail(400, 'Another admin must change your access.')
  const id = key || crypto.randomUUID()
  const date = now()
  const auth = "EXISTS (SELECT 1 FROM users WHERE id=? AND role='admin' AND active=1)"
  let mutation
  const extra = []
  if (method === 'DELETE') {
    mutation = db.prepare('DELETE FROM ' + table + ' WHERE id=? AND ' + auth).bind(id, user.id)
  } else {
    const v = models[table].parse(body)
    const conditions = [auth],
      args = [user.id]
    if (table === 'places') {
      if (key) {
        conditions.push('kind=?')
        args.push(v.kind)
      }
      if (v.building_id) {
        conditions.push("EXISTS (SELECT 1 FROM places WHERE id=? AND kind='building')")
        args.push(v.building_id)
      }
      v.source = ''
      if (v.kind === 'parking')
        extra.push(
          db
            .prepare(
              'INSERT INTO parking_records(place_id,total,occupied,actor_id,created_at) SELECT ?,?,?,?,? WHERE changes()>0',
            )
            .bind(id, v.total, v.occupied, user.id, date),
        )
    }
    if (table === 'timetable') {
      conditions.push(
        "EXISTS (SELECT 1 FROM places WHERE id=? AND kind='room')",
        'NOT EXISTS (SELECT 1 FROM timetable WHERE user_id=? AND day=? AND starts<? AND ends>? AND id!=?)',
      )
      args.push(v.room_id, v.user_id, v.day, v.ends, v.starts, id)
    }
    if (table === 'users') v.active = Number(v.active)
    if (table === 'places' || table === 'announcements') v.updated_at = date
    // Only keys from a strict schema enter a SQL identifier position.
    const fields = Object.keys(v),
      values = Object.values(v)
    const guard = conditions.join(' AND ')
    mutation = key
      ? db
          .prepare(
            'UPDATE ' +
              table +
              ' SET ' +
              fields.map((k) => k + '=?').join(',') +
              ' WHERE id=? AND ' +
              guard,
          )
          .bind(...values, id, ...args)
      : db
          .prepare(
            'INSERT INTO ' +
              table +
              ' (id,' +
              fields.join(',') +
              ') SELECT ?,' +
              fields.map(() => '?').join(',') +
              ' WHERE ' +
              guard,
          )
          .bind(id, ...values, ...args)
  }
  const log = db
    .prepare('INSERT INTO activity(actor_id,action,created_at) SELECT ?,?,? WHERE changes()>0')
    .bind(user.id, method + ' · ' + table + ' · ' + id, date)
  if (table === 'users' && method === 'PATCH') {
    extra.push(db.prepare('DELETE FROM email_sessions WHERE user_id=? AND changes()>0').bind(id))
  }
  const [result] = await db.batch([mutation, log, ...extra])
  if (!result.meta.changes)
    return fail(409, 'Check the record, permissions, linked places and schedule conflicts.')
  return reply({ id }, key ? 200 : 201)
}
async function storeRequest(req, env, url) {
  const key = req.headers.get('x-edutrack-token')
  if (
    req.method !== 'POST' ||
    !key ||
    !env.STORE_TOKEN_DIGEST ||
    (await digest(key)) !== env.STORE_TOKEN_DIGEST
  )
    return fail(403, 'Access denied.')
  const msg = await req.json()
  if (msg.action !== 'request') return emailAction(env.DB, msg, digest, reply, fail)
  const { method, path, query, body, previous } = msg
  const target = new URL('/api/' + path.map(encodeURIComponent).join('/'), url.origin)
  target.search = query
  const request = new Request(target, {
    method,
    headers: { origin: target.origin, 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })
  return handle(request, env, target, previous)
}
async function handle(req, env, url, emailSession) {
  const db = env.DB
  const method = req.method
  const path = url.pathname.slice(5).split('/').map(decodeURIComponent)
  const op = method + ' ' + path.join('/')
  let body = {}
  if (method !== 'GET') {
    if (req.headers.get('origin') !== url.origin) return fail(403, 'Request origin is not allowed.')
    if (!req.headers.get('content-type')?.startsWith('application/json')) return fail(415, 'Use JSON.')
    if (!req.body || Number(req.headers.get('content-length')) > 16384)
      return fail(413, 'Invalid request size.')
    const reader = req.body.getReader()
    const raw = new Uint8Array(16384)
    let length = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.length > raw.length) return fail(413, 'Request too large.')
      raw.set(value, length)
      length += value.length
    }
    try {
      body = JSON.parse(new TextDecoder().decode(raw.subarray(0, length)))
    } catch {
      return fail(400, 'Invalid JSON.')
    }
  }
  await (initialized ??= seed(db).catch((e) => {
    initialized = undefined
    throw e
  }))
  if (op === 'GET health') return reply({ ok: !!(await db.prepare('SELECT 1 AS live').first()) })
  if (op === 'GET places') {
    const filters = ["(name || ' ' || code || ' ' || category || ' ' || description) LIKE ?"]
    const values = ['%' + (url.searchParams.get('q') || '').slice(0, 120) + '%']
    for (const key of ['kind', 'category', 'floor', 'building_id'])
      if (url.searchParams.has(key)) {
        filters.push(key + '=?')
        values.push(url.searchParams.get(key))
      }
    const rows = await db
      .prepare(
        'SELECT * FROM places WHERE ' + filters.join(' AND ') + ' ORDER BY name,id LIMIT ? OFFSET ?',
      )
      .bind(...values, ...paging(url))
      .all()
    return reply(rows.results)
  }
  const user = emailSession ? await emailUser(db, emailSession, exposed) : await identity(req, db)
  if (op === 'GET campus') {
    const [directory, notices, saved, timetable, admins] = await db.batch([
      db.prepare('SELECT * FROM places ORDER BY artwork ASC NULLS LAST,name,code'),
      db
        .prepare(
          "SELECT * FROM announcements WHERE audience='all' OR audience=? OR ?='admin' ORDER BY updated_at DESC",
        )
        .bind(user?.role || 'visitor', user?.role || 'visitor'),
      db.prepare('SELECT place_id FROM saved WHERE user_id=?').bind(user?.id ?? null),
      db.prepare('SELECT * FROM timetable WHERE user_id=? ORDER BY day,starts').bind(user?.id ?? null),
      db.prepare("SELECT 1 FROM users WHERE role='admin' LIMIT 1"),
    ])
    return reply({
      user,
      places: directory.results,
      saved: saved.results.map((r) => r.place_id),
      timetable: timetable.results,
      announcements: notices.results,
      setup: !!(user && env.SETUP_DIGEST && !admins.results.length),
    })
  }
  if (!user) return fail(401, 'Sign in to continue with an active account.')
  if (op === 'GET profile') return reply(user)
  if (op === 'PATCH profile') {
    const v = z
      .object({ name: clean(90), department: z.string().trim().max(100) })
      .strict()
      .parse(body)
    await db
      .prepare('UPDATE users SET name=?,department=? WHERE id=?')
      .bind(v.name, v.department, user.id)
      .run()
    return reply({ ...user, ...v })
  }
  if (op === 'POST auth/setup') {
    const { code } = z
      .object({ code: clean(200) })
      .strict()
      .parse(body)
    const t = Date.now()
    const state = await db
      .prepare(
        'UPDATE users SET setup_attempts=CASE WHEN retry_at<? THEN 1 ELSE setup_attempts+1 END,retry_at=CASE WHEN retry_at<? THEN ? ELSE retry_at END WHERE id=? RETURNING setup_attempts',
      )
      .bind(t, t, t + 600000, user.id)
      .first()
    if (state.setup_attempts > 10) return fail(429, 'Too many attempts. Try again in 10 minutes.')
    if (!env.SETUP_DIGEST || (await digest(code)) !== env.SETUP_DIGEST)
      return fail(403, 'Invalid setup code.')
    const [result] = await db.batch([
      db
        .prepare(
          "UPDATE users SET role='admin' WHERE id=? AND active=1 AND NOT EXISTS (SELECT 1 FROM users WHERE role='admin')",
        )
        .bind(user.id),
      db
        .prepare(
          "INSERT INTO activity(actor_id,action,created_at) SELECT ?,'Activated first administrator',? WHERE changes()>0",
        )
        .bind(user.id, now()),
    ])
    return result.meta.changes ? reply({ ok: true }) : fail(409, 'Setup is already complete.')
  }
  if (path[0] === 'saved' && path.length === 2 && ['PUT', 'DELETE'].includes(method)) {
    await db
      .prepare(
        method === 'PUT'
          ? 'INSERT OR IGNORE INTO saved (user_id,place_id) VALUES(?,?)'
          : 'DELETE FROM saved WHERE user_id=? AND place_id=?',
      )
      .bind(user.id, path[1])
      .run()
    return reply({ ok: true })
  }
  if (path[0] === 'admin') {
    if (user.role !== 'admin') return fail(403, 'Administrator access required.')
    if (op === 'GET admin') return admin(db, user, url)
    if (path.length === 2 || path.length === 3) return manage(db, user, path[1], path[2], method, body)
  }
  return fail(404, 'Unknown endpoint.')
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    try {
      if (url.pathname === '/edutrack-store') return await storeRequest(req, env, url)
      if (url.pathname.startsWith('/api/')) return await handle(req, env, url)
      const path = url.pathname === '/' ? '/index.html' : url.pathname
      if (!Object.hasOwn(assets, path)) return fail(404, 'Not found.')
      const [type, data] = assets[path]
      return new Response(req.method === 'HEAD' ? null : decodeAsset(data), {
        headers: {
          'Content-Type':
            type +
            (type.startsWith('text/') || type === 'application/javascript' ? '; charset=utf-8' : ''),
          'Cache-Control':
            path === '/index.html' || path === '/sw.js' ? 'no-cache' : 'public,max-age=3600',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Content-Security-Policy':
            "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
          'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
        },
      })
    } catch (e) {
      if (e instanceof z.ZodError) return fail(400, e.issues[0].message)
      if (e instanceof URIError) return fail(400, 'Invalid URL.')
      if (/constraint|foreign key/i.test(e.message))
        return fail(409, 'Check linked records, codes and values.')
      console.error('EduTrack request failure', e.name)
      return fail(503, 'Service unavailable. Try again shortly.')
    }
  },
}

function decodeAsset(data) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data)
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}
