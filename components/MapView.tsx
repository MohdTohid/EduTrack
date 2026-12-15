import { useState, useEffect, useRef, useCallback } from 'react'
import { LocateFixed, MapPin, Footprints, RotateCcw } from 'lucide-react'
import { Snapshot, Place, title, subtitle, matches, planURL } from '@/lib/models'
import { Actions } from '@/lib/client'
import { paths, center, outlines, grounds, Point } from '@/lib/plan'
import { coords, walk } from '@/lib/routing'
import { Save, SearchBox, Empty } from './Common'
import type { Map as LeafletMap } from 'leaflet'

function Plan({
  list,
  destination,
  start,
  gps,
  choose,
}: {
  list: Place[]
  destination?: Place
  start: Point | null
  gps: Point | null
  choose: (id: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true,
      map: LeafletMap | undefined
    import('leaflet')
      .then((L) => {
        if (!active || !ref.current) return
        const view = L.map(ref.current, {
          minZoom: 15,
          maxZoom: 21,
          zoomSnap: 0.25,
          zoomAnimation: false,
          attributionControl: false,
          scrollWheelZoom: false,
        }).setView(center, 17)
        map = view
        L.control.scale({ imperial: false }).addTo(view)
        L.control
          .attribution({ prefix: false })
          .addAttribution(
            '<a href="' +
              planURL +
              '" target="_blank" rel="noreferrer">Bennett plan</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>',
          )
          .addTo(view)
        for (const poly of grounds)
          L.polygon(poly, {
            fillColor: '#b3deb2',
            fillOpacity: 0.9,
            color: '#98c99c',
            weight: 1,
            interactive: false,
          }).addTo(view)
        for (const poly of outlines)
          L.polygon(poly, {
            fillColor: '#d2dfef',
            fillOpacity: 1,
            color: '#98acc4',
            weight: 1.3,
            interactive: false,
          }).addTo(view)
        for (const width of [11, 8])
          for (const line of paths)
            L.polyline(line, {
              color: width === 11 ? '#c4d9d2' : '#ffffff',
              weight: width,
              opacity: 1,
              interactive: false,
            }).addTo(view)
        const target = coords(destination, list),
          route = walk(start, target)
        if (route?.meters)
          L.polyline(route.points, { color: '#225aff', weight: 5, opacity: 1 }).addTo(view)
        const bounds = L.latLngBounds(paths.flat())
        const render = (p: Place, point: Point, selected: boolean) => {
          const text = document.createElement('span')
          text.textContent = p.kind === 'room' ? p.code : p.name
          const icon = L.divIcon({
            html: text,
            className: 'pin' + (selected ? ' selected' : ''),
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          })
          const marker = L.marker(point, {
            icon,
            title: title(p),
            zIndexOffset: selected ? 500 : 0,
            riseOnHover: true,
          }).addTo(view)
          marker.getElement()?.setAttribute('aria-label', title(p))
          marker.on('click', () => choose(p.id))
        }
        for (const p of list) {
          const point = coords(p, list)
          if (
            !point ||
            p.kind === 'room' ||
            p.building_id ||
            p.id === destination?.id ||
            p.id === destination?.building_id
          )
            continue
          render(p, point, false)
          bounds.extend(point)
        }
        if (target && destination) render(destination, target, true)
        if (gps)
          L.circleMarker(gps, {
            color: 'white',
            weight: 3,
            fillColor: '#195dff',
            radius: 10,
            fillOpacity: 1,
          }).addTo(view)
        if (start && target && route) {
          L.circleMarker(start, {
            color: '#fff',
            weight: 3,
            radius: 8,
            fillColor: '#009870',
            fillOpacity: 1,
          }).addTo(view)
          view.fitBounds(L.latLngBounds([start, ...route.points, target]), {
            padding: [58, 58],
            maxZoom: 19,
            animate: false,
          })
        } else if (target) view.setView(target, 18.5, { animate: false })
        else view.fitBounds(bounds, { padding: [32, 32], maxZoom: 18, animate: false })
        const update = () => ref.current?.classList.toggle('compactMap', view.getZoom() < 17.9)
        update()
        view.on('zoomend', update)
      })
      .catch(() => setFailed(true))
    return () => {
      active = false
      map?.remove()
    }
  }, [list, destination, start?.[0], start?.[1], gps, choose])
  return failed ? (
    <Empty heading="Map unavailable">
      <p>Reload to try again.</p>
    </Empty>
  ) : (
    <div ref={ref} className="plan" aria-label="Interactive campus map" />
  )
}
export function MapView({ data, param, a }: { data: Snapshot; param: string; a: Actions }) {
  const list = data.places
  const [to, setTo] = useState(param),
    [from, setFrom] = useState(param === 'gate' ? 'circle' : 'gate'),
    [query, setQuery] = useState('')
  const choose = useCallback((id: string) => {
    setTo(id)
    setQuery('')
  }, [])
  const [gps, setGps] = useState<Point | null>(null),
    [status, msg] = useState('')
  const p = list.find((r) => r.id === to)
  const start =
    from === 'gps'
      ? gps
      : coords(
          list.find((r) => r.id === from),
          list,
        )
  const target = coords(p, list),
    route = walk(start, target)
  const sites = list.filter((r) => r.kind !== 'room' && coords(r, list))
  function locate() {
    if (!navigator.geolocation) {
      msg('Location unavailable. Pick a starting point instead.')
      return
    }
    msg('Finding your position…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps([pos.coords.latitude, pos.coords.longitude])
        setFrom('gps')
        msg(
          pos.coords.accuracy > 60
            ? 'Location accuracy is low. Choose a campus landmark for more reliable directions.'
            : 'Using your position on this device only.',
        )
      },
      () => msg('Location unavailable. Choose a starting point below.'),
      { timeout: 9000, enableHighAccuracy: true },
    )
  }
  return (
    <>
      <div className="between">
        <h1>Campus map</h1>
        <button
          onClick={() => {
            choose('')
            setFrom('gate')
            setGps(null)
            msg('')
            setQuery('')
          }}
          className="link"
        >
          <RotateCcw />
          Reset
        </button>
      </div>
      <div className={'mapGrid ' + (p ? 'hasDest' : '')}>
        <div className="panel routePanel stack">
          <label>
            From
            <select
              aria-label="From"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value)
                msg('')
              }}
            >
              <option value="">Choose a start</option>
              {gps && <option value="gps">My location</option>}
              {sites.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button className="link" onClick={locate}>
            <LocateFixed />
            Use my location
          </button>
          {status && <small role="status">{status}</small>}
          <div>
            <strong>To</strong>
            <SearchBox value={query} change={setQuery} placeholder="Search campus" />
          </div>
          {(!p || query) && (
            <div className="mapChoices">
              {list
                .filter((r) => (query ? matches(r, query, list) : r.kind !== 'room'))
                .map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      choose(r.id)
                      setQuery('')
                    }}
                  >
                    <MapPin />
                    {title(r)}
                  </button>
                ))}
              {query && !list.some((r) => matches(r, query, list)) && <p>No matches found.</p>}
              {!list.length && <p>No destinations configured yet.</p>}
            </div>
          )}
          {p && !query && (
            <>
              <div className="between">
                <button className="textLeft" onClick={() => a.open(p)}>
                  <strong>{title(p)}</strong>
                  <small>{subtitle(p, list)}</small>
                </button>
                <Save a={a} p={p} />
              </div>
              {!target ? (
                <p className="note">
                  No verified pin yet. Use the directory details or check with campus staff.
                </p>
              ) : !start ? (
                <p>Choose a starting point above.</p>
              ) : !route ? (
                <p className="note">
                  No connected campus route from here. Choose a nearby campus landmark.
                </p>
              ) : route.meters === 0 ? (
                <p>Both locations share the same access point. Follow signs inside the building.</p>
              ) : (
                <>
                  <div className="routeSummary">
                    <Footprints />
                    About {Math.max(1, Math.ceil(route.meters / 75))} min · {route.meters} m
                  </div>
                  <ol>
                    {route.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                    <li>
                      Follow signs to {title(p)}
                      {p.building_id ? ' · ' + subtitle(p, list) : ''}.
                    </li>
                  </ol>
                  <small>
                    Approximate route between the nearest mapped road points. Excludes access to
                    entrances and indoor walking. Follow campus access rules.
                  </small>
                </>
              )}
            </>
          )}
        </div>
        <Plan list={list} destination={p} start={start} gps={gps} choose={choose} />
      </div>
      <p className="note">
        Positions are estimates from{' '}
        <a href={planURL} target="_blank" rel="noreferrer">
          Bennett’s campus plan
        </a>
        . Room pins use their building. Zoom in to see more labels.
      </p>
    </>
  )
}
