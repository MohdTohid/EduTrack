import { z } from 'zod'
export const clean = (n: number) => z.string().trim().min(1).max(n)
const integer = z.number().int()
const optional = integer.nullable().default(null)
const place = z
  .object({
    kind: z.enum(['building', 'room', 'location', 'parking']),
    code: clean(50),
    name: clean(140),
    category: clean(60),
    description: z.string().trim().max(1000).default(''),
    building_id: clean(100).nullable().default(null),
    floor: integer.min(-20).max(200).nullable().default(null),
    floors: integer.positive().max(200).nullable().default(null),
    lat: z.number().min(-90).max(90).nullable().default(null),
    lng: z.number().min(-180).max(180).nullable().default(null),
    total: optional,
    occupied: optional,
  })
  .strict()
  .superRefine((v, c) => {
    const error = (message: string) => c.addIssue({ code: 'custom', message })
    if ((v.lat === null) !== (v.lng === null)) error('Enter both latitude and longitude.')
    if (v.kind === 'room' && (!v.building_id || v.floor === null)) error('Choose a building and floor.')
    if (v.kind === 'building' && v.building_id) error('A building cannot have a parent.')
    if (
      v.kind === 'parking' &&
      (v.total === null ||
        v.occupied === null ||
        v.total < 0 ||
        v.total > 100000 ||
        v.occupied < 0 ||
        v.occupied > v.total)
    )
      error('Occupied spaces must be between zero and capacity.')
    if (v.kind !== 'parking' && (v.total !== null || v.occupied !== null))
      error('Capacity only applies to parking.')
  })
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const models = {
  places: place,
  timetable: z
    .object({
      subject: clean(120),
      faculty: z.string().trim().max(100),
      room_id: clean(100),
      user_id: z.string().uuid(),
      day: integer.min(0).max(6),
      starts: time,
      ends: time,
    })
    .strict()
    .refine((v) => v.ends > v.starts, 'End time must be after the start.'),
  announcements: z
    .object({ title: clean(120), body: clean(2400), audience: z.enum(['all', 'student', 'faculty']) })
    .strict(),
  users: z.object({ role: z.enum(['student', 'faculty', 'admin']), active: z.boolean() }).strict(),
}
export function paging(url: URL) {
  const num = (s: string, d: number, max: number) =>
    z.coerce
      .number()
      .int()
      .min(1)
      .max(max)
      .parse(url.searchParams.get(s) || d)
  const limit = num('limit', 50, 200),
    page = num('page', 1, 1000000)
  return [limit, (page - 1) * limit]
}
