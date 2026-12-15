export type Role = 'student' | 'faculty' | 'admin'
export type User = {
  id: string
  name: string
  email: string
  role: Role
  department: string
  active: boolean
}
export type Kind = 'building' | 'room' | 'location' | 'parking'
export type Place = {
  id: string
  name: string
  code: string
  category: string
  kind: Kind
  description: string
  building_id: string | null
  floor: number | null
  floors: number | null
  lat: number | null
  lng: number | null
  total: number | null
  occupied: number | null
  updated_at: string
  artwork: number | null
  source: string
}
export type Entry = {
  id: string
  user_id: string
  subject: string
  faculty: string
  room_id: string
  day: number
  starts: string
  ends: string
}
export type Notice = {
  id: string
  title: string
  body: string
  audience: Role | 'all'
  updated_at: string
}
export type Log = { id: number; actor: string; action: string; created_at: string }
export type Snapshot = {
  user: User | null
  places: Place[]
  saved: string[]
  timetable: Entry[]
  announcements: Notice[]
  setup: boolean
}
export type AdminData = {
  users: User[]
  timetable: Entry[]
  announcements: Notice[]
  activity: Log[]
  user_count: number
  class_count: number
}
export const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export function floorLabel(n: number | null) {
  return n === 0 ? 'Ground floor' : n == null ? '' : 'Floor ' + n
}
export function parent(p: Place, list: Place[]) {
  return list.find((b) => b.id === p.building_id)
}
export function title(p: Place) {
  return p.kind === 'room' ? p.code + ' · ' + p.name : p.name
}
export function subtitle(p: Place, list: Place[]) {
  return [parent(p, list)?.name, floorLabel(p.floor), p.category].filter(Boolean).join(' · ')
}
export function matches(p: Place, query: string, list: Place[]) {
  const normal = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const haystack = normal(
    [p.name, p.code, p.category, p.kind, subtitle(p, list), p.description].join(' '),
  )
  return query
    .trim()
    .split(/\s+/)
    .every((w) => haystack.includes(normal(w)))
}
export const planURL = 'https://www.bennett.edu.in/wp-content/uploads/2024/05/7.1.5_Policy.pdf#page=19'
export const labURL = 'https://www.bennett.edu.in/wp-content/uploads/2024/03/List-of-Labs.pdf'
export const venueURL =
  'https://www.bennett.edu.in/wp-content/uploads/2025/03/Orientation_NAAC-PTV_07-08-Jan-2025.pdf#page=2'
export const roadURL = 'https://www.bennett.edu.in/wp-content/uploads/2023/04/BUMUN2023.pdf#page=10'
