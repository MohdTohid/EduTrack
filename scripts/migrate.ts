import { database } from '../server/database'
import { loadEnvConfig } from '@next/env'
loadEnvConfig(process.cwd())
async function migrate() {
  const db = await database()
  try {
    console.log(
      'Migrations applied.',
      await db.query('SELECT kind,count(*)::int AS count FROM places GROUP BY kind'),
    )
  } finally {
    await db.close()
  }
}
migrate().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
