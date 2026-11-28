// A forest that grows across the hills as the context fills.
//
// About forty tree spots sit along the three ridges. They sprout in a fixed
// order, spreading outward from one grove, and each grows from a sapling to
// full size over a short stretch of the fill. The spots, kinds and shapes
// come from fixed seeds, so the forest looks the same from one redraw to the
// next and only grows or thins.

type Kind = 'round' | 'pine' | 'poplar'
type Layer = 'far' | 'mid' | 'near'

function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const between = (r: () => number, lo: number, hi: number) => lo + (hi - lo) * r()
const n0 = (v: number) => v.toFixed(1)
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))

/** The three ridges: baseline y, bump height, phase. sky.ts draws the same. */
export const RIDGES: Record<Layer, [number, number, number]> = {
  far: [862, 20, 0.4],
  mid: [910, 18, 2.1],
  near: [955, 14, 4.2],
}

/** A gentle ridge line from y, with small rolling bumps, as a filled path. */
export function ridge([y, amp, seed]: [number, number, number]): string {
  let d = `M0 ${y}`
  for (let k = 1; k <= 8; k++) {
    const x = 200 * k
    const bump = Math.sin(k * 1.7 + seed) * amp
    const end = Math.sin(k * 2.3 + seed * 2) * amp * 0.5
    d += ` Q${x - 100} ${(y - bump).toFixed(1)} ${x} ${(y - end).toFixed(1)}`
  }
  return `${d} V1000 H0 Z`
}

/** Where a ridge's top line is at x. */
export function ridgeY([y, amp, seed]: [number, number, number], x: number): number {
  const k = clamp(Math.floor(x / 200) + 1, 1, 8)
  const t = clamp((x - (k - 1) * 200) / 200)
  const y0 = k === 1 ? y : y - Math.sin((k - 1) * 2.3 + seed * 2) * amp * 0.5
  const yc = y - Math.sin(k * 1.7 + seed) * amp
  const y1 = y - Math.sin(k * 2.3 + seed * 2) * amp * 0.5
  return (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * yc + t * t * y1
}

type Spot = { x: number; y: number; size: number; kind: Kind; layer: Layer; seed: number; start: number }

const LAYOUT: [Layer, number, number, number][] = [
  // layer, how many, size, how far below the ridge line the trunk stands
  ['far', 34, 0.5, 5],
  ['mid', 24, 0.85, 10],
  ['near', 15, 1.4, 22],
]

/** Every tree spot, in the order they sprout. */
const SPOTS: Spot[] = (() => {
  const r = rng(4242)
  const spots: Omit<Spot, 'start'>[] = []
  let seed = 1
  for (const [layer, count, size, sink] of LAYOUT) {
    for (let i = 0; i < count; i++) {
      const x = ((i + between(r, 0.15, 0.85)) / count) * 1700 - 50
      const roll = r()
      const kind: Kind = roll < 0.5 ? 'round' : roll < 0.8 ? 'pine' : 'poplar'
      spots.push({ x, y: ridgeY(RIDGES[layer], x) + sink, size: size * between(r, 0.8, 1.2), kind, layer, seed: seed++ })
    }
  }
  // The forest spreads outward from a grove right of centre.
  const order = spots
    .map(s => ({ s, key: Math.abs(s.x - 1180) / 1600 + r() * 0.3 }))
    .sort((a, b) => a.key - b.key)
    .map(o => o.s)
  return order.map((s, i) => ({ ...s, start: (i / order.length) * 0.9 }))
})()

export type TreeColors = {
  leafLight: string
  leaf: string
  leafShadow: string
  pineLight: string
  pine: string
  pineShadow: string
  trunk: string
}

const trunk = (w: number, h: number, color: string) =>
  `<path d="M${n0(-w)} 0 L${n0(-w * 0.6)} ${n0(-h)} L${n0(w * 0.6)} ${n0(-h)} L${n0(w)} 0 Z" fill="${color}"/>`

function roundTree(seed: number, c: TreeColors): string {
  const r = rng(seed * 31 + 5)
  const j = () => between(r, -5, 5)
  const s = () => between(r, 0.85, 1.15)
  const blobs: [number, number, number][] = [
    [-26 + j(), -62 + j(), 27 * s()],
    [26 + j(), -60 + j(), 28 * s()],
    [j(), -76 + j(), 36 * s()],
    [-13 + j(), -100 + j(), 26 * s()],
    [14 + j(), -97 + j(), 24 * s()],
  ]
  const circles = (dx: number, dy: number, k: number, fill: string, pick = blobs) =>
    `<g fill="${fill}">` +
    pick.map(([x, y, rad]) => `<circle cx="${n0(x + dx * rad)}" cy="${n0(y + dy * rad)}" r="${n0(rad * k)}"/>`).join('') +
    '</g>'
  const upper = blobs.filter(([x, y]) => y < -70 || x < 0)
  return (
    trunk(6, 52, c.trunk) +
    circles(0.08, 0.1, 1, c.leafShadow) +
    circles(-0.04, -0.05, 0.92, c.leaf) +
    circles(-0.25, -0.3, 0.52, c.leafLight, upper)
  )
}

function pineTree(seed: number, c: TreeColors): string {
  const r = rng(seed * 17 + 3)
  const tiers = 3 + Math.floor(r() * 2)
  const height = between(r, 115, 140)
  let out = trunk(4, 24, c.trunk)
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers
    const yb = -18 - f * (height - 50)
    const yt = yb - between(r, 48, 58)
    const w = 50 * (1 - f * 0.55)
    const sag = 6
    out +=
      `<path d="M${n0(-w / 2)} ${n0(yb)} Q0 ${n0(yb + sag)} ${n0(w / 2)} ${n0(yb)} L0 ${n0(yt)} Z" fill="${c.pine}"/>` +
      `<path d="M0 ${n0(yt)} L${n0(w / 2)} ${n0(yb)} Q${n0(w / 4)} ${n0(yb + sag)} 0 ${n0(yb + sag * 0.9)} Z" fill="${c.pineShadow}"/>` +
      `<path d="M0 ${n0(yt)} L${n0(-w / 2)} ${n0(yb)} L${n0(-w / 3.2)} ${n0(yb - 2)} Z" fill="${c.pineLight}"/>`
  }
  return out
}

