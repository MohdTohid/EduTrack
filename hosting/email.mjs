// Access to this handler is restricted to the server running the Next.js app.
// Password hashing, verification and cookie issuance happen on that server.
export async function emailAction(db, msg, digest, reply, fail) {
  const { action, email, previous, hash } = msg
  const now = Date.now()
  const revoke = db.prepare('DELETE FROM email_sessions WHERE hash=?').bind(previous)
  if (action === 'logout') {
    await revoke.run()
    return reply({ ok: true })
  }
  if (action === 'check') {
    const operation = msg.registering ? 'register' : 'login'
    const expires = now + 600000
    const counter = db.prepare(
      'INSERT INTO email_attempts(scope,hits,expires) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET hits=email_attempts.hits+1 RETURNING hits',
    )
    const [, all, local] = await db.batch([
      db.prepare('DELETE FROM email_attempts WHERE expires<=?').bind(now),
      counter.bind(operation, expires),
      counter.bind(await digest(operation + ':' + email), expires),
    ])
    if (all.results[0].hits > 200 || local.results[0].hits > 10)
      return fail(429, 'Too many attempts. Try again in 10 minutes.')
    const row = await db
      .prepare(
        'SELECT u.id,u.active,c.password_hash FROM email_credentials c JOIN users u ON u.id=c.user_id WHERE c.email=?',
      )
      .bind(email)
      .first()
    if (msg.registering) return row ? fail(409, 'This email is already in use.') : reply({})
    return reply(row?.active ? { id: row.id, password_hash: row.password_hash } : {})
  }
  if (!['register', 'login'].includes(action)) return fail(404, 'Unknown operation.')
  const id = action === 'register' ? crypto.randomUUID() : msg.id
  const updates = [revoke, db.prepare('DELETE FROM email_sessions WHERE expires<=?').bind(now)]
  if (action === 'register') {
    updates.push(
      db
        .prepare('INSERT INTO users(id,identity_key,email,name) VALUES(?,?,?,?)')
        .bind(id, 'email:' + id, email, msg.name),
    )
    updates.push(
      db
        .prepare('INSERT INTO email_credentials(user_id,email,password_hash) VALUES(?,?,?)')
        .bind(id, email, msg.password_hash),
    )
  }
  updates.push(
    db
      .prepare(
        'INSERT INTO email_sessions(hash,user_id,expires) SELECT ?,id,? FROM users WHERE id=? AND active=1',
      )
      .bind(hash, now + 604800000, id),
  )
  const result = await db.batch(updates)
  return result.at(-1).meta.changes ? reply({ ok: true }) : fail(401, 'Inactive account.')
}

export async function emailUser(db, hash, columns) {
  const user = await db
    .prepare(
      'SELECT ' +
        columns +
        ' FROM users WHERE active=1 AND id=(SELECT user_id FROM email_sessions WHERE hash=? AND expires>?)',
    )
    .bind(hash, Date.now())
    .first()
  return user ? { ...user, active: true } : null
}
