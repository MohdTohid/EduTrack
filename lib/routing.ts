import { Point, paths } from './plan'
import { Place, parent } from './models'
export function coords(p: Place | undefined, list: Place[]): Point | null {
  if (!p) return null
  const site = p.lat === null ? parent(p, list) : p
  return site && site.lat !== null && site.lng !== null ? [site.lat, site.lng] : null
}
// Local tangent-plane metric near latitude 28.45. Distances below sum mapped segments.
const delta = (a: Point, b: Point) => [(b[0] - a[0]) * 111000, (b[1] - a[1]) * 97900]
const dist = (a: Point, b: Point) => Math.hypot(...delta(a, b))
type Node = { pos: Point; links: Map<Node, number> }
const graph = new Map<string, Node>()
function node(p: Point) {
  const key = p.join(',')
  if (!graph.has(key)) graph.set(key, { pos: p, links: new Map() })
  return graph.get(key)!
}
for (const line of paths) {
  let prev = node(line[0])
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      count = Math.ceil(dist(a, b) / 3)
    for (let j = 1; j <= count; j++) {
      const next = node(
        j === count ? b : [a[0] + ((b[0] - a[0]) * j) / count, a[1] + ((b[1] - a[1]) * j) / count],
      )
      const d = dist(prev.pos, next.pos)
      prev.links.set(next, d)
      next.links.set(prev, d)
      prev = next
    }
  }
}
function snap(p: Point) {
  let closest: Node | undefined,
    limit = 65
  for (const n of graph.values()) {
    const d = dist(p, n.pos)
    if (d < limit) {
      limit = d
      closest = n
    }
  }
  return closest
}
function steps(points: Point[]) {
  const groups: { direction: string; meters: number }[] = []
  for (let i = 1; i < points.length; i++) {
    const [n, e] = delta(points[i - 1], points[i])
    const direction = [
      'north',
      'northeast',
      'east',
      'southeast',
      'south',
      'southwest',
      'west',
      'northwest',
    ][(Math.round((Math.atan2(e, n) * 4) / Math.PI) + 8) % 8]
    let g = groups[groups.length - 1]
    if (!g || g.direction !== direction) {
      g = { direction, meters: 0 }
      groups.push(g)
    }
    g.meters += Math.hypot(n, e)
  }
  return groups.map(
    (g) => 'Head ' + g.direction + ' for about ' + Math.max(1, Math.round(g.meters)) + ' m.',
  )
}
export function walk(a: Point | null, b: Point | null) {
  const start = a && snap(a),
    end = b && snap(b)
  if (!start || !end) return null
  const queue = new Set([start]),
    length = new Map([[start, 0]]),
    previous = new Map<Node, Node>()
  while (queue.size) {
    let v = [...queue].reduce((x, y) => (length.get(x)! < length.get(y)! ? x : y))
    queue.delete(v)
    if (v === end) {
      const points = [end.pos]
      while (previous.has(v)) {
        v = previous.get(v)!
        points.unshift(v.pos)
      }
      return { points, meters: Math.round(length.get(end)!), steps: steps(points) }
    }
    for (const [next, d] of v.links) {
      const candidate = length.get(v)! + d
      if (candidate < (length.get(next) ?? Infinity)) {
        length.set(next, candidate)
        previous.set(next, v)
        queue.add(next)
      }
    }
  }
  return null
}
