import { build } from 'esbuild'
import { readFileSync, mkdirSync, writeFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import postcss from 'postcss'
import tailwind from 'tailwindcss'
import { createHash } from 'node:crypto'

// Seed only from migrations applied to a fresh empty database, never from a developer database.
async function campus() {
  const dir = mkdtempSync(join(tmpdir(), 'edutrack-seed-'))
  process.env.DATA_DIR = dir
  process.env.DATABASE_URL = ''
  process.env.APP_ORIGIN = ''
  process.env.SEED_CAMPUS = 'true'
  try {
    const { database } = await import('../server/database.ts')
    const db = await database()
    try {
      const rows = await db.query('SELECT * FROM places ORDER BY building_id NULLS FIRST,id')
      return rows.map(({ building_kind, updated_at, ...row }) => row)
    } finally {
      await db.close()
    }
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  }
}
const places = await campus()
const bundle = await build({
  entryPoints: ['hosting/client.jsx'],
  bundle: true,
  jsx: 'automatic',
  minify: true,
  format: 'esm',
  target: 'es2022',
  write: false,
  outdir: 'dist/client',
  external: ['/campus.webp', '/places.webp'],
  loader: { '.woff2': 'dataurl', '.png': 'dataurl' },
  alias: { 'next/dynamic': resolve('hosting/lazy.jsx') },
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_EDUTRACK_SITES': '"1"' },
  plugins: [
    {
      name: 'campus-css',
      setup(builder) {
        builder.onLoad({ filter: /globals\.css$/ }, async ({ path }) => ({
          contents: (
            await postcss([tailwind('./tailwind.config.ts')]).process(readFileSync(path, 'utf8'), {
              from: path,
            })
          ).css,
          loader: 'css',
        }))
      },
    },
  ],
})
const files = {}
const types = {
  js: 'application/javascript',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  svg: 'image/svg+xml',
  webmanifest: 'application/manifest+json',
  html: 'text/html',
}
function asset(path, data) {
  files[path] = [types[path.split('.').pop()], Buffer.from(data).toString('base64')]
}
for (const name of readdirSync('public'))
  if (types[name.split('.').pop()]) asset('/' + name, readFileSync('public/' + name))
for (const result of bundle.outputFiles)
  asset('/client.' + result.path.split('.').pop(), result.contents)
const tag = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12)
asset(
  '/index.html',
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EduTrack · Bennett University</title><meta name="theme-color" content="#235df5"><link rel="icon" href="/mark.svg"><link rel="apple-touch-icon" href="/apple.png"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/client.css?v=${tag}"></head><body><div id="app"></div><script type="module" src="/client.js?v=${tag}"></script></body></html>`,
)
mkdirSync('dist/server', { recursive: true })
writeFileSync('dist/server/package.json', '{"type":"module"}')
await build({
  entryPoints: ['hosting/worker.mjs'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  outfile: 'dist/server/index.js',
  define: { EDU_ASSETS: JSON.stringify(files), EDU_CAMPUS: JSON.stringify(places) },
})
console.log('Built EduTrack Worker', tag, places.length, 'places', Object.keys(files).length, 'assets')