function poplarTree(seed: number, c: TreeColors): string {
  const r = rng(seed * 13 + 11)
  const ry = between(r, 48, 60)
  const rx = between(r, 18, 23)
  const cy = -30 - ry
  return (
    trunk(5, 36, c.trunk) +
    `<ellipse cx="3" cy="${n0(cy + 3)}" rx="${n0(rx)}" ry="${n0(ry)}" fill="${c.leafShadow}"/>` +
    `<ellipse cx="-1" cy="${n0(cy - 1)}" rx="${n0(rx * 0.9)}" ry="${n0(ry * 0.95)}" fill="${c.leaf}"/>` +
    `<ellipse cx="${n0(-rx * 0.35)}" cy="${n0(cy - ry * 0.3)}" rx="${n0(rx * 0.42)}" ry="${n0(ry * 0.5)}" fill="${c.leafLight}"/>`
  )
}

const DRAW: Record<Kind, (seed: number, c: TreeColors) => string> = { round: roundTree, pine: pineTree, poplar: poplarTree }

/** The trees on one ridge at this fill (0..1), in their colors. */
export function forest(layer: Layer, fill: number, colors: TreeColors): string {
  return SPOTS.filter(s => s.layer === layer)
    .map(s => {
      const g = clamp((fill - s.start) / 0.1)
      if (g <= 0) return ''
      const grown = 1 - Math.pow(1 - g, 3) // ease out: saplings shoot up, then settle
      const scale = s.size * (0.18 + 0.82 * grown)
      const delay = (s.seed * 1.7) % 7
      return `<g transform="translate(${n0(s.x)} ${n0(s.y)}) scale(${scale.toFixed(3)})" opacity="${clamp(g * 4).toFixed(2)}"><g class="sway" style="animation-delay:-${delay.toFixed(1)}s">${DRAW[s.kind](s.seed, colors)}</g></g>`
    })
    .join('')
}

/** How many trees are standing at this fill, out of how many. */
export function treeCount(fill: number): [number, number] {
  return [SPOTS.filter(s => fill > s.start).length, SPOTS.length]
}

// ---------------------------------------------------------------------------
// The giant redwood at the heart of the forest, and the birds that come to it.

/** Where the redwood stands, and how tall it is at full size. */
const REDWOOD_X = 1180
const REDWOOD_HEIGHT = 660

export type RedwoodColors = {
  bark: string
  barkShadow: string
  barkLight: string
  needleLight: string
  needle: string
  needleShadow: string
}

/** Its base, on the middle ridge; the near ridge hides the foot of the trunk. */
function redwoodBase(): number {
  return ridgeY(RIDGES.mid, REDWOOD_X) + 34
}

/** How far grown the redwood is at this fill: a sapling early on, a giant at the end. */
function redwoodScale(fill: number): number {
  return 0.07 + 0.93 * Math.pow(clamp(fill), 0.9)
}

