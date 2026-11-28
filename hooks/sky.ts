// Draws the sky as one SVG string.
// usage (0-100): where the sun is, from dawn on the left to set on the right.
// context (0-100): how much forest has grown on the hills, from bare to deep woods.

import { birds, forest, redwood, ridge, RIDGES, treeCount } from './trees'
import type { RedwoodColors, TreeColors } from './trees'

type Stop = [number, string]

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
}

export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  return rgbToHex([0, 1, 2].map(i => x[i] + (y[i] - x[i]) * t) as [number, number, number])
}

function ramp(stops: Stop[], t: number): string {
  if (t <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i]
    const [t0, c0] = stops[i - 1]
    if (t <= t1) return mix(c0, c1, (t - t0) / (t1 - t0))
  }
  return stops[stops.length - 1][1]
}

// Sky gradient keyframes: top of the sky, middle, horizon.
// Warm colors live only at the two ends (dawn below 12%, sunset above 85%);
// everything between is a clear daytime blue.
const SKY_TOP: Stop[] = [[0, '#2a2f63'], [0.1, '#3f68b8'], [0.2, '#2a7be0'], [0.5, '#1c6fdc'], [0.78, '#2b74cf'], [0.88, '#45589a'], [0.95, '#35295e'], [1, '#0e1330']]
const SKY_MID: Stop[] = [[0, '#8a5a86'], [0.1, '#a9bde0'], [0.2, '#62a9f0'], [0.5, '#4fa2f2'], [0.78, '#73b0e6'], [0.88, '#c79a8c'], [0.95, '#ae4f6a'], [1, '#2c2550']]
const SKY_LOW: Stop[] = [[0, '#f59a6a'], [0.1, '#ffd9b4'], [0.2, '#d4ecfc'], [0.5, '#c2e3fc'], [0.78, '#dcecf3'], [0.88, '#f6c27a'], [0.95, '#f5733c'], [1, '#6a3a5a']]
const SUN: Stop[] = [[0, '#ff8a4c'], [0.15, '#ffe6b0'], [0.5, '#fffbea'], [0.82, '#ffe3a0'], [0.93, '#ff7a40'], [1, '#d8442a']]

// Fixed star field for dusk.
const STARS: [number, number, number][] = Array.from({ length: 40 }, (_, i) => {
  const x = (i * 397 + 113) % 1600
  const y = (i * 173 + 41) % 520
  const r = 0.8 + ((i * 7) % 3) * 0.5
  return [x, y, r]
})

