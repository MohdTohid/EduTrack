import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'

// SQLite test adapter for the D1 methods used by the Worker. No remote services.
function localDatabase() {
  const sql = new DatabaseSync(':memory:')
  sql.exec('PRAGMA foreign_keys=ON;')
  sql.exec(readFileSync('drizzle/0000_edutrack.sql', 'utf8'))
  return {
    prepare(query) {
      const stmt = sql.prepare(query)
      const bound = (values) => ({
        bind(...args) {
          return bound(args)
        },
        first() {
          return stmt.get(...values) ?? null
        },
        all() {
          return { results: stmt.all(...values) }
        },
        run() {
          return { meta: stmt.run(...values) }
        },
        execute() {
          return stmt.columns().length ? this.all() : this.run()
        },
      })
      return bound([])
    },
    batch(list) {
      sql.exec('BEGIN')
      try {
        const results = list.map((s) => s.execute())
        sql.exec('COMMIT')
        return results
      } catch (e) {
        sql.exec('ROLLBACK')
        throw e
      }
    },
    close() {
      sql.close()
    },
  }
}
test('Sites build, migrations and role-scoped campus operations', async (t) => {
  const code = randomUUID(),
    origin = 'https://test.example'
  const env = { DB: localDatabase(), SETUP_DIGEST: createHash('sha256').update(code).digest('hex') }
  t.after(() => env.DB.close())
  function client(identity) {
    return async (path, status = 200, method = 'GET', data = {}, source = origin) => {
      const headers = { origin: source, 'content-type': 'application/json' }
      if (identity) {
        headers['oai-authenticated-user-id'] = identity
        headers['oai-authenticated-user-email'] = identity + '@example.test'
      }
      const res = await worker.fetch(
        new Request(origin + '/api/' + path, {
          method,
          headers,
          body: method === 'GET' ? undefined : JSON.stringify(data),
        }),
        env,
      )
      const body = await res.json()
      assert.equal(res.status, status, path + ' ' + JSON.stringify(body).slice(0, 160))
      assert.match(res.headers.get('cache-control'), /no-store/)
      return body
    }
  }
  const anon = client(),
    owner = client('admin'),
    member = client('student')
  await t.test('public files and directory', async () => {
    for (const path of [
      '/',
      '/campus.webp',
      '/mark.svg',
      '/client.css',
      '/client.js',
      '/manifest.webmanifest',
    ]) {
      const res = await worker.fetch(new Request(origin + path), env)
      assert.equal(res.status, 200)
      assert.ok((await res.arrayBuffer()).byteLength > 100)
    }
    const campus = await anon('campus')
    assert.equal(campus.user, null)
    assert.equal(campus.places.length, 167)
    assert.equal((await anon('places?q=B-LA-104'))[0].building_id, 'b')
    await anon('admin', 401)
  })
  const uid = (await member('profile')).id
  await t.test('admin activation and access control', async () => {
    await member('admin', 403)
    await member('auth/setup', 403, 'POST', { code: 'wrong' })
    await owner('auth/setup', 403, 'POST', { code }, 'https://other.example')
    await owner('auth/setup', 200, 'POST', { code })
    await member('auth/setup', 409, 'POST', { code })
    assert.equal((await owner('admin')).user_count, 2)
  })
  await t.test('saved places, profile, campus edits and private classes', async () => {
    await member('profile', 200, 'PATCH', { name: 'Student', department: 'Tests' })
    await member('saved/a', 200, 'PUT')
    const building = { name: 'Test', kind: 'building', category: 'Academic', code: 'TST' }
    await member('admin/places', 403, 'POST', building)
    const parent = (await owner('admin/places', 201, 'POST', building)).id
    const room = (
      await owner('admin/places', 201, 'POST', {
        ...building,
        kind: 'room',
        building_id: parent,
        floor: 2,
      })
    ).id
    await owner('admin/places/' + parent, 409, 'DELETE')
    const cls = {
      user_id: uid,
      subject: 'Test',
      faculty: '',
      room_id: room,
      day: 1,
      starts: '10:00',
      ends: '11:00',
    }
    const entry = (await owner('admin/timetable', 201, 'POST', cls)).id
    await owner('admin/timetable', 409, 'POST', { ...cls, starts: '10:15' })
    const campus = await member('campus')
    assert.deepEqual(campus.saved, ['a'])
    assert.equal(campus.timetable[0].id, entry)
    assert.equal((await owner('campus')).timetable.length, 0)
    await owner('admin/timetable/' + entry, 200, 'DELETE')
    await owner('admin/places/' + room, 200, 'DELETE')
    await owner('admin/places/' + parent, 200, 'DELETE')
  })
  await t.test('parking, notices, role edits and suspension', async () => {
    const area = {
      name: 'Test',
      code: 'TEST',
      category: 'Faculty',
      kind: 'parking',
      total: 24,
      occupied: 5,
    }
    await owner('admin/places/parking', 400, 'PATCH', { ...area, occupied: 25 })
    await owner('admin/places/parking', 200, 'PATCH', area)
    assert.equal((await anon('places?kind=parking'))[0].occupied, 5)
    await owner('admin/announcements', 201, 'POST', { title: 'Test', body: 'Test', audience: 'faculty' })
    assert.equal((await member('campus')).announcements.length, 0)
    await owner('admin/users/' + uid, 200, 'PATCH', { role: 'faculty', active: true })
    assert.equal((await member('campus')).announcements.length, 1)
    await owner('admin/users/' + uid, 200, 'PATCH', { role: 'faculty', active: false })
    await member('profile', 401)
    assert.ok((await owner('admin')).activity.length >= 8)
  })
})
