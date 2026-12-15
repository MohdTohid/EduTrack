import { fromPlan, type Point } from '../lib/plan'
import { labURL, planURL, roadURL } from '../lib/models'
import labs from './labs.json'
import type { Query } from '../server/database'
type RecordRow = [string, string, string, string, Point | null, string, number?, string?, string?]
const sites: RecordRow[] = [
  [
    'a',
    'A Block',
    'building',
    'Academic',
    [853, 617],
    'Academic block with science, computing and research laboratories.',
    1,
  ],
  [
    'library',
    'Central Library',
    'location',
    'Library',
    null,
    'Ground floor, M Block. Check current opening hours at the library.',
    2,
    'm',
    'https://www.bennett.edu.in/wp-content/uploads/2024/04/4.3.1-A.pdf#page=11',
  ],
  [
    'sports',
    'Sports Complex',
    'location',
    'Sports',
    [1351, 649],
    'Indoor and outdoor sports facilities beside the playing field.',
    3,
  ],
  ['cafe', 'Campus Café', 'location', 'Dining', [1191, 568], 'Café Block L-1 near the D blocks.', 4],
  [
    'b',
    'B Block',
    'building',
    'Academic',
    [945, 753],
    'Academic block with engineering and computing labs.',
  ],
  ['m', 'M Block', 'building', 'Academic', [868, 860], 'Academic building with a ground-floor library.'],
  ['n', 'N Block', 'building', 'Academic', [734, 922], 'Engineering, media and science laboratories.'],
  [
    'p',
    'P Block',
    'building',
    'Academic',
    null,
    'Laboratories listed in the university directory.',
    undefined,
    undefined,
    labURL,
  ],
  [
    't',
    'T Block',
    'building',
    'Academic',
    null,
    'Engineering workshops and laboratories.',
    undefined,
    undefined,
    labURL,
  ],
  [
    'gate',
    'Main Entrance',
    'location',
    'Entrance',
    [415, 790],
    'Entry gate on the road to Bennett Circle.',
  ],
  [
    'circle',
    'Bennett Circle',
    'location',
    'Landmark',
    [832, 506],
    'Also called Zero Point Circle on the land-use plan.',
  ],
  ['guest', 'Guest House', 'location', 'Facilities', [1327, 546], 'Near the sports complex.'],
  [
    'parking',
    'A Block Parking',
    'parking',
    'Campus parking',
    [748, 630],
    'Parking beside A Block. Check eligibility and access on site.',
    undefined,
    undefined,
    roadURL,
  ],
  [
    'field',
    'Sports Ground',
    'location',
    'Sports',
    [1213, 741],
    'Playing field next to the Sports Complex.',
  ],
]
export async function seed(q: Query) {
  for (const [id, name, kind, category, point, description, art, building, source] of sites.sort(
    (a, b) => Number(!!a[7]) - Number(!!b[7]),
  )) {
    const [lat, lng] = point ? fromPlan(point) : [null, null]
    await q(
      'INSERT INTO places(id,name,code,kind,category,description,lat,lng,artwork,building_id,floor,source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
      [
        id,
        name,
        id.toUpperCase(),
        kind,
        category,
        description,
        lat,
        lng,
        art ?? null,
        building ?? null,
        building ? 0 : null,
        source ?? planURL,
      ],
    )
  }
  for (const [building, floor, code, name] of labs)
    await q(
      "INSERT INTO places(id,building_id,floor,code,name,kind,category,source) VALUES($1,$2,$3,$4,$5,'room','Laboratory',$6)",
      ['lab-' + String(code).toLowerCase().replace(/ /g, '-'), building, floor, code, name, labURL],
    )
}
