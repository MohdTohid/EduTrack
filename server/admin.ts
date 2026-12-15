import { models, paging } from './validation'
export { clean, paging } from './validation'
import type { User } from '../lib/models'
import type { Query } from './database'
import { ensure, Problem, userColumns } from './security'
export const classes =
  "SELECT id,user_id,subject,faculty,room_id,day,to_char(starts,'HH24:MI') AS starts,to_char(ends,'HH24:MI') AS ends FROM timetable"
export async function adminRead(q: Query, url: URL) {
  const page = paging(url)
  const [users, timetable, announcements, activity, [counts]] = await Promise.all([
    q('SELECT ' + userColumns + ' FROM users ORDER BY name,id LIMIT $1 OFFSET $2', page),
    q(classes + ' ORDER BY day,starts,id LIMIT $1 OFFSET $2', page),
    q('SELECT * FROM announcements ORDER BY updated_at DESC,id LIMIT $1 OFFSET $2', page),
    q(
      "SELECT a.id,coalesce(u.name,'Deleted account') AS actor,action,a.created_at FROM activity a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 50",
    ),
    q(
      'SELECT (SELECT count(*)::int FROM users) AS user_count,(SELECT count(*)::int FROM timetable) AS class_count',
    ),
  ])
  return { users, timetable, announcements, activity, ...counts }
}
export async function manage(
  q: Query,
  user: User,
  table: string,
  id: string | undefined,
  method: string,
  body: unknown,
) {
  ensure(Object.hasOwn(models, table), 404, 'Unknown collection.')
  ensure(
    (!id && method === 'POST' && table !== 'users') || (id && ['PATCH', 'DELETE'].includes(method)),
    405,
    'Invalid operation.',
  )
  if (table === 'users') ensure(id !== user.id, 400, 'Another administrator must change your access.')
  let result: { id: string }[]
  if (method === 'DELETE') {
    result = await q('DELETE FROM ' + table + ' WHERE id=$1 RETURNING id', [id])
  } else {
    // Every interpolated table and field name is drawn from the strict schemas above.
    const data = models[table as keyof typeof models].parse(body)
    const keys = Object.keys(data),
      values = Object.values(data)
    if ('starts' in data) {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE', [data.user_id])
      const conflicts = await q(
        'SELECT id FROM timetable WHERE user_id=$1 AND day=$2 AND starts<$3 AND ends>$4 AND id IS DISTINCT FROM $5::uuid',
        [data.user_id, data.day, data.ends, data.starts, id ?? null],
      )
      ensure(!conflicts.length, 409, 'This user already has a class at that time.')
    }
    if (id && 'kind' in data)
      ensure(
        (await q('SELECT kind FROM places WHERE id=$1 FOR UPDATE', [id]))[0]?.kind === data.kind,
        400,
        'Place type cannot be changed.',
      )
    const update = keys.map((k, i) => k + '=$' + (i + 1))
    if (table !== 'timetable') update.push('updated_at=now()')
    if (table === 'places') update.push("source=''")
    result = id
      ? await q(
          'UPDATE ' +
            table +
            ' SET ' +
            update.join(',') +
            ' WHERE id=$' +
            (keys.length + 1) +
            ' RETURNING id',
          [...values, id],
        )
      : await q(
          'INSERT INTO ' +
            table +
            '(' +
            keys.join(',') +
            ') VALUES(' +
            keys.map((_, i) => '$' + (i + 1)).join(',') +
            ') RETURNING id',
          values,
        )
    if ('kind' in data && data.kind === 'parking' && result.length)
      await q('INSERT INTO parking_records(place_id,total,occupied,actor_id) VALUES($1,$2,$3,$4)', [
        result[0].id,
        data.total,
        data.occupied,
        user.id,
      ])
    if (table === 'users') await q('DELETE FROM sessions WHERE user_id=$1', [id])
  }
  if (!result.length) throw new Problem(404, 'Record not found.')
  await q('INSERT INTO activity(actor_id,action) VALUES($1,$2)', [
    user.id,
    ({ POST: 'Created', DELETE: 'Removed', PATCH: 'Updated' } as Record<string, string>)[method] +
      ' · ' +
      table +
      ' · ' +
      result[0].id,
  ])
  return result[0]
}
