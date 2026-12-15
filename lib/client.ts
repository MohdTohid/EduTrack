import type { Place } from './models'
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch('/api/' + path, {
      method,
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
  } catch {
    throw Error('Connection lost. Check your network and retry.')
  }
  const data = await res.json().catch(() => ({ error: 'The server did not respond. Try again.' }))
  if (!res.ok || data.error) throw new Error(data.error || 'Unable to complete this request.')
  return data
}
export type Mutate = (path: string, method: string, body: unknown, message: string) => Promise<void>
export type Actions = {
  open: (p: Place) => void
  save: (p: Place) => void
  saved: string[]
  go: (page: string) => void
}
export const dateTime = (v: string) =>
  new Date(v).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' IST'
export function fields(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>
}
export function readable(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong. Try again.'
}
