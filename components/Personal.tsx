import { useEffect, useState } from 'react'
import {
  CalendarDays,
  ArrowRight,
  Navigation,
  MapPin,
  CarFront,
  LogOut,
  ShieldCheck,
  Check,
} from 'lucide-react'
import { Snapshot, Entry, days, title, subtitle, Place, matches, floorLabel } from '@/lib/models'
import { Actions, fields, readable, Mutate, dateTime } from '@/lib/client'
import { Locked, Empty, PlaceRow, SearchBox } from './Common'
type Props = { data: Snapshot; a: Actions }
function now() {
  const t = new Date(Date.now() + 330 * 60000)
  return { day: t.getUTCDay(), time: t.toISOString().slice(11, 16) }
}
function useClock() {
  const [v, set] = useState(now)
  useEffect(() => {
    const id = setInterval(() => set(now()), 30000)
    return () => clearInterval(id)
  }, [])
  return v
}
function ClassCard({ e, data, a }: { e: Entry } & Props) {
  const room = data.places.find((p) => p.id === e.room_id)!
  return (
    <article className="panel classCard">
      <div>
        <strong>{days[e.day]}</strong>
        <small>
          {e.starts} – {e.ends} IST
        </small>
      </div>
      <div className="grow">
        <h3>{e.subject}</h3>
        {e.faculty && <p>{e.faculty}</p>}
        <button className="link" onClick={() => a.open(room)}>
          {title(room)}
        </button>
        <small>{subtitle(room, data.places)}</small>
      </div>
      <button className="secondary" onClick={() => a.go('map/' + room.id)}>
        <Navigation /> Directions
      </button>
    </article>
  )
}
export function Upcoming({ data, a }: Props) {
  const { day, time } = useClock()
  const next =
    data.timetable.find((e) => e.day > day || (e.day === day && e.ends > time)) ?? data.timetable[0]
  return (
    <section className="section">
      <div className="between">
        <h2>
          {next?.day === day && next.starts <= time && next.ends > time ? 'In progress' : 'Next class'}
        </h2>
        <button className="link" onClick={() => a.go('timetable')}>
          Timetable <ArrowRight />
        </button>
      </div>
      {next ? (
        <ClassCard e={next} a={a} data={data} />
      ) : (
        <div className="panel row muted">
          <CalendarDays /> Your administrator hasn’t added classes to your timetable yet.
        </div>
      )}
    </section>
  )
}
export function Timetable({ data, a }: Props) {
  const { day } = useClock()
  const [current, set] = useState(day)
  const entries = data.timetable.filter((e) => e.day === current)
  return (
    <>
      <h1>My timetable</h1>
      {!data.user ? (
        <Locked go={() => a.go('login')} what="Access your weekly schedule and directions to class." />
      ) : (
        <>
          <p>Weekly schedule · India Standard Time</p>
          <div className="days">
            {days.map((d, i) => (
              <button key={d} aria-pressed={current === i} onClick={() => set(i)}>
                {d.slice(0, 3)}
                {i === day && <i />}
              </button>
            ))}
          </div>
          <div className="stack">
            {entries.length ? (
              entries.map((e) => <ClassCard key={e.id} e={e} data={data} a={a} />)
            ) : (
              <Empty heading={'No classes on ' + days[current]} icon={<CalendarDays />}>
                <p>
                  {data.timetable.length
                    ? 'Choose another day to check your schedule.'
                    : 'Your schedule will appear when a campus administrator adds classes.'}
                </p>
              </Empty>
            )}
          </div>
        </>
      )}
    </>
  )
}
export function Parking({ data, a }: Props) {
  const areas = data.places.filter((p) => p.kind === 'parking')
  return (
    <>
      <h1>Parking</h1>
      <p>Availability is updated by campus administrators.</p>
      <div className="stack subsection">
        {areas.map((p) => (
          <div key={p.id} className="panel stack">
            <div className="row">
              <span className="symbol green">
                <CarFront />
              </span>
              <div>
                <h3>{p.name}</h3>
                <small>{p.category}</small>
              </div>
            </div>
            <p>{p.description}</p>
            {p.total != null && p.occupied != null ? (
              <>
                <div className="stats">
                  {[
                    [p.total - p.occupied, 'Available'],
                    [p.occupied, 'Occupied'],
                    [p.total, 'Capacity'],
                  ].map(([n, t]) => (
                    <div key={t}>
                      <strong>{n}</strong>
                      <small>{t}</small>
                    </div>
                  ))}
                </div>
                <small>Updated {dateTime(p.updated_at)}</small>
              </>
            ) : (
              <div className="note">Availability hasn’t been reported for this area.</div>
            )}
            <div className="row wrap">
              <button className="primary" onClick={() => a.go('map/' + p.id)}>
                <MapPin /> View on map
              </button>
              {data.user?.role === 'admin' && (
                <button className="secondary" onClick={() => a.go('admin/parking')}>
                  Manage parking
                </button>
              )}
            </div>
          </div>
        ))}
        {!areas.length && <Empty heading="No parking areas listed" icon={<CarFront />} />}
      </div>
    </>
  )
}
export function Directory({ page, param, data, a }: Props & { page: string; param: string }) {
  const rooms = page === 'rooms',
    saved = page === 'saved',
    list = data.places
  const [q, search] = useState(page === 'explore' ? param : ''),
    [building, choose] = useState(rooms ? param : ''),
    [floor, setFloor] = useState(''),
    [type, category] = useState(''),
    [limit, show] = useState(20)
  const options = list.filter((p) =>
    rooms ? p.kind === 'room' : saved ? data.saved.includes(p.id) : true,
  )
  const unique = (key: keyof Place) =>
    Array.from(
      new Set(
        options
          .map((p) => p[key])
          .filter((v) => v != null)
          .map(String),
      ),
    ).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const results = options.filter(
    (p) =>
      matches(p, q, list) &&
      (!building || p.building_id === building) &&
      (!type || p.category === type) &&
      (!floor || String(p.floor) === floor),
  )
  const reset = () => {
    choose('')
    category('')
    setFloor('')
    search('')
    show(20)
  }
  return (
    <>
      <h1>{rooms ? 'Room finder' : saved ? 'Saved places' : 'Explore campus'}</h1>
      {saved && !data.user ? (
        <Locked what="Keep your most visited places in one list." go={() => a.go('login')} />
      ) : (
        <>
          <div className="filters">
            <SearchBox
              value={q}
              change={search}
              placeholder={rooms ? 'Search by room number or name' : 'Search campus'}
            />
            {rooms && (
              <>
                <select aria-label="Building" value={building} onChange={(e) => choose(e.target.value)}>
                  <option value="">All buildings</option>
                  {list
                    .filter((p) => p.kind === 'building')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
                <select aria-label="Floor" value={floor} onChange={(e) => setFloor(e.target.value)}>
                  <option value="">All floors</option>
                  {unique('floor').map((f) => (
                    <option key={f} value={f}>
                      {floorLabel(Number(f))}
                    </option>
                  ))}
                </select>
              </>
            )}
            <select aria-label="Category" value={type} onChange={(e) => category(e.target.value)}>
              <option value="">All categories</option>
              {unique('category').map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="between resultCount">
            <p>
              {results.length} result{results.length !== 1 ? 's' : ''}
            </p>
            {(q || floor || type || building) && (
              <button className="link" onClick={reset}>
                Clear filters
              </button>
            )}
          </div>
          {results.length ? (
            <div className="rows">
              {results.slice(0, limit).map((p) => (
                <PlaceRow key={p.id} p={p} list={list} a={a} />
              ))}
            </div>
          ) : saved && !options.length ? (
            <Empty heading="No saved places">
              <button className="primary" onClick={() => a.go('explore')}>
                Explore campus
              </button>
            </Empty>
          ) : (
            <Empty heading={options.length ? 'No matching places' : 'No places listed yet'}>
              <p>
                {options.length
                  ? 'Try a different search or clear your filters.'
                  : 'Your administrator can add entries in the campus directory.'}
              </p>
            </Empty>
          )}
          {results.length > limit && (
            <button className="secondary more" onClick={() => show(limit + 20)}>
              Show more
            </button>
          )}
        </>
      )}
    </>
  )
}
type FormProps = { mutate: Mutate; done: () => void }
export function AccountForm({
  mutate,
  done,
  signUp,
  toggle,
}: { signUp: boolean; toggle: () => void } & FormProps) {
  const [error, set] = useState(''),
    [busy, wait] = useState(false)
  return (
    <form
      key={String(signUp)}
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        wait(true)
        set('')
        try {
          await mutate(
            signUp ? 'auth/register' : 'auth/login',
            'POST',
            fields(e.currentTarget),
            signUp ? 'Account created' : 'Signed in',
          )
          done()
        } catch (e) {
          set(readable(e))
        } finally {
          wait(false)
        }
      }}
    >
      <p>
        {signUp
          ? 'Create a student account. Administrators can assign faculty access.'
          : 'Access your timetable and saved places.'}
      </p>
      {signUp && (
        <label>
          Full name
          <input name="name" maxLength={90} required autoComplete="name" />
        </label>
      )}
      <label>
        Email
        <input type="email" name="email" autoComplete="email" required maxLength={254} />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          autoComplete={signUp ? 'new-password' : 'current-password'}
          minLength={signUp ? 10 : 1}
          maxLength={128}
          required
        />
      </label>
      {signUp && <small>Use at least 10 characters.</small>}
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={busy}>
        {busy ? 'Please wait…' : signUp ? 'Create account' : 'Sign in'} <ArrowRight />
      </button>
      <button
        type="button"
        className="link center"
        onClick={() => {
          set('')
          toggle()
        }}
      >
        {signUp ? 'Already registered? Sign in' : 'New to EduTrack? Create account'}
      </button>
    </form>
  )
}
export function Profile({ data, a, mutate, done }: Props & FormProps) {
  const [error, set] = useState('')
  const user = data.user!
  async function submit(path: string, body: unknown, msg: string) {
    set('')
    try {
      await mutate(path, path === 'profile' ? 'PATCH' : 'POST', body, msg)
      done()
    } catch (e) {
      set(readable(e))
    }
  }
  return (
    <div className="stack">
      <p>
        {user.email} ·{' '}
        {user.role === 'admin' ? 'Administrator' : user.role === 'faculty' ? 'Faculty' : 'Student'}
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          submit('profile', fields(e.currentTarget), 'Profile saved')
        }}
      >
        <label>
          Full name
          <input name="name" defaultValue={user.name} maxLength={90} required />
        </label>
        <label>
          Department or course
          <input name="department" defaultValue={user.department} maxLength={100} />
        </label>
        <button className="primary">
          <Check />
          Save profile
        </button>
      </form>
      {data.setup && (
        <details>
          <summary>Set up administrator access</summary>
          <form
            className="stack subsection"
            onSubmit={(e) => {
              e.preventDefault()
              submit('auth/setup', fields(e.currentTarget), 'Administrator access activated')
            }}
          >
            <label>
              One-time setup code
              <input required type="password" name="code" autoComplete="off" />
            </label>
            <button className="secondary">
              <ShieldCheck />
              Activate administrator
            </button>
          </form>
        </details>
      )}
      {user.role === 'admin' && (
        <button className="secondary" onClick={() => a.go('admin')}>
          <ShieldCheck />
          Administration
        </button>
      )}
      {error && <div role="alert">{error}</div>}
      {process.env.NEXT_PUBLIC_EDUTRACK_SITES === '1' ? (
        <a className="link" target="_top" href="/signout-with-chatgpt?return_to=%2F">
          <LogOut />
          Sign out
        </a>
      ) : (
        <button className="link" onClick={() => submit('auth/logout', {}, 'Signed out')}>
          <LogOut />
          Sign out
        </button>
      )}
    </div>
  )
}
