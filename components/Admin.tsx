import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2, Activity } from 'lucide-react'
import {
  type Place,
  type Snapshot,
  type AdminData,
  User,
  Entry,
  Notice,
  days,
  title,
  subtitle,
  matches,
} from '@/lib/models'
import { api, fields, Mutate, dateTime, readable } from '@/lib/client'
import { SearchBox, Modal, Empty } from './Common'
const tabs = {
  building: 'Buildings',
  room: 'Rooms',
  location: 'Locations',
  parking: 'Parking',
  timetable: 'Timetable',
  announcements: 'Announcements',
  users: 'Users',
  activity: 'Activity',
}
type Section = keyof typeof tabs
type RecordType = Partial<Place & User & Entry & Notice>
const collection = (s: Section) =>
  ['building', 'room', 'location', 'parking'].includes(s) ? 'places' : s
function Editor({
  tab,
  item,
  places,
  users,
  save,
  close,
}: {
  tab: Section
  item: RecordType
  places: Place[]
  users: User[]
  save: (v: unknown) => Promise<void>
  close: () => void
}) {
  const [error, set] = useState(''),
    [busy, wait] = useState(false)
  function input(key: keyof RecordType, label: string, type = 'text', required = true, max = 120) {
    return (
      <label>
        {label}
        <input
          name={key}
          type={type}
          required={required}
          step={type === 'number' ? (['lat', 'lng'].includes(key) ? 'any' : 1) : undefined}
          maxLength={max}
          defaultValue={String(item[key] ?? '')}
        />
      </label>
    )
  }
  const select = (name: keyof RecordType, label: string, options: string[][], optional = false) => (
    <label>
      {label}
      <select name={name} required={!optional} defaultValue={String(item[name] ?? '')}>
        <option value="">{optional ? 'None' : 'Choose…'}</option>
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
  const area = (key: 'description' | 'body', label: string) => (
    <label>
      {label}
      <textarea
        name={key}
        required={key === 'body'}
        maxLength={key === 'body' ? 2400 : 1000}
        rows={3}
        defaultValue={item[key]}
      />
    </label>
  )
  return (
    <Modal heading={(item.id ? 'Edit' : 'Add') + ' · ' + tabs[tab]} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          wait(true)
          set('')
          const v: Record<string, unknown> = fields(e.currentTarget)
          if (collection(tab) === 'places') v.kind = tab
          for (const key of ['floor', 'floors', 'lat', 'lng', 'total', 'occupied', 'day'])
            if (key in v) v[key] = v[key] === '' ? null : Number(v[key])
          if (v.building_id === '') v.building_id = null
          if ('active' in v) v.active = v.active === 'true'
          try {
            await save(v)
          } catch (e) {
            set(readable(e))
          } finally {
            wait(false)
          }
        }}
      >
        {collection(tab) === 'places' && (
          <>
            {input('name', 'Name', 'text', true, 140)}
            <div className="pair">
              {input('code', tab === 'room' ? 'Room number' : 'Code', 'text', true, 50)}
              {input('category', 'Category', 'text', true, 60)}
            </div>
            {(tab === 'room' || tab === 'location') && (
              <div className="pair">
                {select(
                  'building_id',
                  'Building',
                  places.filter((b) => b.kind === 'building').map((p) => [p.id, p.name]),
                  tab === 'location',
                )}
                {input('floor', 'Floor (ground = 0)', 'number', tab === 'room')}
              </div>
            )}
            {tab === 'building' && input('floors', 'Number of floors', 'number', false)}
            {tab === 'parking' && (
              <div className="pair">
                {input('total', 'Capacity', 'number')}
                {input('occupied', 'Occupied', 'number')}
              </div>
            )}
            <div className="pair">
              {input('lat', 'Latitude', 'number', false)}
              {input('lng', 'Longitude', 'number', false)}
            </div>
            <small>Leave both coordinates blank if unknown. Rooms can use the building pin.</small>
            {area('description', 'Directions or description')}
          </>
        )}
        {tab === 'users' && (
          <>
            <strong>{item.email}</strong>
            {select('role', 'Role', [
              ['student', 'Student'],
              ['faculty', 'Faculty'],
              ['admin', 'Administrator'],
            ])}
            {select('active', 'Status', [
              ['true', 'Active'],
              ['false', 'Suspended'],
            ])}
            <small>Changing access signs the user out.</small>
          </>
        )}
        {tab === 'timetable' && (
          <>
            {select(
              'user_id',
              'Schedule for',
              users.map((u) => [u.id, u.name + ' · ' + u.email]),
            )}
            {input('subject', 'Subject')}
            {input('faculty', 'Faculty', 'text', false, 100)}
            {select(
              'room_id',
              'Room',
              places
                .filter((p) => p.kind === 'room')
                .sort((a, b) => a.code.localeCompare(b.code))
                .map((p) => [p.id, title(p)]),
            )}
            {select(
              'day',
              'Weekday',
              days.map((d, i) => [String(i), d]),
            )}
            <div className="pair">
              {input('starts', 'Starts (IST)', 'time')}
              {input('ends', 'Ends (IST)', 'time')}
            </div>
          </>
        )}
        {tab === 'announcements' && (
          <>
            {input('title', 'Title')}
            {area('body', 'Announcement')}
            {select('audience', 'Publish to', [
              ['all', 'Everyone'],
              ['student', 'Students'],
              ['faculty', 'Faculty'],
            ])}
          </>
        )}
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy}>
          {busy ? 'Saving…' : tab === 'announcements' ? 'Publish' : 'Save changes'}
        </button>
      </form>
    </Modal>
  )
}
async function fetchAdmin() {
  const result = await api<AdminData>('admin?limit=200')
  let page = 2,
    last = result
  while ([last.users, last.timetable, last.announcements].some((arr) => arr.length === 200)) {
    last = await api<AdminData>('admin?limit=200&page=' + page++)
    result.users.push(...last.users)
    result.timetable.push(...last.timetable)
    result.announcements.push(...last.announcements)
  }
  return result
}
export function Admin({ data, param, mutate }: { data: Snapshot; param: string; mutate: Mutate }) {
  const [admin, set] = useState<AdminData>(),
    [error, fail] = useState(''),
    [item, edit] = useState<RecordType | null>(null),
    [query, search] = useState(''),
    [limit, show] = useState(25)
  const tab = (Object.hasOwn(tabs, param) ? param : 'building') as Section
  const load = useCallback(async () => {
    try {
      fail('')
      set(await fetchAdmin())
    } catch (e) {
      fail(readable(e))
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])
  const path = (id?: string) => 'admin/' + collection(tab) + (id ? '/' + id : '')
  if (error)
    return (
      <Empty heading={error}>
        <button className="secondary" onClick={load}>
          Retry
        </button>
      </Empty>
    )
  if (!admin) return <p role="status">Loading administration…</p>
  const list = data.places
  const rows: Array<{ record: RecordType; label: string; info: string }> =
    tab === 'users'
      ? admin.users.map((record) => ({
          record,
          label: record.name + ' · ' + record.email,
          info: record.role + (record.active ? '' : ' · Suspended'),
        }))
      : tab === 'announcements'
        ? admin.announcements.map((record) => ({
            record,
            label: record.title,
            info: record.audience + ' · ' + dateTime(record.updated_at),
          }))
        : tab === 'timetable'
          ? admin.timetable.map((record) => ({
              record,
              label: record.subject + ' · ' + admin.users.find((u) => u.id === record.user_id)?.email,
              info:
                days[record.day] +
                ' · ' +
                record.starts +
                '–' +
                record.ends +
                ' · ' +
                list.find((r) => r.id === record.room_id)?.code,
            }))
          : list
              .filter((p) => p.kind === tab && matches(p, query, list))
              .map((record) => ({
                record,
                label: title(record),
                info:
                  subtitle(record, list) +
                  (tab === 'parking'
                    ? ' · ' +
                      (record.total === null
                        ? 'No counts'
                        : record.occupied + ' / ' + record.total + ' occupied')
                    : ''),
              }))
  const visible =
    collection(tab) === 'places'
      ? rows
      : rows.filter((r) => (r.label + r.info).toLowerCase().includes(query.toLowerCase()))
  return (
    <>
      <h1>Administration</h1>
      <div className="stats panel subsection">
        {[
          [admin.user_count, 'Accounts'],
          [list.length, 'Places'],
          [admin.class_count, 'Classes'],
        ].map(([n, t]) => (
          <div key={t}>
            <strong>{n}</strong>
            <small>{t}</small>
          </div>
        ))}
      </div>
      <nav className="adminTabs">
        {Object.entries(tabs).map(([key, label]) => (
          <a href={'#admin/' + key} key={key} aria-current={tab === key ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {tab === 'activity' ? (
        <div className="rows">
          {admin.activity.map((log) => (
            <article key={log.id} className="placeRow">
              <Activity />
              <div>
                <strong>{log.action}</strong>
                <small>
                  {log.actor} · {dateTime(log.created_at)}
                </small>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <>
          <div className="row subsection">
            <div className="grow">
              <SearchBox
                value={query}
                change={search}
                placeholder={'Search ' + tabs[tab].toLowerCase()}
              />
            </div>
            {tab !== 'users' && (
              <button className="primary" onClick={() => edit({})}>
                <Plus />
                Add
              </button>
            )}
          </div>
          <div className="rows subsection">
            {visible.slice(0, limit).map(({ record, label, info }) => (
              <article className="placeRow" key={record.id}>
                <div className="grow">
                  <strong>{label}</strong>
                  <small>{info}</small>
                </div>
                {record.id !== data.user?.id && (
                  <div className="row">
                    <button className="icon" aria-label={'Edit ' + label} onClick={() => edit(record)}>
                      <Pencil />
                    </button>
                    <button
                      className="icon danger"
                      aria-label={'Delete ' + label}
                      onClick={async () => {
                        if (
                          !confirm(
                            'Delete ' +
                              label +
                              '? ' +
                              (tab === 'users'
                                ? 'This also removes their timetable and saved places. '
                                : '') +
                              'This cannot be undone.',
                          )
                        )
                          return
                        try {
                          await mutate(path(record.id), 'DELETE', {}, 'Record deleted')
                          await load()
                        } catch (e) {
                          fail(readable(e))
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                )}
              </article>
            ))}
            {!visible.length && <Empty heading="No records found" />}
          </div>
          {visible.length > limit && (
            <button className="secondary more" onClick={() => show(limit + 25)}>
              Show more
            </button>
          )}
          {item && (
            <Editor
              tab={tab}
              item={item}
              users={admin.users}
              places={list}
              close={() => edit(null)}
              save={async (v) => {
                if (
                  tab === 'users' &&
                  !confirm('Change access for ' + item.email + ' and sign them out?')
                )
                  return
                await mutate(path(item.id), item.id ? 'PATCH' : 'POST', v, 'Changes saved')
                edit(null)
                await load()
              }}
            />
          )}
        </>
      )}
    </>
  )
}
