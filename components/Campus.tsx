'use client'
import { useCallback, useState, useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { ArrowRight, Bell, Bookmark, Menu, UserRound, ShieldCheck, X, WifiOff, Info } from 'lucide-react'
import { Home } from './Home'
import { Timetable, Directory, Parking, Profile } from './Personal'
import { AccountForm } from './AccountForm'
import { Detail, Announcements, Empty, Modal } from './Common'
import { api, Actions, Mutate, readable } from '@/lib/client'
import { Snapshot, Place, planURL, labURL } from '@/lib/models'
const MapView = dynamic(() => import('./MapView').then((m) => m.MapView), {
  loading: () => <p>Opening campus map…</p>,
  ssr: false,
})
const Admin = dynamic(() => import('./Admin').then((m) => m.Admin), {
  loading: () => <p>Opening administration…</p>,
})
const nav = [
  ['home', 'Home'],
  ['map', 'Campus map'],
  ['rooms', 'Room finder'],
  ['parking', 'Parking'],
  ['timetable', 'Timetable'],
]
export default function Campus() {
  const [data, set] = useState<Snapshot>(),
    [issue, fail] = useState(''),
    [message, say] = useState(''),
    [offline, disconnected] = useState(false)
  const [route, select] = useState('home'),
    [menu, expand] = useState(false),
    [dialog, show] = useState(''),
    [place, view] = useState<Place>()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const version = useRef(0)
  const load = useCallback(async () => {
    const index = ++version.current
    try {
      const next = await api<Snapshot>('campus')
      if (index === version.current) {
        set(next)
        fail('')
      }
    } catch (e) {
      if (index === version.current) fail(readable(e))
    }
  }, [])
  function notify(s: string) {
    clearTimeout(timer.current)
    say(s)
    timer.current = setTimeout(() => say(''), 3000)
  }
  function close() {
    show('')
    view(undefined)
  }
  useEffect(() => {
    function update() {
      let hash = location.hash.slice(1) || 'home'
      select(hash)
      expand(false)
      close()
      window.scrollTo(0, 0)
    }
    function network() {
      disconnected(!navigator.onLine)
      if (navigator.onLine) load()
    }
    update()
    network()
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js').catch(() => notify('Offline page unavailable.'))
    window.addEventListener('hashchange', update)
    window.addEventListener('online', network)
    window.addEventListener('offline', network)
    const refresh = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) load()
    }
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('hashchange', update)
      window.removeEventListener('online', network)
      window.removeEventListener('offline', network)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load])
  const [page, raw = ''] = route.split('/')
  let param = ''
  try {
    param = decodeURIComponent(raw)
  } catch {}
  function go(s: string) {
    close()
    expand(false)
    if (s === 'login' || s === 'profile') {
      show(s)
      return
    }
    if (location.hash === '#' + s) window.scrollTo(0, 0)
    else location.hash = s
  }
  const mutate: Mutate = async (path, method, body, msg) => {
    await api(path, method, body)
    await load()
    notify(msg)
  }
  const user = data?.user
  const a: Actions = {
    go,
    open: (p) => {
      view(p)
      show('detail')
    },
    saved: data?.saved ?? [],
    save: async (p) => {
      if (!user) {
        go('login')
        return
      }
      const saved = data?.saved.includes(p.id)
      try {
        await mutate(
          'saved/' + p.id,
          saved ? 'DELETE' : 'PUT',
          {},
          saved ? 'Removed from saved places' : 'Place saved',
        )
      } catch (e) {
        notify(readable(e))
      }
    },
  }
  const shared = page === 'place' ? data?.places.find((p) => p.id === param) : undefined
  const selected = place ?? shared
  function done() {
    close()
    if (['admin', 'place'].includes(page)) go('home')
  }
  return (
    <>
      <header>
        <div className="containerWidth headerInside">
          <a href="#home" className="brand" onClick={() => go('home')}>
            <img src="/mark.svg" alt="" width={36} height={40} />
            EduTrack
          </a>
          <nav className={'mainNav ' + (menu ? 'open' : '')} aria-label="Main">
            {[...nav, ...(user?.role === 'admin' ? [['admin', 'Admin']] : [])].map(([id, label]) => (
              <a
                key={id}
                href={'#' + id}
                onClick={() => expand(false)}
                aria-current={id === page ? 'page' : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="tools">
            <button
              className={'icon ' + (page === 'saved' ? 'marked' : '')}
              title="Saved places"
              aria-label="Saved places"
              onClick={() => go('saved')}
            >
              <Bookmark />
            </button>
            <button
              className={'icon ' + (page === 'notices' ? 'marked' : '')}
              title="Announcements"
              aria-label="Announcements"
              onClick={() => go('notices')}
            >
              <Bell />
            </button>
            <span className="divider" />
            {user ? (
              <button className="profile" aria-label="My profile" onClick={() => go('profile')}>
                {user.role === 'admin' ? <ShieldCheck /> : user.name.slice(0, 1).toUpperCase()}
                <span>{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button className="primary sign" onClick={() => go('login')}>
                <UserRound />
                Sign in
              </button>
            )}
            <button
              className="icon burger"
              aria-expanded={menu}
              aria-label="Menu"
              onClick={() => expand(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {offline && (
        <div className="offline row">
          <WifiOff />
          Offline · Displayed information may be out of date. Reconnect to save changes.
        </div>
      )}
      <main
        className={'containerWidth ' + (page !== 'home' && page !== 'place' ? 'innerPage' : '')}
        key={route}
      >
        {issue ? (
          <Empty heading={issue}>
            <button className="primary" onClick={load}>
              Try again
            </button>
          </Empty>
        ) : !data ? (
          offline ? (
            <Empty heading="Reconnect to open EduTrack" icon={<WifiOff />} />
          ) : (
            <div role="status" className="loading">
              <div />
              Loading campus…
            </div>
          )
        ) : page === 'home' || page === 'place' ? (
          <Home data={data} a={a} />
        ) : ['explore', 'rooms', 'saved'].includes(page) ? (
          <Directory page={page} param={param} data={data} a={a} />
        ) : page === 'parking' ? (
          <Parking data={data} a={a} />
        ) : page === 'timetable' ? (
          <Timetable data={data} a={a} />
        ) : page === 'map' ? (
          <MapView data={data} param={param} a={a} />
        ) : page === 'notices' ? (
          <>
            <h1>Announcements</h1>
            <Announcements list={data.announcements} />
          </>
        ) : page === 'admin' && user?.role === 'admin' ? (
          <Admin data={data} mutate={mutate} param={param} />
        ) : (
          <Empty heading={page === 'admin' ? 'Administrator access required' : 'Page not found'}>
            <button className="primary" onClick={() => go('home')}>
              Home <ArrowRight />
            </button>
          </Empty>
        )}
      </main>
      <footer className="containerWidth between">
        <span>EduTrack · Bennett University</span>
        <button className="link" onClick={() => show('about')}>
          <Info />
          About & sources
        </button>
      </footer>
      {dialog === 'login' || dialog === 'register' ? (
        <Modal close={done} heading={dialog === 'login' ? 'Sign in' : 'Create account'}>
          {process.env.NEXT_PUBLIC_EDUTRACK_SITES === '1' ? (
            <div className="stack">
              <p>
                Use your ChatGPT account to save places and view your timetable. Your first sign-in
                creates a student profile.
              </p>
              <a
                className="primary"
                target="_top"
                href={'/signin-with-chatgpt?return_to=' + encodeURIComponent('/' + location.hash)}
              >
                Continue with ChatGPT
              </a>
            </div>
          ) : (
            <AccountForm
              key={dialog}
              signUp={dialog === 'register'}
              toggle={() => show(dialog === 'login' ? 'register' : 'login')}
              mutate={mutate}
              done={done}
            />
          )}
        </Modal>
      ) : dialog === 'profile' && data && user ? (
        <Modal close={close} heading="My profile">
          <Profile a={a} data={data} mutate={mutate} done={done} />
        </Modal>
      ) : dialog === 'about' ? (
        <Modal heading="About EduTrack" close={close}>
          <div className="stack">
            <p>
              EduTrack is an independent campus guide for Bennett University, Greater Noida. Created by
              Tohid Sayed.
            </p>
            <p>
              Building positions and routes are approximate. Always follow current campus signage.
              Illustrations are decorative.
            </p>
            <a href={planURL} target="_blank" rel="noreferrer">
              University campus plan
            </a>
            <a href={labURL} target="_blank" rel="noreferrer">
              March 2024 laboratory list
            </a>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              Map data © OpenStreetMap contributors
            </a>
          </div>
        </Modal>
      ) : (dialog === 'detail' || page === 'place') && data ? (
        <Modal heading="Place details" close={() => (page === 'place' ? go('home') : close())}>
          {selected ? (
            <Detail p={selected} list={data.places} a={a} />
          ) : (
            <p>This place is no longer listed.</p>
          )}
        </Modal>
      ) : null}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </>
  )
}
