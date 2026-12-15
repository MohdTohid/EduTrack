import { PGlite } from '@electric-sql/pglite'
import { Pool } from 'pg'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import { seed } from '../db/seed'
import { venues } from '../db/venues'

export type Query = <T = Record<string, unknown>>(sql: string, values?: unknown[]) => Promise<T[]>
type DB = {
  query: Query
  transaction: <T>(fn: (q: Query) => Promise<T>) => Promise<T>
  close: () => Promise<void>
  code?: string
}
const state = globalThis as typeof globalThis & { edu?: Promise<DB> }

async function connect(): Promise<DB> {
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 8,
      connectionTimeoutMillis: 10000,
    })
    pool.on('error', () => console.error('PostgreSQL connection dropped'))
    return {
      query: async (sql, values) => (await pool.query(sql, values)).rows,
      async transaction(fn) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const result = await fn(async (sql, v) => (await client.query(sql, v)).rows)
          await client.query('COMMIT')
          return result
        } catch (e) {
          await client.query('ROLLBACK')
          throw e
        } finally {
          client.release()
        }
      },
      close: () => pool.end(),
      code: process.env.ADMIN_SETUP_CODE,
    }
  }
  if (process.env.APP_ORIGIN?.startsWith('https:'))
    throw Error('DATABASE_URL is required for hosted mode')
  const dir = resolve(process.env.DATA_DIR || 'data')
  mkdirSync(dir, { recursive: true })
  const file = resolve(dir, 'setup-code.txt')
  if (!existsSync(file))
    writeFileSync(file, randomBytes(20).toString('hex'), { flag: 'wx', mode: 0o600 })
  const pg = new PGlite(resolve(dir, 'postgres'))
  await pg.waitReady
  return {
    query: async (sql, v) => (await pg.query(sql, v)).rows as never[],
    transaction: (fn) =>
      pg.transaction((tx) => fn(async (sql, v) => (await tx.query(sql, v)).rows as never[])),
    close: () => pg.close(),
    code: readFileSync(file, 'utf8').trim(),
  }
}
async function init() {
  const db = await connect()
  try {
    await db.transaction(async (q) => {
      if (process.env.DATABASE_URL) await q('SELECT pg_advisory_xact_lock(903617)')
      await q(
        'CREATE TABLE IF NOT EXISTS migrations(version text PRIMARY KEY, applied timestamptz DEFAULT now())',
      )
      if (!(await q("SELECT version FROM migrations WHERE version='001'")).length) {
        const sql = readFileSync(resolve(process.cwd(), 'db', '001.sql'), 'utf8')
        for (const s of sql.split(';').filter((v) => v.trim())) await q(s)
        if (process.env.SEED_CAMPUS !== 'false') await seed(q)
        await q("INSERT INTO migrations(version) VALUES('001')")
      }
      if (!(await q("SELECT version FROM migrations WHERE version='002'")).length) {
        const source = 'https://www.bennett.edu.in/wp-content/uploads/2024/03/4_21A.pdf#page=3'
        const changed = await q(
          "UPDATE places SET building_id='a',source=$1,description='Ground floor, A Block. Check library hours on site.' WHERE id='library' AND source LIKE '%4.3.1-A.pdf%' RETURNING id",
          [source],
        )
        if (changed.length)
          await q(
            `INSERT INTO places(id,kind,name,code,category,building_id,floor,source) VALUES
 ('new-library','location','New Central Library','M-LIB','Library','m',0,$1),
 ('law-library','location','Law Library','LAW-LIB','Library','a',3,$1) ON CONFLICT DO NOTHING`,
            [source],
          )
        await q("INSERT INTO migrations(version) VALUES('002')")
      }
      if (!(await q("SELECT version FROM migrations WHERE version='003'")).length) {
        if (process.env.SEED_CAMPUS !== 'false') await venues(q)
        await q("INSERT INTO migrations(version) VALUES('003')")
      }
    })
    return db
  } catch (e) {
    await db.close()
    throw e
  }
}
export function database() {
  return (state.edu ??= init().catch((e) => {
    delete state.edu
    throw e
  }))
}
