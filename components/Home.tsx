import { useEffect, useState } from 'react'
import {
  Map as MapIcon,
  DoorOpen,
  CarFront,
  CalendarDays,
  MapPin,
  ArrowRight,
  ArrowUpRight,
  Search,
  ChevronRight,
  X,
  Bell,
} from 'lucide-react'
import { Snapshot, matches, title, subtitle } from '@/lib/models'
import { Actions } from '@/lib/client'
import { Announcements, Art, Save, PlaceRow } from './Common'
import { Upcoming } from './Personal'
const shortcuts = [
  { name: 'Campus map', text: 'Get directions', icon: MapIcon, color: 'blue', href: 'map' },
  { name: 'Room finder', text: 'Find a classroom', icon: DoorOpen, color: 'purple', href: 'rooms' },
  { name: 'Parking', text: 'Check availability', icon: CarFront, color: 'green', href: 'parking' },
  {
    name: 'Timetable',
    text: 'View your schedule',
    icon: CalendarDays,
    color: 'orange',
    href: 'timetable',
  },
]
export function Home({ data, a }: { data: Snapshot; a: Actions }) {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const small = window.matchMedia('(max-width: 380px)')
    const update = () => setCompact(small.matches)
    update()
    small.addEventListener('change', update)
    return () => small.removeEventListener('change', update)
  }, [])
  const [q, change] = useState(''),
    [focus, setFocus] = useState(false)
  const list = data.places
  const results = list.filter((p) => matches(p, q, list))
  const featured = list.filter((p) => p.artwork).slice(0, 4)
  return (
    <>
      <section className="hero">
        <div className="heroInner">
          <div className="location">
            <MapPin size={18} />
            Bennett University, Greater Noida
          </div>
          <h1>
            Where to <span>next?</span>
          </h1>
          <p>Find rooms, buildings and facilities across campus.</p>
          <form
            className="heroSearch"
            role="search"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
            }}
            onSubmit={(e) => {
              e.preventDefault()
              a.go('explore/' + encodeURIComponent(q.trim()))
            }}
          >
            <div className="searchBox">
              <Search />
              <input
                aria-label="Search campus"
                autoComplete="off"
                placeholder={compact ? 'Search campus...' : 'Search rooms, labs, buildings...'}
                value={q}
                onChange={(e) => {
                  change(e.target.value)
                  setFocus(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setFocus(false)
                }}
                onFocus={() => setFocus(true)}
              />
              {q && (
                <button
                  className="icon"
                  type="button"
                  aria-label="Clear search"
                  onClick={() => change('')}
                >
                  <X />
                </button>
              )}
              <button className="primary" aria-label="Search">
                <ArrowRight />
              </button>
            </div>
            {focus && q.trim() && (
              <div className="suggest">
                {results.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setFocus(false)
                      a.open(p)
                    }}
                  >
                    <MapPin />
                    <span>
                      <strong>{title(p)}</strong>
                      <small>{subtitle(p, list)}</small>
                    </span>
                  </button>
                ))}
                {results.length > 0 ? (
                  <button className="link">
                    View all results ({results.length}) <ArrowRight />
                  </button>
                ) : (
                  <p>No results. Try a room code or building name.</p>
                )}
              </div>
            )}
          </form>
        </div>
      </section>
      <div className="cards shortcuts">
        {shortcuts.map((s) => (
          <button key={s.href} className="shortcut" onClick={() => a.go(s.href)}>
            <span className={'symbol ' + s.color}>
              <s.icon />
            </span>
            <span>
              <strong>{s.name}</strong>
              <small>{s.text}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
      {data.user && <Upcoming data={data} a={a} />}
      {data.user?.role === 'faculty' && (
        <section className="section">
          <div className="between">
            <h2>Faculty parking</h2>
            <button className="link" onClick={() => a.go('parking')}>
              Parking details <ArrowRight />
            </button>
          </div>
          <div className="rows">
            {list
              .filter((p) => p.kind === 'parking')
              .map((p) => (
                <button key={p.id} className="placeRow w-full" onClick={() => a.go('map/' + p.id)}>
                  <span className="symbol green">
                    <CarFront />
                  </span>
                  <span className="grow">
                    <strong>{p.name}</strong>
                    <small>
                      {p.total === null || p.occupied === null
                        ? 'Availability not reported'
                        : p.total - p.occupied + ' spaces available out of ' + p.total}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            {!list.some((p) => p.kind === 'parking') && (
              <p className="p-5">No areas have been added yet.</p>
            )}
          </div>
        </section>
      )}
      {data.user && data.saved.length > 0 && (
        <section className="section">
          <div className="between">
            <h2>Saved places</h2>
            <button className="link" onClick={() => a.go('saved')}>
              View saved <ArrowRight />
            </button>
          </div>
          <div className="rows">
            {list
              .filter((p) => data.saved.includes(p.id))
              .slice(0, 3)
              .map((p) => (
                <PlaceRow key={p.id} p={p} list={list} a={a} />
              ))}
          </div>
        </section>
      )}
      <section className="section">
        <div className="between">
          <h2>Explore campus</h2>
          <button className="link" onClick={() => a.go('explore')}>
            View all <ArrowRight />
          </button>
        </div>
        <div className="cards">
          {featured.map((p) => (
            <div key={p.id} className="feature">
              <button onClick={() => a.open(p)}>
                <Art n={p.artwork!} />
                <span className="between">
                  <span>
                    <strong>{p.name}</strong>
                    <small>{p.category}</small>
                  </span>
                  <ArrowUpRight />
                </span>
              </button>
              <Save a={a} p={p} />
            </div>
          ))}
        </div>
        {!featured.length && <p>Use the campus directory to browse available places.</p>}
      </section>
      <section className="section">
        <div className="between">
          <h2>Announcements</h2>
          {data.announcements.length > 2 && (
            <button className="link" onClick={() => a.go('notices')}>
              View all <ArrowRight />
            </button>
          )}
        </div>
        {data.announcements.length ? (
          <Announcements list={data.announcements.slice(0, 2)} />
        ) : (
          <div className="panel muted row">
            <Bell /> No campus announcements yet.
          </div>
        )}
      </section>
    </>
  )
}
