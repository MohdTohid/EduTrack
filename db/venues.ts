import type { Query } from '../server/database'
import { venueURL } from '../lib/models'

// Only the room and area columns of the historical seating plans are relevant.
const rooms: Record<string, Record<number, string[]>> = {
  a: {
    0: ['002-A-LH'],
    1: ['107-ACA', '108-ACA'],
    2: ['203-ACC', '206-ACB', '210-ACB', '211-ATR', '212-ATR', '213-ATR'],
    3: ['301-A-LH'],
  },
  b: {
    1: ['102-B-LH'],
    2: ['219-B-CA', '220-B-CA'],
    3: ['303-B-CA', '304-B-CA', '305-B-CA', '306-B-CA', '309-B-CA', '310-B-CA', '311-B-CA', '312-B-CA'],
  },
}
export async function venues(q: Query) {
  for (const building of Object.keys(rooms)) {
    const url =
      'https://www.bennett.edu.in/wp-content/uploads/2024/05/' +
      building.toUpperCase() +
      '-BLOCK-SEATING-PLAN-FOR-EVEN-SEMESTER-END-TERM-EXAMINATION-MAY-2024.pdf'
    for (const [floor, codes] of Object.entries(rooms[building]))
      for (const code of codes) {
        const label = code.endsWith('LH')
          ? 'Lecture hall'
          : code.endsWith('TR')
            ? 'Tutorial room'
            : 'Classroom'
        await q(
          `INSERT INTO places(id,kind,code,name,category,building_id,floor,source,description)
 SELECT $1,'room',$2,$3,$3,$4,$5,$6,$7 WHERE EXISTS (SELECT 1 FROM places WHERE id=$4 AND kind='building') ON CONFLICT DO NOTHING`,
          [
            'room-' + code.toLowerCase(),
            code,
            label,
            building,
            Number(floor),
            url,
            'Listed as an examination hall in May 2024. Check your current allocation before an exam.',
          ],
        )
      }
  }
  const facilities: [string, string, string, string, string, number][] = [
    ['room', 'A-130', 'Board Room', 'Meeting room', 'a', 1],
    ['room', 'A-317', 'Board Room', 'Meeting room', 'a', 3],
    ['room', '317', 'Media room', 'Teaching space', 'n', 3],
    ['room', 'P CB 005', 'Engineering room', 'Teaching space', 'p', 0],
    ['location', 'MOOT', 'Moot Court', 'Law', 'b', 0],
    ['location', 'REG', 'Registrar Office', 'Administration', 'b', 0],
    ['location', 'EXAM', 'Examination Office', 'Administration', 'a', 1],
    ['location', 'CAREERS', 'Career Services Centre', 'Student services', 'a', 3],
    ['location', 'IT', 'IT Department', 'Student services', 'b', 0],
  ]
  for (const [kind, code, name, category, building, floor] of facilities)
    await q(
      `INSERT INTO places(id,kind,code,name,category,building_id,floor,source)
 SELECT $1,$2,$3,$4,$5,$6,$7,$8 WHERE EXISTS (SELECT 1 FROM places WHERE id=$6 AND kind='building') ON CONFLICT DO NOTHING`,
      [
        'venue-' + code.replaceAll(' ', '-').toLowerCase(),
        kind,
        code,
        name,
        category,
        building,
        floor,
        venueURL,
      ],
    )
}
