import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { tmpdir } from 'node:os'
export async function instance() {
  const dir = mkdtempSync(join(tmpdir(), 'edu-tests-'))
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  socket.close()
  const base = 'http://127.0.0.1:' + port
  let proc
  async function start() {
    proc = spawn(
      process.execPath,
      ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)],
      {
        windowsHide: true,
        stdio: 'inherit',
        env: {
          ...process.env,
          NODE_ENV: 'production',
          DATABASE_URL: '',
          CAMPUS_STORE_ORIGIN: '',
          CAMPUS_STORE_TOKEN: '',
          APP_ORIGIN: '',
          DATA_DIR: dir,
          SEED_CAMPUS: 'true',
          TRUST_PROXY: 'false',
        },
      },
    )
    for (let i = 0; i < 60; i++) {
      if (proc.exitCode !== null) throw Error('Test server exited')
      try {
        const r = await fetch(base + '/api/health')
        if (r.ok) return
        throw Error('Health check failed ' + r.status)
      } catch (e) {
        if (e.message !== 'fetch failed') throw e
      }
      await wait(300)
    }
    throw Error('Test server timeout')
  }
  async function stop() {
    if (proc?.exitCode === null) {
      const exited = once(proc, 'exit')
      proc.kill()
      await exited
    }
  }
  async function close() {
    await stop()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  try {
    await start()
  } catch (e) {
    await close()
    throw e
  }
  return {
    base,
    code: () => readFileSync(join(dir, 'setup-code.txt'), 'utf8'),
    close,
    restart: async () => {
      await stop()
      await start()
    },
  }
}
