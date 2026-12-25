import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { instance } from './instance.mjs'
test('EduTrack production REST API', async (t) => {
  const site = await instance()
  t.after(site.close)
  const password = randomUUID()
  function client() {
    let cookie = ''
    return async (path, status = 200, method = 'GET', body = {}, origin = site.base) => {
      const res = await fetch(site.base + '/api/' + path, {
        method,
        headers: { origin, 'content-type': 'application/json', cookie },
        body: method === 'GET' ? undefined : JSON.stringify(body),
      })
      const value = await res.json()
      assert.equal(res.status, status, method + ' ' + path + ': ' + JSON.stringify(value).slice(0, 170))
      assert.match(res.headers.get('cache-control'), /no-store/)
      assert.ok(!JSON.stringify(value).includes('password_hash'))
      const set = res.headers.get('set-cookie')
      if (set) {
        assert.match(set, /HttpOnly/)
        assert.match(set, /SameSite=lax/i)
        cookie = set.split(';')[0]
      }
      return value
    }
  }
  const owner = client(),
    member = client(),
    anon = client()
  const creds = { email: 'student+lab@bennett.edu.in', password }
  let uid, room, bld, area, entry, notice
  await t.test('public directory, filters and private endpoint protection', async () => {
    const v = await anon('campus')
    assert.equal(v.user, null)
    assert.equal(v.places.filter((p) => p.kind === 'room').length, 146)
    assert.equal(v.places.filter((p) => p.category === 'Laboratory').length, 121)
    assert.equal((await anon('places?q=219-B-CA'))[0].floor, 2)
    assert.equal(
      (await anon('places?kind=room&floor=1&building_id=b&q=Drone&limit=2'))[0].code,
      'B-LA-104',
    )
    await anon('admin', 401)
    await anon('profile', 401)
    await anon('admin/places', 401, 'POST', {})
    await anon('auth/register', 403, 'POST', {}, 'https://example.invalid')
    await anon('auth/register', 400, 'POST', { name: 'Test', ...creds, role: 'admin' })
  })
  await t.test('both account endpoints reject malformed addresses and invalid passwords', async () => {
    for (const endpoint of ['auth/register', 'auth/login']) {
      const data = endpoint === 'auth/register' ? { name: 'Student', ...creds } : creds
      for (const email of [
        '',
        '   ',
        null,
        55,
        'user',
        '@gmail.com',
        'sam@gmail',
        'sam@@gmail.com',
        'user@.com',
        'sam..lee@gmail.com',
        'u ser@bennett.edu.in',
        'sam@gmail.c',
        'sam@bennett..edu.in',
        'sam@-gmail.com',
        'sam@gmail-.com',
        'sam@bennett.edu.in.',
        'user@gmail.123',
        's'.repeat(65) + '@gmail.com',
        'sam@' + 'b'.repeat(64) + '.edu.in',
      ]) {
        const result = await anon(endpoint, 400, 'POST', { ...data, email })
        assert.match(result.error, /email/i)
      }
      for (const invalid of ['', null, 1234567890, ' '.repeat(12), 'a'.repeat(9), 'a'.repeat(129)]) {
        const result = await anon(endpoint, 400, 'POST', { ...data, password: invalid })
        assert.match(result.error, /password/i)
      }
    }
    for (const name of ['', '   ', '123!!', 'a'.repeat(91)]) {
      const result = await anon('auth/register', 400, 'POST', { ...creds, name })
      assert.match(result.error, /name/i)
    }
    await anon('profile', 401)
  })
  await t.test('student registration, sessions, profile and privilege boundaries', async () => {
    await member('auth/register', 201, 'POST', {
      name: '  Student test  ',
      email: '  Student+Lab@BENNETT.EDU.IN ',
      password,
    })
    await anon('auth/register', 409, 'POST', { name: 'Student test', ...creds })
    const user = await member('profile')
    assert.equal(user.email, creds.email)
    assert.equal(user.name, 'Student test')
    uid = user.id
    assert.equal(user.role, 'student')
    await member('profile', 400, 'PATCH', { name: 'New', department: 'Test', role: 'admin' })
    assert.equal(
      (await member('profile', 200, 'PATCH', { name: 'Student test', department: 'QA' })).department,
      'QA',
    )
    await member('admin', 403)
    await member('admin/users/' + uid, 403, 'PATCH', { role: 'admin', active: true })
    await member('auth/setup', 403, 'POST', { code: 'wrong' })
    await member('saved/a', 200, 'PUT')
    assert.deepEqual((await member('campus')).saved, ['a'])
  })
  await t.test('one-time admin setup and self-lockout prevention', async () => {
    await owner('auth/register', 201, 'POST', {
      name: 'Admin test',
      email: 'admin@example.test',
      password,
    })
    await owner('auth/setup', 200, 'POST', { code: site.code() })
    await member('auth/setup', 409, 'POST', { code: site.code() })
    const own = await owner('profile')
    await owner('admin/users/' + own.id, 400, 'DELETE')
    assert.equal((await owner('admin')).user_count, 2)
  })
  const place = { name: 'QA record', category: 'Test', code: 'TEST', kind: 'building' }
  await t.test('create, filter, edit and validate linked places', async () => {
    await owner('admin/places', 400, 'POST', { ...place, lat: 100 })
    bld = (await owner('admin/places', 201, 'POST', place)).id
    room = (
      await owner('admin/places', 201, 'POST', {
        ...place,
        building_id: bld,
        floor: 0,
        kind: 'room',
        code: 'TEST-R',
        category: 'Classroom',
      })
    ).id
    await owner('admin/places/' + bld, 409, 'DELETE')
    const row = (await anon('places?kind=room&building_id=' + bld))[0]
    assert.equal(row.id, room)
    await owner('admin/places/' + bld, 200, 'PATCH', { ...place, name: 'QA edit' })
    assert.ok((await anon('campus')).places.some((p) => p.name === 'QA edit'))
  })
  await t.test('parking bounds and persisted admin updates', async () => {
    area = (await anon('campus')).places.find((p) => p.kind === 'parking')
    const v = {
      kind: area.kind,
      code: area.code,
      name: area.name,
      category: area.category,
      total: 20,
      occupied: 8,
    }
    await member('admin/places/' + area.id, 403, 'PATCH', v)
    for (const occupied of [-1, 21])
      await owner('admin/places/' + area.id, 400, 'PATCH', { ...v, occupied })
    await owner('admin/places/' + area.id, 200, 'PATCH', v)
    assert.equal((await anon('places?kind=parking'))[0].occupied, 8)
  })
  await t.test('private classes, overlap prevention, audience targeting', async () => {
    const row = {
      subject: 'QA',
      faculty: '',
      user_id: uid,
      room_id: room,
      day: 1,
      starts: '08:00',
      ends: '09:00',
    }
    entry = (await owner('admin/timetable', 201, 'POST', row)).id
    await owner('admin/timetable', 409, 'POST', { ...row, starts: '08:30' })
    await owner('admin/timetable', 400, 'POST', { ...row, ends: '07:00' })
    notice = (
      await owner('admin/announcements', 201, 'POST', {
        title: 'Test',
        body: 'Test',
        audience: 'student',
      })
    ).id
    assert.equal((await member('campus')).timetable[0].id, entry)
    assert.equal((await member('campus')).announcements[0].id, notice)
    assert.equal((await anon('campus')).announcements.length, 0)
    assert.equal((await owner('campus')).timetable.length, 0)
    await owner('admin/places/' + room, 409, 'DELETE')
  })
  await t.test('data and authentication survive server restart', async () => {
    await site.restart()
    assert.deepEqual((await member('campus')).saved, ['a'])
    assert.equal((await member('campus')).timetable[0].id, entry)
    assert.equal((await anon('places?kind=parking'))[0].occupied, 8)
  })
  await t.test('role change revokes sessions, faculty restrictions, suspension and logout', async () => {
    await owner('admin/users/' + uid, 200, 'PATCH', { role: 'faculty', active: true })
    await member('profile', 401)
    await member('auth/login', 401, 'POST', { ...creds, password: 'wrong-password' })
    await member('auth/login', 200, 'POST', creds)
    assert.equal((await member('campus')).announcements.length, 0)
    await member('admin', 403)
    await member('auth/logout', 200, 'POST')
    await member('profile', 401)
    await owner('admin/users/' + uid, 200, 'PATCH', { role: 'faculty', active: false })
    await member('auth/login', 401, 'POST', creds)
  })
  await t.test('activity and linked deletions', async () => {
    assert.ok((await owner('admin')).activity.length > 0)
    for (const [table, id] of [
      ['timetable', entry],
      ['places', room],
      ['places', bld],
      ['announcements', notice],
      ['users', uid],
    ])
      await owner('admin/' + table + '/' + id, 200, 'DELETE')
  })
  await t.test('Gmail and other domains, password bounds and exact whitespace', async () => {
    const fresh = client()
    for (const [email, length] of [
      ['student.test@gmail.com', 10],
      ['sam@example.test', 128],
    ]) {
      const pass = ' ' + 'a'.repeat(length - 2) + ' '
      const data = { email, password: pass }
      await fresh('auth/register', 201, 'POST', { ...data, name: 'विद्यार्थी' })
      assert.equal((await fresh('profile')).role, 'student')
      await fresh('auth/logout', 200, 'POST')
      const wrong = await fresh('auth/login', 401, 'POST', { email, password: randomUUID() })
      const unknown = await fresh('auth/login', 401, 'POST', { email: 'missing@example.test', password })
      assert.equal(wrong.error, unknown.error)
      await fresh('profile', 401)
      await fresh('auth/login', 200, 'POST', { ...data, email: email.toUpperCase() })
      await fresh('admin', 403)
      await fresh('auth/logout', 200, 'POST')
    }
  })
  await t.test('rate limiting', async () => {
    const fresh = client()
    await fresh('auth/register', 201, 'POST', {
      name: 'Throttle test',
      email: 'rate@example.test',
      password,
    })
    for (let i = 0; i < 11; i++)
      await fresh('auth/setup', i === 10 ? 429 : 403, 'POST', { code: 'invalid' })
  })
})
