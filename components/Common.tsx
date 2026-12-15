import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  DoorOpen,
  MapPin,
  Search,
  X,
  Navigation,
  Share2,
  Check,
  Copy,
  Bell,
  LockKeyhole,
  Building2,
  CarFront,
} from 'lucide-react'
import { Place, Notice, title, subtitle, labURL, planURL, roadURL, venueURL } from '@/lib/models'
import { Actions, dateTime } from '@/lib/client'
export function Modal({
  children,
  close,
  heading,
}: {
  children: ReactNode
  close: () => void
  heading: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      modal.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={heading}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modalBody">
        <div className="between">
          <h2>{heading}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Empty({
  heading,
  children,
  icon = <Search />,
}: {
  heading: string
  children?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="symbol blue">{icon}</div>
      <h3>{heading}</h3>
      {children}
    </div>
  )
}
export function Locked({ go, what }: { go: () => void; what: string }) {
  return (
    <Empty heading="Sign in to continue" icon={<LockKeyhole />}>
      <p>{what}</p>
      <button className="primary" onClick={go}>
        Sign in <ArrowRight />
      </button>
    </Empty>
  )
}
export function SearchBox({
  value,
  change,
  placeholder = 'Search buildings, rooms, labs...',
}: {
  value: string
  change: (s: string) => void
  placeholder?: string
}) {
  return (
    <div className="searchBox">
      <Search />
      <input
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button className="icon" aria-label="Clear search" onClick={() => change('')}>
          <X />
        </button>
      )}
    </div>
  )
}
export function Save({ p, a }: { p: Place; a: Actions }) {
  const active = a.saved.includes(p.id)
  return (
    <button
      className={'icon save ' + (active ? 'marked' : '')}
      aria-label={(active ? 'Unsave ' : 'Save ') + p.name}
      aria-pressed={active}
      onClick={() => a.save(p)}
    >
      <Bookmark fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}
export function PlaceRow({ p, list, a }: { p: Place; list: Place[]; a: Actions }) {
  const Icon =
    p.kind === 'room'
      ? DoorOpen
      : p.kind === 'building'
        ? Building2
        : p.kind === 'parking'
          ? CarFront
          : MapPin
  return (
    <div className="placeRow">
      <button onClick={() => a.open(p)}>
        <span className="symbol blue">
          <Icon />
        </span>
        <span>
          <strong>{title(p)}</strong>
          <small>{subtitle(p, list)}</small>
        </span>
      </button>
      <Save p={p} a={a} />
      <ChevronRight aria-hidden="true" />
    </div>
  )
}
export function Art({ n }: { n: number }) {
  return <div aria-hidden="true" className={'art art' + n} />
}
export function Detail({ p, list, a }: { p: Place; list: Place[]; a: Actions }) {
  const [qr, setQr] = useState(''),
    [copied, setCopied] = useState(false),
    [share, setShare] = useState(false)
  const url = location.origin + '/#place/' + encodeURIComponent(p.id)
  const related = list.filter((r) => r.building_id === p.id && r.kind === 'room')
  useEffect(() => {
    if (share)
      import('qrcode')
        .then((q) => q.toDataURL(url, { margin: 1, width: 180 }))
        .then(setQr)
        .catch(() => setQr(''))
  }, [url, share])
  return (
    <div className="stack">
      {p.artwork && <Art n={p.artwork} />}
      <div className="between">
        <div>
          <h3>{title(p)}</h3>
          <p>
            {subtitle(p, list)}
            {p.floors ? ' · ' + p.floors + ' floors' : ''}
          </p>
        </div>
        <Save a={a} p={p} />
      </div>
      {p.description && <p>{p.description}</p>}
      {p.kind === 'parking' && (
        <button className="link" onClick={() => a.go('parking')}>
          Check parking status <ArrowRight />
        </button>
      )}
      {related.length > 0 && (
        <button className="link" onClick={() => a.go('rooms/' + p.id)}>
          Browse {related.length} rooms <ArrowRight />
        </button>
      )}
      {p.source && (
        <p className="note">
          Listed in{' '}
          <a href={p.source} target="_blank" rel="noreferrer">
            {p.source === labURL
              ? 'Bennett’s 2024 lab directory'
              : p.source === planURL
                ? 'the campus land-use plan'
                : p.source === roadURL
                  ? 'Bennett’s 2023 road map'
                  : p.source === venueURL
                    ? 'Bennett’s 2025 venue list'
                    : p.source.includes('SEATING-PLAN')
                      ? 'the May 2024 seating plan'
                      : 'Bennett’s library report'}
          </a>
          . Confirm any changes on site.
        </p>
      )}
      <div className="row">
        <button className="primary grow" onClick={() => a.go('map/' + p.id)}>
          <Navigation /> Directions
        </button>
        <button className="secondary" aria-expanded={share} onClick={() => setShare(!share)}>
          <Share2 /> Share
        </button>
      </div>
      {share && (
        <div className="share">
          {qr && <img width="150" height="150" src={qr} alt="QR code linking to this place" />}
          <input aria-label="Place link" value={url} readOnly onFocus={(e) => e.target.select()} />
          <button
            className="link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                setCopied(true)
              } catch {
                document.querySelector<HTMLInputElement>('.share input')?.select()
              }
            }}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <small>QR links work on devices that can reach this server.</small>
        </div>
      )}
    </div>
  )
}
export function Announcements({ list }: { list: Notice[] }) {
  return list.length ? (
    <div className="stack">
      {list.map((n) => (
        <article key={n.id} className="panel notice">
          <small>
            {dateTime(n.updated_at)} · {n.audience === 'all' ? 'Everyone' : n.audience}
          </small>
          <h3>{n.title}</h3>
          <p>{n.body}</p>
        </article>
      ))}
    </div>
  ) : (
    <Empty icon={<Bell />} heading="No announcements yet">
      <p>New campus notices will appear here.</p>
    </Empty>
  )
}