export function drawSky(usage: number, context: number): string {
  const t = clamp(usage / 100)
  const c = clamp(context / 100)
  // Unique ids per state, so an old sky still on screen never lends its gradients to a new one.
  const k = `s${Math.round(usage * 10)}c${Math.round(context * 10)}`

  const top = ramp(SKY_TOP, t)
  const mid = ramp(SKY_MID, t)
  const low = ramp(SKY_LOW, t)
  const sun = ramp(SUN, t)

  const sTop = top
  const sMid = mid
  const sLow = low

  // The sun's arc: rises bottom-left, peaks top-centre, sets bottom-right.
  const a = Math.PI * (0.03 + 1.02 * t)
  const sx = 800 - 720 * Math.cos(a)
  const sy = 930 - 760 * Math.sin(a)

  // Hills: grassy greens by day that fade into the haze with distance, and
  // dusky silhouettes at dawn and dusk.
  const dayLight = clamp(Math.min((t - 0.02) / 0.14, (0.98 - t) / 0.14))
  const dusk = '#1d1a30'
  const grass = (hex: string, haze: number) => mix(mix(mix(hex, sLow, 0.15), sMid, haze), dusk, (1 - dayLight) * 0.72)
  const hillFar = grass('#8fbf7a', 0.5)
  const hillMid = grass('#6fae52', 0.22)
  const hillNear = grass('#4f9440', 0)
  const haze = sLow

  // Trees: bright greens by day, warmed at dawn and sunset, and toward
  // silhouettes at dusk. Further ridges fade into the haze.
  const lightTint = (hex: string) => mix(mix(hex, sLow, 0.18), dusk, (1 - dayLight) * 0.7)
  const base: TreeColors = {
    leafLight: lightTint('#a6d65e'),
    leaf: lightTint('#5fa83e'),
    leafShadow: lightTint('#2f6e36'),
    pineLight: lightTint('#5fae6c'),
    pine: lightTint('#2f7a4c'),
    pineShadow: lightTint('#1c5236'),
    trunk: lightTint('#7a5236'),
  }
  const hazed = (into: string, by: number): TreeColors =>
    Object.fromEntries(Object.entries(base).map(([key, v]) => [key, mix(v, into, by)])) as TreeColors
  const treesFar = forest('far', c, hazed(mix(haze, sMid, 0.4), 0.45))
  const treesMid = forest('mid', c, hazed(mix(haze, sMid, 0.4), 0.18))
  const treesNear = forest('near', c, base)
  const giant: RedwoodColors = {
    bark: lightTint('#a3502f'),
    barkShadow: lightTint('#6f3020'),
    barkLight: lightTint('#c87650'),
    needleLight: lightTint('#5f9c54'),
    needle: lightTint('#2f6a3c'),
    needleShadow: lightTint('#1b4a2c'),
  }
  const tallTree = redwood(c, giant)
  const flock = birds(c, mix('#2a2838', sLow, 0.15))

  const starsOpacity = clamp((t - 0.85) / 0.15)
  const stars = starsOpacity > 0.01
    ? `<g opacity="${starsOpacity.toFixed(2)}">${STARS.map(([x, y, r], i) => `<circle class="twinkle" style="animation-delay:-${i % 7}s" cx="${x}" cy="${y}" r="${r}" fill="#fff8e8"/>`).join('')}</g>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky-${k}" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${sTop}"/><stop offset="0.5" stop-color="${sMid}"/><stop offset="0.9" stop-color="${sLow}"/>
</linearGradient>
<radialGradient id="glow-${k}"><stop offset="0" stop-color="${sun}" stop-opacity="0.65"/><stop offset="0.4" stop-color="${sun}" stop-opacity="0.2"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient>
<linearGradient id="haze-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sLow}" stop-opacity="0"/><stop offset="1" stop-color="${sLow}" stop-opacity="0.5"/></linearGradient>
</defs>
<style>
.sway-slow { transform-box: fill-box; transform-origin: 50% 100%; animation: sway-slow 14s ease-in-out infinite alternate; }
.orbit { animation: orbit 20s linear infinite; }
.flap { transform-box: fill-box; transform-origin: 50% 100%; animation: flap 1s ease-in-out infinite alternate; }
.sway { transform-box: fill-box; transform-origin: 50% 100%; animation: sway 9s ease-in-out infinite alternate; }
.twinkle { animation: twinkle 6s ease-in-out infinite alternate; }
.halo { transform-box: fill-box; transform-origin: center; animation: breathe 12s ease-in-out infinite alternate; }
@keyframes sway-slow { from { transform: rotate(-0.5deg); } to { transform: rotate(0.5deg); } }
@keyframes orbit { 0.0% { transform: translate(-170px, -0px); } 8.3% { transform: translate(-147px, -30px); } 16.7% { transform: translate(-85px, -52px); } 25.0% { transform: translate(-0px, -60px); } 33.3% { transform: translate(85px, -52px); } 41.7% { transform: translate(147px, -30px); } 50.0% { transform: translate(170px, -0px); } 58.3% { transform: translate(147px, 30px); } 66.7% { transform: translate(85px, 52px); } 75.0% { transform: translate(0px, 60px); } 83.3% { transform: translate(-85px, 52px); } 91.7% { transform: translate(-147px, 30px); } 100.0% { transform: translate(-170px, 0px); } }
@keyframes flap { from { transform: scaleY(1); } to { transform: scaleY(0.35); } }
@keyframes sway { from { transform: rotate(-1.2deg); } to { transform: rotate(1.2deg); } }
@keyframes twinkle { from { opacity: 1; } to { opacity: 0.5; } }
@keyframes breathe { from { transform: scale(1); } to { transform: scale(1.06); } }
</style>
<rect width="1600" height="1000" fill="url(#sky-${k})"/>
${stars}
<g>
<circle class="halo" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="300" fill="url(#glow-${k})"/>
<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="48" fill="${sun}"/>
</g>
<path d="${ridge(RIDGES.far)}" fill="${hillFar}"/>
${treesFar}
<rect y="800" width="1600" height="110" fill="url(#haze-${k})"/>
<path d="${ridge(RIDGES.mid)}" fill="${hillMid}"/>
${treesMid}
${tallTree}
<path d="${ridge(RIDGES.near)}" fill="${hillNear}"/>
${treesNear}
${flock}
</svg>`
}

export function describe(usage: number, context: number): string {
  const time = usage < 10 ? 'Dawn' : usage < 35 ? 'Morning' : usage < 65 ? 'Midday' : usage < 85 ? 'Afternoon' : usage < 100 ? 'Sunset' : 'Dusk'
  const [standing, all] = treeCount(context / 100)
  const land = standing === 0 ? 'bare hills' : context < 25 ? 'a few saplings' : context < 50 ? 'young woods' : context < 75 ? 'a growing forest' : context < 90 ? 'thick forest' : 'deep, overgrown forest'
  const giant = context < 30 ? 'a young redwood' : context < 70 ? 'a tall redwood' : 'a towering redwood'
  const flock = context > 90 ? ', birds circling overhead' : ''
  return `${time}, ${land} around ${giant} (${standing} of ${all} trees)${flock}`
}