/** The redwood at full size, base at 0,0. */
const REDWOOD_SHAPE = (() => {
  const r = rng(9001)
  const H = REDWOOD_HEIGHT
  // Foliage in branch clumps up the top half, alternating sides so the bare
  // trunk shows between them, wide low and narrow high: a ragged, tall crown.
  const clumps: [number, number, number, number][] = [] // cx, cy, rx, ry
  const tiers = 11
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1)
    const y = -H * (0.45 + f * 0.5)
    const reach = 22 + 95 * Math.pow(1 - f, 0.9)
    const side = i % 2 === 0 ? -1 : 1
    // The main clump out on its branch, with a couple of puffs around it.
    const cx = side * reach * between(r, 0.45, 0.6)
    const size = 16 + 20 * (1 - f) + between(r, -3, 3)
    clumps.push([cx, y, size * 1.35, size])
    clumps.push([cx + side * size * between(r, 0.6, 0.9), y + between(r, 2, 8), size * 0.9, size * 0.75])
    clumps.push([cx - side * size * between(r, 0.5, 0.8), y - between(r, 6, 12), size * 0.95, size * 0.8])
    // A smaller clump hugging the trunk on the other side.
    clumps.push([-side * reach * between(r, 0.12, 0.25), y - size * between(r, 0.6, 1.0), size * 0.95, size * 0.75])
  }
  clumps.push([0, -H * 0.975, 18, 26], [0, -H * 0.93, 24, 20]) // the crown's tip
  return { clumps, H }
})()

export function redwood(fill: number, c: RedwoodColors): string {
  if (fill < 0.02) return ''
  const { clumps, H } = REDWOOD_SHAPE
  const s = redwoodScale(fill)
  const ell = (dx: number, dy: number, k: number, fillColor: string, pick = clumps) =>
    `<g fill="${fillColor}">` +
    pick.map(([x, y, rx, ry]) => `<ellipse cx="${n0(x + dx)}" cy="${n0(y + dy)}" rx="${n0(rx * k)}" ry="${n0(ry * k)}"/>`).join('') +
    '</g>'
  const lit = clumps.filter(([x]) => x < 4)
  const trunk =
    `<path d="M-34 0 Q-20 -30 -17 -80 L-8 ${-H * 0.97} L8 ${-H * 0.97} L17 -80 Q20 -30 34 0 Z" fill="${c.bark}"/>` +
    `<path d="M2 ${-H * 0.97} L8 ${-H * 0.97} L17 -80 Q20 -30 34 0 L6 0 Z" fill="${c.barkShadow}"/>` +
    `<path d="M-12 -40 L-7 ${-H * 0.8} L-4 ${-H * 0.8} L-6 -40 Z" fill="${c.barkLight}"/>`
  return (
    `<g transform="translate(${REDWOOD_X} ${n0(redwoodBase())}) scale(${s.toFixed(3)})"><g class="sway-slow">` +
    trunk +
    ell(5, 6, 1, c.needleShadow) +
    ell(-2, -3, 0.93, c.needle) +
    ell(-10, -9, 0.5, c.needleLight, lit) +
    '</g></g>'
  )
}

/**
 * Birds circling the redwood's crown once the fill passes 90%: three at
 * first, a dozen by 100%.
 */
export function birds(fill: number, color: string): string {
  if (fill <= 0.9) return ''
  const count = Math.round(3 + ((clamp(fill) - 0.9) / 0.1) * 9)
  const crownY = redwoodBase() - REDWOOD_HEIGHT * redwoodScale(fill)
  const r = rng(777)
  let out = ''
  for (let i = 0; i < 12; i++) {
    const rx = between(r, 0.7, 1.4) // orbit size
    const dy = between(r, -90, 10)
    const size = between(r, 1.3, 2)
    const secs = between(r, 16, 26)
    const flap = between(r, 0.8, 1.1)
    if (i >= count) continue
    out +=
      `<g transform="translate(${REDWOOD_X} ${n0(crownY + dy)}) scale(${rx.toFixed(2)} ${(rx * 0.6).toFixed(2)})">` +
      `<g class="orbit" style="animation-duration:${secs.toFixed(1)}s;animation-delay:-${((i * 5.3) % secs).toFixed(1)}s">` +
      `<g transform="scale(${(size / rx).toFixed(2)} ${(size / (rx * 0.6)).toFixed(2)})">` +
      `<path class="flap" style="animation-duration:${flap.toFixed(2)}s" d="M-11 0 Q-5 -7 0 0 Q5 -7 11 0" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
      '</g></g></g>'
  }
  return out
}
