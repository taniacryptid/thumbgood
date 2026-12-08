/**
 * Brand gradients.
 *
 * The presets are three-color trios of palette slots (see brand.config.ts)
 * with their shader settings, in presetParts below. They're the "approved"
 * trios: Shuffle only picks from them, and the editor shows an on-brand note
 * when a gradient's colors are one of them. Change or add trios to match your
 * brand. Every setting can be edited in the app. Gradients render with one
 * shared WebGL context and still frames are cached; a Canvas 2D
 * approximation is used when WebGL isn't available.
 */

import {
  PALETTE as P,
  PALETTE_NAMES,
  TEXT_DARK,
  getBrand,
  onBrandChange,
  type PaletteColor,
} from './brand'

export type GradientMode = 'linear' | 'radial' | 'mesh' | 'flow' | 'wave'

export interface GradientSpec {
  mode: GradientMode
  colors: [string, string, string]
  stops: [number, number, number]
  angle: number
  center: [number, number]
  sizeX: number
  sizeY: number
  amp: number
  freq: number
  warp: number
  warpScale: number
  grain: number
  motion: number
  /** Animation loop length in seconds, for the preview and video export. */
  loop: number
  seed: number
  points: [[number, number], [number, number]]
  radii: [number, number]
  /**
   * Cassette-tape stripes drawn over the gradient, in the kit's bright
   * colors: 0 none, 1 a diagonal bundle from the bottom-right corner, 2 a
   * band along the bottom edge, 3 a strip down the right edge.
   */
  tape: number
  /** Tilt added to the stripes' usual angle, in degrees (−45 to 45). */
  tapeAngle: number
  /** Stripe thickness, as a multiple of the usual (0.4 to 2). */
  tapeSize: number
  /** Slides the stripes across their direction: 0.5 is the usual spot. */
  tapeAt: number
}

export const TAPE_STYLES = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Corner' },
  { value: 2, label: 'Bottom' },
  { value: 3, label: 'Side' },
] as const

const base = (pal: Record<PaletteColor, string> = P): GradientSpec => ({
  mode: 'linear',
  colors: [pal.black, pal.black, pal.black],
  stops: [0, 0.5, 1],
  angle: 0,
  center: [0.5, 0.5],
  sizeX: 0.5,
  sizeY: 0.42,
  amp: 0.1,
  freq: 1,
  warp: 0.07,
  warpScale: 1.6,
  grain: 0.09,
  motion: 0.6,
  loop: 8,
  seed: 3,
  points: [
    [0.2, 0.2],
    [0.8, 0.7],
  ],
  radii: [0.4, 0.4],
  tape: 0,
  tapeAngle: 0,
  tapeSize: 1,
  tapeAt: 0.5,
})

/**
 * Settings for flat, poster-style looks: no warp, light grain and gentle
 * motion. When a preset's three stops sit together, the shader draws a hard
 * edge between the first and last color instead of a blend.
 */
const HARD: Partial<GradientSpec> = { warp: 0, grain: 0.03, motion: 0.4 }

const edge = (at: number): [number, number, number] => [at, at, at]

/**
 * Seven presets, kept simple: mostly the dark and deep slots so light text
 * and the accent headline stand out. They're built from a palette's slots,
 * so every brand kit gets its own versions. Kits with a light ground get
 * the light set below instead.
 */
const presetParts = (
  P: Record<PaletteColor, string>,
  ground: 'dark' | 'light' | 'neon',
): Partial<GradientSpec>[] => {
  const flat = (c: PaletteColor): Partial<GradientSpec> => ({
    ...HARD,
    mode: 'linear',
    colors: [P[c], P[c], P[c]],
    stops: [0, 0.5, 1],
    motion: 0,
  })
  return ground === 'light'
    ? lightParts(P, flat)
    : ground === 'neon'
      ? neonParts(P, flat)
      : darkParts(P, flat)
}

/**
 * The light set, in the same order as the dark one (so switching between a
 * dark and a light kit keeps the same preset): paper-colored grounds with
 * dark text and the accent headline.
 */
const lightParts = (
  P: Record<PaletteColor, string>,
  flat: (c: PaletteColor) => Partial<GradientSpec>,
): Partial<GradientSpec>[] => [
  // 1 (the default): cream paper, warmer toward kraft at the edges, with
  // a diagonal bundle of tape stripes out of the bottom-right corner.
  {
    mode: 'radial',
    colors: [P.white, P.white, P.mist],
    stops: [0, 0.55, 1.25],
    center: [0.4, 0.4],
    sizeX: 0.9,
    sizeY: 0.9,
    warp: 0.03,
    grain: 0.05,
    motion: 0.2,
    tape: 1,
  },
  // 2: flat cream with a tape band along the bottom edge, like a label.
  { ...flat('white'), tape: 2 },
  // 3: flat kraft with a tape strip down the right edge.
  { ...flat('mist'), tape: 3 },
  // 4: cream aging into kraft, plain.
  {
    mode: 'linear',
    colors: [P.white, P.white, P.mist],
    stops: [0, 0.45, 1],
    angle: 20,
    warp: 0.05,
    grain: 0.05,
    motion: 0.2,
  },
  // 5: cream with a hard stamp-red band, tilted like a cassette label.
  {
    ...HARD,
    mode: 'linear',
    colors: [P.white, P.white, P.red],
    stops: edge(0.86),
    angle: 8,
    grain: 0.04,
  },
  // 6: a flat sunset-orange sleeve, for brown text.
  flat('orange'),
  // 7: kraft paper with sakura-pink and mustard petal blobs in the corners.
  {
    mode: 'mesh',
    colors: [P.mist, P.lilac, P.gold],
    points: [
      [0.9, 0.88],
      [0.04, 0.06],
    ],
    radii: [0.2, 0.16],
    warp: 0.03,
    grain: 0.05,
    motion: 0.2,
  },
]

/**
 * The neon set, in the same order again: a night-black screen lit by the
 * bright accents, like an arcade cabinet. Neon kits also draw every
 * background 8-bit (see pixelate).
 */
const neonParts = (
  P: Record<PaletteColor, string>,
  flat: (c: PaletteColor) => Partial<GradientSpec>,
): Partial<GradientSpec>[] => [
  // 1 (the default): a synth sunset, black into grape and hot pink at the
  // horizon.
  {
    mode: 'linear',
    colors: [P.black, P.purple, P.lilac],
    stops: [0.25, 0.78, 1.08],
    angle: 180,
    grain: 0.16,
  },
  // 2: night black with a tilted hard accent stripe along the bottom.
  {
    ...HARD,
    mode: 'linear',
    colors: [P.black, P.black, P.red],
    stops: edge(0.9),
    angle: 10,
    grain: 0.08,
  },
  // 3: black with a mustard band tilted the other way.
  {
    ...HARD,
    mode: 'linear',
    colors: [P.black, P.black, P.gold],
    stops: edge(0.84),
    angle: 348,
    grain: 0.08,
  },
  // 4: black, lit by a channel red glow (Arcade keeps it in `lime`, since
  // its accent is green) and a teal glow, like the site's channels.
  {
    mode: 'mesh',
    colors: [P.black, P.lime, P.turquoise],
    points: [
      [0.82, 0.7],
      [0.1, 0.05],
    ],
    radii: [0.34, 0.3],
    grain: 0.16,
  },
  // 5: teal into accent (power-up green) waves over black, like a screen
  // saver.
  {
    mode: 'wave',
    colors: [P.black, P.turquoise, P.red],
    stops: [0.2, 0.62, 1],
    amp: 0.06,
    freq: 4,
    grain: 0.14,
  },
  // 6: flat cabinet black.
  flat('ink'),
  // 7: an accent (power-up green) glow on black.
  {
    mode: 'radial',
    colors: [P.red, P.ink, P.black],
    stops: [0.02, 0.5, 1.1],
    center: [0.72, 0.4],
    sizeX: 0.7,
    sizeY: 0.7,
    grain: 0.16,
  },
]

const darkParts = (
  P: Record<PaletteColor, string>,
  flat: (c: PaletteColor) => Partial<GradientSpec>,
): Partial<GradientSpec>[] => [
  // 1: night black with a red glow behind the speakers, navy below.
  {
    mode: 'mesh',
    colors: [P.black, P.red, P.ink],
    points: [
      [0.8, 0.64],
      [0.05, 1],
    ],
    radii: [0.3, 0.5],
  },
  // 2–3: flat night black and flat midnight navy.
  flat('black'),
  flat('ink'),
  // 4: night black fading diagonally into deep blue.
  {
    mode: 'linear',
    colors: [P.black, P.ink, P.teal],
    stops: [0.12, 0.5, 1.05],
    angle: 160,
  },
  // 5: midnight navy with a hard poster red band along the bottom, tilted.
  {
    ...HARD,
    mode: 'linear',
    colors: [P.ink, P.ink, P.red],
    stops: edge(0.87),
    angle: 6,
  },
  // 6: flat poster red, for white text.
  flat('red'),
  // 7: an aviator blue glow on night black, like the sunglasses.
  {
    mode: 'radial',
    colors: [P.cobalt, P.teal, P.black],
    stops: [0.1, 0.55, 1.15],
    center: [0.7, 0.35],
    sizeX: 0.8,
    sizeY: 0.8,
  },
]

/** The presets a kit gets, with every setting filled in. */
export const presetsFor = (kit: {
  palette: Record<PaletteColor, string>
  ground: 'dark' | 'light' | 'neon'
}): GradientSpec[] =>
  presetParts(kit.palette, kit.ground).map((p, i) => ({
    ...base(kit.palette),
    ...p,
    seed: 3 + i * 1.7,
  }))

/** The brand gradient presets, numbered from 1 in the picker. */
export let GRADIENT_PRESETS: GradientSpec[] = []

/** Preset 1: night black with a red glow behind the speakers. */
export const DEFAULT_GRADIENT = 0

export const TAU = Math.PI * 2

export function clampGradientIndex(v: unknown) {
  return typeof v === 'number' && Number.isInteger(v)
    ? Math.max(0, Math.min(GRADIENT_PRESETS.length - 1, v))
    : DEFAULT_GRADIENT
}

/** A fresh copy of a preset, safe to edit. */
export const presetSpec = (i: number): GradientSpec =>
  structuredClone(GRADIENT_PRESETS[clampGradientIndex(i)])

export const GRADIENT_MODES: { value: GradientMode; label: string }[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'radial', label: 'Radial' },
  { value: 'mesh', label: 'Mesh' },
  { value: 'flow', label: 'Flow' },
  { value: 'wave', label: 'Wave' },
]

export const modeLabel = (m: GradientMode) =>
  GRADIENT_MODES.find((x) => x.value === m)?.label ?? m

/** The 18 colors of the palette, in slot order. */
export let PALETTE_SWATCHES: {
  key: PaletteColor
  hex: string
  name: string
}[] = []

/** The palette name of a color, or "Custom" for a hex value outside it. */
export function colorName(hex: string) {
  const c = PALETTE_SWATCHES.find((p) => p.hex === hex.toLowerCase())
  return c ? c.name : 'Custom'
}

/**
 * Reads a color as the generator does: hex (`#065eff`, `065eff`, `#06f`) or
 * a palette key or name (`red`, `Poster red`). Returns lowercase #rrggbb.
 */
export function normalizeColor(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim().toLowerCase()
  const named = PALETTE_SWATCHES.find(
    (p) => p.key === s || p.name.toLowerCase() === s,
  )
  if (named) return named.hex
  const h = s.replace(/^#/, '')
  if (/^[0-9a-f]{6}$/.test(h)) return `#${h}`
  if (/^[0-9a-f]{3}$/.test(h)) return `#${[...h].map((c) => c + c).join('')}`
  return null
}

/** For example "2 · Night black, Poster red and Midnight navy (mesh)". */
export function describeGradient(i: number) {
  return `${i + 1} · ${describeSpec(GRADIENT_PRESETS[i])}`
}

/** True when the stops sit together, so the shader draws a hard edge. */
export const isHardEdge = (g: GradientSpec) =>
  g.mode !== 'mesh' && g.stops[2] - g.stops[0] < 0.02

/**
 * For example "Night black, Poster red and Midnight navy (mesh)", "Night black
 * (flat)" or "Midnight navy and Poster red (hard linear)".
 */
export function describeSpec(g: GradientSpec) {
  const shown = isHardEdge(g) ? [g.colors[0], g.colors[2]] : g.colors
  const names = shown.map(colorName)
  const unique = names.filter((n, i) => names.indexOf(n) === i)
  if (unique.length === 1) return `${unique[0]} (flat)`
  const list = `${unique.slice(0, -1).join(', ')} and ${unique[unique.length - 1]}`
  return `${list} (${isHardEdge(g) ? 'hard ' : ''}${g.mode})`
}

/* ---------- Staying on brand ---------- */

const trioKey = (colors: readonly string[]) =>
  [...colors]
    .map((c) => c.toLowerCase())
    .sort()
    .join('|')

/**
 * The approved color combinations: the trios of the presets in the brand
 * guidelines. A gradient is on brand when its colors are one of these, in any
 * order. Mode, stops and texture are free.
 */
export let APPROVED_TRIOS: [string, string, string][] = []

let APPROVED = new Set<string>()

export const isOnBrand = (colors: readonly string[]) =>
  APPROVED.has(trioKey(colors))

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pickOne = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]

/**
 * A random gradient, like the generator's Shuffle button, but only with the
 * approved color trios so the result stays on brand.
 */
export function shuffleGradient(loop = 8): GradientSpec {
  // Usually a soft gradient; sometimes a hard-edged poster shape.
  if (Math.random() < 0.25) return shuffleHard(loop)
  const mode = pickOne<GradientMode>([
    'linear',
    'linear',
    'radial',
    'radial',
    'mesh',
    'mesh',
    'flow',
    'wave',
  ])
  const cols = [...pickOne(APPROVED_TRIOS)]
  for (let i = cols.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cols[i], cols[j]] = [cols[j], cols[i]]
  }
  // Mesh glows read best on a dark base, so usually start from the darkest.
  if (mode === 'mesh' && Math.random() < 0.6) {
    cols.sort((a, b) => relLum(a) - relLum(b))
  }
  const span = mode === 'radial' ? 1.25 : 1
  const s0 = rnd(-0.05, 0.2)
  const s2 = rnd(0.75, 1) * span
  return {
    ...base(),
    mode,
    colors: cols as [string, string, string],
    stops: [s0, s0 + (s2 - s0) * rnd(0.3, 0.7), s2],
    angle: pickOne([
      0,
      0,
      0,
      45,
      -45,
      60,
      -60,
      90,
      180,
      Math.round(rnd(-180, 180)),
    ]),
    center: [rnd(0.2, 0.8), rnd(0.2, 0.8)],
    sizeX: rnd(0.4, 0.8),
    sizeY: rnd(0.35, 0.7),
    amp: mode === 'wave' ? rnd(0.03, 0.08) : rnd(0.06, 0.2),
    freq: mode === 'wave' ? Math.round(rnd(3, 9)) : rnd(0.6, 1.6),
    warp: rnd(0.03, 0.14),
    warpScale: rnd(1, 2.6),
    grain: rnd(0.04, 0.1),
    motion: rnd(0.4, 1),
    loop,
    points: [
      [rnd(-0.05, 1.05), rnd(-0.05, 1.05)],
      [rnd(-0.05, 1.05), rnd(-0.05, 1.05)],
    ],
    radii: [rnd(0.3, 0.6), rnd(0.25, 0.55)],
    seed: rnd(0, 100),
  }
}

/**
 * A hard-edged shape from an approved trio: the two colors with the most
 * contrast meet at one crisp edge (the third only touches the edge line).
 */
function shuffleHard(loop: number): GradientSpec {
  const trio = [...pickOne(APPROVED_TRIOS)]
  const [lo, mid, hi] = [...trio].sort((a, b) => relLum(a) - relLum(b))
  const cols: [string, string, string] =
    Math.random() < 0.5 ? [lo, mid, hi] : [hi, mid, lo]
  const mode = pickOne<GradientMode>([
    'linear',
    'linear',
    'linear',
    'radial',
    'radial',
    'wave',
    'flow',
  ])
  const at = mode === 'radial' ? 1 : rnd(0.55, 0.85)
  const corner = pickOne<[number, number]>([
    [1, 0],
    [0, 1],
    [1, 1],
    [rnd(0.6, 0.85), rnd(0.25, 0.6)],
  ])
  const r = rnd(0.22, 0.38)
  return {
    ...base(),
    ...HARD,
    mode,
    colors: cols,
    stops: edge(at),
    angle: pickOne([0, 0, 90, -90, 135, -135, 150, 180]),
    center: corner,
    sizeX: r,
    sizeY: r * 1.75,
    amp: mode === 'wave' ? rnd(0.03, 0.06) : rnd(0.05, 0.1),
    freq: mode === 'wave' ? Math.round(rnd(5, 10)) : rnd(0.8, 1.4),
    loop,
    seed: rnd(0, 100),
  }
}

/* ---------- Reading saved and imported settings ---------- */

const MODES = GRADIENT_MODES.map((m) => m.value)

const num = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.max(lo, Math.min(hi, v))
    : d

function pair(
  v: unknown,
  lo: number,
  hi: number,
  d: [number, number],
): [number, number] {
  return Array.isArray(v) && v.length >= 2
    ? [num(v[0], lo, hi, d[0]), num(v[1], lo, hi, d[1])]
    : [...d]
}

/**
 * A gradient from saved or imported settings (for example the generator's
 * Preset JSON). Missing or invalid fields come from `base`. Returns null when
 * `v` isn't an object.
 */
export function sanitizeSpec(
  v: unknown,
  base: GradientSpec = GRADIENT_PRESETS[DEFAULT_GRADIENT],
): GradientSpec | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const colors = Array.isArray(o.colors) ? o.colors : []
  const stops = Array.isArray(o.stops) ? o.stops : []
  const points = Array.isArray(o.points) ? o.points : []
  return {
    mode: MODES.includes(o.mode as GradientMode)
      ? (o.mode as GradientMode)
      : base.mode,
    colors: [0, 1, 2].map(
      (i) => normalizeColor(colors[i]) ?? base.colors[i],
    ) as GradientSpec['colors'],
    stops: [0, 1, 2].map((i) =>
      num(stops[i], -1, 2, base.stops[i]),
    ) as GradientSpec['stops'],
    angle: num(o.angle, -360, 360, base.angle),
    center: pair(o.center, -0.5, 1.5, base.center),
    sizeX: num(o.sizeX, 0.05, 3, base.sizeX),
    sizeY: num(o.sizeY, 0.05, 3, base.sizeY),
    amp: num(o.amp, 0, 1, base.amp),
    freq: num(o.freq, 0.1, 20, base.freq),
    warp: num(o.warp, 0, 1, base.warp),
    warpScale: num(o.warpScale, 0.1, 10, base.warpScale),
    grain: num(o.grain, 0, 0.5, base.grain),
    motion: num(o.motion, 0, 3, base.motion),
    loop: num(o.loop, 1, 60, base.loop),
    seed: num(o.seed, -1e4, 1e4, base.seed),
    points: [
      pair(points[0], -0.5, 1.5, base.points[0]),
      pair(points[1], -0.5, 1.5, base.points[1]),
    ],
    radii: pair(o.radii, 0.01, 2, base.radii),
    tape: Math.round(num(o.tape, 0, 3, 0)),
    tapeAngle: num(o.tapeAngle, -45, 45, 0),
    tapeSize: num(o.tapeSize, 0.4, 2, 1),
    tapeAt: num(o.tapeAt, 0, 1, 0.5),
  }
}

/** True when two gradients draw the same (the loop length doesn't change the look). */
export const sameGradient = (a: GradientSpec, b: GradientSpec) =>
  specKey(a) === specKey(b)

const specKey = (g: GradientSpec) => JSON.stringify({ ...g, loop: 0 })

/** Which preset a gradient is, or -1 once it has been edited. */
export const matchPreset = (g: GradientSpec) =>
  GRADIENT_PRESETS.findIndex((p) => sameGradient(p, g))

/* ---------- WebGL renderer (the gradient generator's shader) ---------- */

const MODE_INDEX: Record<GradientMode, number> = {
  linear: 0,
  radial: 1,
  mesh: 2,
  flow: 3,
  wave: 4,
}

/**
 * A soft rounded panel mixed into the gradient behind the text, the
 * generator's "Backing". `rect` is [left, top, right, bottom] in 0–1.
 */
export interface Scrim {
  rect: [number, number, number, number]
  color: string
  a: number
}

export const GRADIENT_VERTEX_SHADER =
  'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
export const GRADIENT_FRAGMENT_SHADER = `precision highp float;
uniform vec2 uRes;uniform float uT;uniform float uCycles;uniform int uMode;
uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uStops;
uniform float uAngle;uniform vec2 uCenter;uniform vec2 uSize;
uniform float uAmp;uniform float uFreq;uniform float uWarp;uniform float uWarpScale;
uniform float uGrain;uniform float uMotion;uniform vec2 uSeed;uniform float uGrainPx;
uniform vec2 uP1;uniform vec2 uP2;uniform vec2 uPR;
uniform vec4 uScrim;uniform vec3 uScrimCol;uniform float uScrimA;
float h12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 h22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
float vn(vec2 p){vec2 i=floor(p);vec2 f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(h12(i),h12(i+vec2(1.,0.)),u.x),mix(h12(i+vec2(0.,1.)),h12(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.;float a=.5;mat2 r=mat2(1.6,1.2,-1.2,1.6);
 for(int i=0;i<4;i++){v+=a*vn(p);p=r*p+vec2(3.1,1.7);a*=.5;}return v;}
vec3 ramp(float f){vec3 c=uC0;
 c=mix(c,uC1,smoothstep(uStops.x,uStops.y,f));
 c=mix(c,uC2,smoothstep(uStops.y,uStops.z,f));return c;}
vec3 ok2lin(vec3 c){float l_=c.x+.3963377774*c.y+.2158037573*c.z;float m_=c.x-.1055613458*c.y-.0638541728*c.z;float s_=c.x-.0894841775*c.y-1.291485548*c.z;
 float l=l_*l_*l_;float m=m_*m_*m_;float s=s_*s_*s_;
 return vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s);}
float l2s(float c){c=clamp(c,0.,1.);return c<=.0031308?12.92*c:1.055*pow(c,1./2.4)-.055;}
float glow(vec2 q,vec2 p,float r){float d=length(q-p)/max(r,.01);return exp(-d*d*2.);}
void main(){
 vec2 fc=gl_FragCoord.xy;
 vec2 uv0=vec2(fc.x/uRes.x,1.-fc.y/uRes.y);
 float m=min(uRes.x,uRes.y);vec2 asp=uRes/m;
 vec2 orb=vec2(cos(uT),sin(uT));
 vec2 wp=uv0*asp*uWarpScale+uSeed+orb*.35*uMotion;
 vec2 w=vec2(fbm(wp),fbm(wp+vec2(5.2,1.3)))-.5;
 vec2 uv=uv0+w*uWarp*2.;
 vec2 gc=floor(fc/uGrainPx);
 uv+=(h22(gc)-.5)*uGrain;
 vec2 q=(uv-.5)*asp;
 vec2 dir=vec2(sin(uAngle),cos(uAngle));
 float ext=abs(dir.x)*asp.x+abs(dir.y)*asp.y;
 vec3 col;
 if(uMode==0){col=ramp(dot(q,dir)/ext+.5+sin(uT)*.04*uMotion);}
 else if(uMode==1){vec2 cc=(uCenter-.5)*asp+orb*.04*uMotion;float br=1.+.06*uMotion*sin(uT);
  col=ramp(length((q-cc)/(uSize*asp*br)));}
 else if(uMode==2){col=uC0;
  vec2 p1=(uP1-.5)*asp+.07*uMotion*vec2(cos(uT),sin(uT));
  vec2 p2=(uP2-.5)*asp+.07*uMotion*vec2(cos(uT+2.1),sin(1.-uT));
  col=mix(col,uC1,glow(q,p1,uPR.x));col=mix(col,uC2,glow(q,p2,uPR.y));}
 else{vec2 pp=vec2(dir.y,-dir.x);float x=dot(q,pp);float y=dot(q,dir)/ext+.5;float wv;
  if(uMode==3){wv=sin(x*uFreq*3.14159265+uT*uCycles);}
  else{wv=(abs(fract(x*uFreq+uT*uCycles/6.28318531)-.5)*2.-.5)*2.;}
  col=ramp(y+uAmp*wv);}
 if(uScrimA>0.){vec2 c=(uScrim.xy+uScrim.zw)*.5;vec2 hs=(uScrim.zw-uScrim.xy)*.5;
  vec2 d=abs((uv0-c)*asp)-hs*asp;float sd=length(max(d,0.))+min(max(d.x,d.y),0.);
  col=mix(col,uScrimCol,uScrimA*(1.-smoothstep(-.06,.14,sd)));}
 vec3 lin=ok2lin(col);
 vec3 s=vec3(l2s(lin.r),l2s(lin.g),l2s(lin.b));
 s+=(h12(gc+71.3)-.5)*uGrain*.35;
 gl_FragColor=vec4(clamp(s,0.,1.),1.);
}`

const UNIFORMS = [
  'uRes',
  'uT',
  'uCycles',
  'uMode',
  'uC0',
  'uC1',
  'uC2',
  'uStops',
  'uAngle',
  'uCenter',
  'uSize',
  'uAmp',
  'uFreq',
  'uWarp',
  'uWarpScale',
  'uGrain',
  'uMotion',
  'uSeed',
  'uGrainPx',
  'uP1',
  'uP2',
  'uPR',
  'uScrim',
  'uScrimCol',
  'uScrimA',
] as const

type UniformName = (typeof UNIFORMS)[number]

interface GlRenderer {
  canvas: HTMLCanvasElement
  gl: WebGLRenderingContext
  u: Record<UniformName, WebGLUniformLocation | null>
}

function srgbToLinear(c: number) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

/** Hex to OKLab, which the shader mixes in. */
function toOklab(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) =>
    srgbToLinear(parseInt(h.slice(i, i + 2), 16) / 255),
  )
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

// null: not tried yet. false: WebGL isn't available.
let renderer: GlRenderer | null | false = null

function getRenderer(): GlRenderer | null {
  if (renderer && !renderer.gl.isContextLost()) return renderer
  if (renderer === false) return null
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl', {
      preserveDrawingBuffer: true,
      antialias: false,
      alpha: false,
    })
    if (!gl) throw new Error('WebGL is not available.')
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh) ?? 'Shader failed to compile.')
      }
      return sh
    }
    const prog = gl.createProgram()
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, GRADIENT_VERTEX_SHADER))
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, GRADIENT_FRAGMENT_SHADER))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Shader failed to link.')
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    )
    const a = gl.getAttribLocation(prog, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    const u = Object.fromEntries(
      UNIFORMS.map((n) => [n, gl.getUniformLocation(prog, n)]),
    ) as GlRenderer['u']
    renderer = { canvas, gl, u }
    return renderer
  } catch {
    renderer = false
    return null
  }
}

function drawWithGl(
  r: GlRenderer,
  g: GradientSpec,
  w: number,
  h: number,
  t: number,
  scrim: Scrim | null,
) {
  const { gl, u, canvas } = r
  // Very large previews are drawn at the GPU's limit and scaled up.
  const max = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array
  const k = Math.min(1, max[0] / w, max[1] / h)
  const W = Math.max(1, Math.floor(w * k))
  const H = Math.max(1, Math.floor(h * k))
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W
    canvas.height = H
  }
  gl.viewport(0, 0, W, H)
  gl.uniform2f(u.uRes, W, H)
  gl.uniform1f(u.uT, t)
  gl.uniform1f(u.uCycles, Math.round(g.motion * 2))
  gl.uniform1i(u.uMode, MODE_INDEX[g.mode])
  gl.uniform3fv(u.uC0, toOklab(g.colors[0]))
  gl.uniform3fv(u.uC1, toOklab(g.colors[1]))
  gl.uniform3fv(u.uC2, toOklab(g.colors[2]))
  const st = [...g.stops]
  for (let i = 1; i < 3; i++) st[i] = Math.max(st[i], st[i - 1] + 0.002)
  gl.uniform3fv(u.uStops, st)
  gl.uniform1f(u.uAngle, (g.angle * Math.PI) / 180)
  gl.uniform2f(u.uCenter, g.center[0], g.center[1])
  gl.uniform2f(u.uSize, g.sizeX, g.sizeY)
  gl.uniform1f(u.uAmp, g.amp)
  gl.uniform1f(u.uFreq, g.freq)
  gl.uniform1f(u.uWarp, g.warp)
  gl.uniform1f(u.uWarpScale, g.warpScale)
  gl.uniform1f(u.uGrain, g.grain)
  gl.uniform1f(u.uMotion, g.motion)
  gl.uniform2f(u.uSeed, (g.seed * 13.17) % 97, (g.seed * 7.31) % 89)
  gl.uniform1f(u.uGrainPx, Math.max(1, Math.min(W, H) / 540))
  gl.uniform2f(u.uP1, g.points[0][0], g.points[0][1])
  gl.uniform2f(u.uP2, g.points[1][0], g.points[1][1])
  gl.uniform2f(u.uPR, g.radii[0], g.radii[1])
  if (scrim && scrim.a > 0) {
    gl.uniform4fv(u.uScrim, scrim.rect)
    gl.uniform3fv(u.uScrimCol, toOklab(scrim.color))
    gl.uniform1f(u.uScrimA, scrim.a)
  } else {
    gl.uniform1f(u.uScrimA, 0)
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  return canvas
}

/** Rough Canvas 2D version for browsers without WebGL. */
function drawFallback(
  ctx: CanvasRenderingContext2D,
  g: GradientSpec,
  w: number,
  h: number,
  scrim: Scrim | null,
) {
  const [c0, c1, c2] = g.colors
  const m = Math.min(w, h)
  if (g.mode === 'mesh') {
    ctx.fillStyle = c0
    ctx.fillRect(0, 0, w, h)
    g.points.forEach(([px, py], i) => {
      const x = px * w
      const y = py * h
      const r = g.radii[i] * m * 1.4
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, i ? c2 : c1)
      grad.addColorStop(1, `${i ? c2 : c1}00`)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    })
  } else {
    let grad: CanvasGradient
    if (g.mode === 'radial') {
      const x = g.center[0] * w
      const y = g.center[1] * h
      grad = ctx.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * g.sizeX)
    } else {
      const a = (g.angle * Math.PI) / 180
      const dx = Math.sin(a)
      const dy = Math.cos(a)
      const ext = (Math.abs(dx) * w + Math.abs(dy) * h) / 2
      grad = ctx.createLinearGradient(
        w / 2 - dx * ext,
        h / 2 - dy * ext,
        w / 2 + dx * ext,
        h / 2 + dy * ext,
      )
    }
    const clamp = (v: number) => Math.max(0, Math.min(1, v))
    const s0 = clamp(g.stops[0])
    const s1 = Math.max(s0, clamp(g.stops[1]))
    grad.addColorStop(s0, c0)
    grad.addColorStop(s1, c1)
    grad.addColorStop(Math.max(s1, clamp(g.stops[2])), c2)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  }
  if (scrim && scrim.a > 0) {
    const [x0, y0, x1, y1] = scrim.rect
    const grow = 0.04 * m
    ctx.save()
    ctx.globalAlpha = scrim.a
    ctx.filter = `blur(${0.05 * m}px)`
    ctx.fillStyle = scrim.color
    ctx.beginPath()
    ctx.roundRect(
      x0 * w - grow,
      y0 * h - grow,
      (x1 - x0) * w + grow * 2,
      (y1 - y0) * h + grow * 2,
      grow * 2,
    )
    ctx.fill()
    ctx.restore()
  }
}

/** Paints a gradient into a 2D canvas at the canvas's own size. */
function paintGradient(
  out: HTMLCanvasElement,
  g: GradientSpec,
  t: number,
  scrim: Scrim | null,
) {
  const ctx = out.getContext('2d')!
  const r = getRenderer()
  if (r) {
    const gl = drawWithGl(r, g, out.width, out.height, t, scrim)
    ctx.drawImage(gl, 0, 0, out.width, out.height)
  } else {
    ctx.clearRect(0, 0, out.width, out.height)
    drawFallback(ctx, g, out.width, out.height, scrim)
  }
  if (getBrand().ground === 'light') paperTexture(out)
  if (g.tape) drawTape(out, g, scrim)
  if (isPixelated()) pixelate(out)
}

/* ---------- Paper ---------- */

const tiles = new Map<string, HTMLCanvasElement>()

/** A repeating tile, drawn once per size. */
function tile(
  key: string,
  size: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  let c = tiles.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = c.height = size
    draw(c.getContext('2d')!)
    tiles.set(key, c)
  }
  return c
}

/**
 * Printed-paper texture for light kits, like the Sakura Chroma template's:
 * a fine halftone dot screen, soft fibers and mottling, and slightly darker
 * aged edges. Kept faint (a few percent darker at most) so text stays
 * readable; the contrast checks sample it too.
 */
function paperTexture(out: HTMLCanvasElement) {
  const W = out.width
  const H = out.height
  const ctx = out.getContext('2d')!
  const ink = P.black
  const period = Math.max(3, Math.round(Math.min(W, H) / 260))
  const dots = tile(`dots${period}${ink}`, period, (c) => {
    c.fillStyle = ink
    c.beginPath()
    c.arc(period / 2, period / 2, period * 0.22, 0, Math.PI * 2)
    c.fill()
  })
  const fiberSize = 256
  const fibers = tile('fibers', fiberSize, (c) => {
    const img = c.createImageData(fiberSize, fiberSize)
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd()
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 60
      img.data[i + 3] = v > 0.985 ? 70 : v * 26
    }
    c.putImageData(img, 0, 0)
    c.strokeStyle = 'rgba(60,40,20,0.18)'
    c.lineWidth = 0.6
    for (let i = 0; i < 40; i++) {
      const x = rnd() * fiberSize
      const y = rnd() * fiberSize
      const a = rnd() * Math.PI
      const l = 6 + rnd() * 14
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(
        x + Math.cos(a) * l * 0.5 + rnd() * 3,
        y + Math.sin(a) * l * 0.5 + rnd() * 3,
        x + Math.cos(a) * l,
        y + Math.sin(a) * l,
      )
      c.stroke()
    }
  })
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.1
  ctx.fillStyle = ctx.createPattern(dots, 'repeat')!
  ctx.fillRect(0, 0, W, H)
  ctx.globalAlpha = 0.55
  const fp = ctx.createPattern(fibers, 'repeat')!
  const k = Math.max(1, Math.min(W, H) / 700)
  fp.setTransform(new DOMMatrix().scale(k))
  ctx.fillStyle = fp
  ctx.fillRect(0, 0, W, H)
  // Aged edges: a warm darkening toward the border.
  ctx.globalAlpha = 1
  const m = Math.max(W, H)
  const v = ctx.createRadialGradient(
    W / 2,
    H / 2,
    m * 0.35,
    W / 2,
    H / 2,
    m * 0.78,
  )
  v.addColorStop(0, 'rgba(150,105,45,0)')
  v.addColorStop(1, 'rgba(150,105,45,0.16)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/** The stripe colors, as on a cassette label. */
const tapeColors = () => [P.lilac, P.orange, P.gold, P.lime, P.sky]

/**
 * Cassette-tape stripes: five solid bars in a bundle. They keep out of the
 * Backing area, so the text over it stays readable.
 */
function drawTape(
  out: HTMLCanvasElement,
  g: GradientSpec,
  scrim: Scrim | null,
) {
  const W = out.width
  const H = out.height
  const ctx = out.getContext('2d')!
  const s = Math.min(W, H)
  const colors = tapeColors()
  ctx.save()
  if (scrim && scrim.a > 0) {
    const [x0, y0, x1, y1] = scrim.rect
    const m = 0.04 * s
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    ctx.rect(
      x0 * W - m,
      y0 * H - m,
      (x1 - x0) * W + m * 2,
      (y1 - y0) * H + m * 2,
    )
    ctx.clip('evenodd')
  }
  // Each style: where the bundle sits, its usual angle, how far it's slid
  // across its direction and its bar thickness (all at the sliders' middle).
  const place =
    g.tape === 1
      ? { x: W * 0.86, y: H * 0.9, angle: -35, shift: -0.27, bar: 0.075 }
      : g.tape === 2
        ? { x: W / 2, y: 0, angle: 0, shift: 0, bar: 0.05 }
        : { x: 0, y: H / 2, angle: 90, shift: 0, bar: 0.05 }
  const bar = s * place.bar * g.tapeSize
  if (g.tape === 2) place.y = H - bar * 2.5 - H * 0.035
  if (g.tape === 3) place.x = W - bar * 2.5 - W * 0.04
  ctx.translate(place.x, place.y)
  ctx.rotate(((place.angle + g.tapeAngle) * Math.PI) / 180)
  // Slide across the stripes, up to about a third of the short side.
  ctx.translate(0, (place.shift + (g.tapeAt - 0.5) * 0.7) * s)
  const len = (W + H) * 2
  colors.forEach((c, i) => {
    ctx.fillStyle = c
    ctx.fillRect(-len / 2, (i - 2.5) * bar, len, bar)
  })
  ctx.restore()
}

/* ---------- 8-bit ---------- */

/** Neon kits draw their backgrounds 8-bit: big pixels, ordered dither. */
const isPixelated = () => getBrand().ground === 'neon'

/** About this many big pixels across the short side, at any output size. */
const PIXELS_SHORT_SIDE = 160
/** Levels per color channel, as in the site's TV shader. */
const LEVELS = 7
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

let pixelScratch: HTMLCanvasElement | null = null

/**
 * Redraws a canvas as low-resolution pixels with a 4×4 ordered dither to a
 * small palette, like taniacryptid.netlify.app's dithered TV.
 */
function pixelate(out: HTMLCanvasElement) {
  const W = out.width
  const H = out.height
  const block = Math.max(2, Math.round(Math.min(W, H) / PIXELS_SHORT_SIDE))
  const w = Math.max(1, Math.round(W / block))
  const h = Math.max(1, Math.round(H / block))
  pixelScratch ??= document.createElement('canvas')
  pixelScratch.width = w
  pixelScratch.height = h
  const s = pixelScratch.getContext('2d', { willReadFrequently: true })
  if (!s) return
  s.imageSmoothingEnabled = true
  s.drawImage(out, 0, 0, w, h)
  const img = s.getImageData(0, 0, w, h)
  const d = img.data
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const b = BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5
      const i = (y * w + x) * 4
      for (let c = 0; c < 3; c++) {
        const v = Math.floor((d[i + c] / 255) * LEVELS + 0.5 + b * 0.9) / LEVELS
        d[i + c] = Math.round(Math.min(1, Math.max(0, v)) * 255)
      }
    }
  }
  s.putImageData(img, 0, 0)
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, W, H)
  ctx.drawImage(pixelScratch, 0, 0, W, H)
  ctx.imageSmoothingEnabled = true
}

/* ---------- Cache ---------- */

interface Rendered {
  canvas: HTMLCanvasElement
}

const cache = new Map<string, Rendered>()
const CACHE_LIMIT = 12

function lru<T>(
  map: Map<string, T>,
  key: string,
  limit: number,
  make: () => T,
) {
  const hit = map.get(key)
  if (hit !== undefined) {
    // Refresh its place in the least-recently-used order.
    map.delete(key)
    map.set(key, hit)
    return hit
  }
  const v = make()
  map.set(key, v)
  while (map.size > limit) map.delete(map.keys().next().value as string)
  return v
}

const scrimKey = (s: Scrim | null | undefined) =>
  s && s.a > 0
    ? `${s.rect.map((v) => v.toFixed(4)).join(',')}|${s.color}|${s.a.toFixed(3)}`
    : '-'

export interface GradientDrawOptions {
  /** Point in the animation loop, in radians (0 to 2π). */
  t?: number
  scrim?: Scrim | null
  /**
   * For animation frames: skip the cache and return the shared drawing
   * canvas, which must be drawn before the next gradient is rendered.
   */
  live?: boolean
}

let liveFallback: HTMLCanvasElement | null = null

/** The gradient at `w` × `h` device pixels. */
export function getGradientCanvas(
  g: GradientSpec,
  w: number,
  h: number,
  { t = 0, scrim = null, live = false }: GradientDrawOptions = {},
): HTMLCanvasElement {
  const W = Math.max(1, Math.round(w))
  const H = Math.max(1, Math.round(h))
  if (live) {
    const r = getRenderer()
    if (r && !isPixelated() && !g.tape && getBrand().ground !== 'light')
      return drawWithGl(r, g, W, H, t, scrim)
    liveFallback ??= document.createElement('canvas')
    liveFallback.width = W
    liveFallback.height = H
    paintGradient(liveFallback, g, t, scrim)
    return liveFallback
  }
  const key = `${specKey(g)}|${W}x${H}|${t.toFixed(4)}|${scrimKey(scrim)}|${getBrand().ground}`
  return lru(cache, key, CACHE_LIMIT, () => {
    const out = document.createElement('canvas')
    out.width = W
    out.height = H
    paintGradient(out, g, t, scrim)
    return { canvas: out }
  }).canvas
}

/** Draws a gradient into a swatch canvas at its own size, without caching. */
export function paintGradientSwatch(
  canvas: HTMLCanvasElement,
  g: GradientSpec,
) {
  paintGradient(canvas, g, 0, null)
}

/* ---------- Text color and contrast ---------- */

const LUT = Float32Array.from({ length: 256 }, (_, i) => srgbToLinear(i / 255))

function relLum(hex: string) {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  return 0.2126 * LUT[r] + 0.7152 * LUT[g] + 0.0722 * LUT[b]
}

let L_DARK = 0
const ratio = (a: number, b: number) =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

export type Tone = 'light' | 'dark'

/** An area of the artwork that needs readable text, in 0–1 fractions. */
export interface ToneArea {
  box: [number, number, number, number]
  /** Contrast ratio the area needs: 3 for large text and logos, 4.5 for small text. */
  need: number
}

interface Samples {
  W: number
  H: number
  /** Relative luminance per pixel, one map per point in the loop. */
  phases: Float32Array[]
}

const samples = new Map<string, Samples>()

/**
 * Which frames a contrast check looks at: one point in the loop (in radians),
 * as in a still image, or `'loop'` for 8 points through the whole loop, as
 * the generator checks it.
 */
export type Frames = number | 'loop'

const LOOP_PHASES = 8

function frameTimes(g: GradientSpec, frames: Frames) {
  // A still gradient looks the same at every point in the loop.
  if (g.motion <= 0) return [0]
  if (frames === 'loop') {
    return Array.from(
      { length: LOOP_PHASES },
      (_, k) => (TAU * k) / LOOP_PHASES,
    )
  }
  return [frames]
}

const framesKey = (g: GradientSpec, frames: Frames) =>
  frameTimes(g, frames)
    .map((t) => t.toFixed(4))
    .join(',')

/** The gradient's luminance at a small size, for the given frames. */
function sampleLuminance(
  g: GradientSpec,
  aspect: number,
  scrim: Scrim | null,
  frames: Frames,
): Samples {
  // The generator's probe: 200 px wide, or 300 px tall for tall formats.
  let W = 200
  let H = Math.round(200 / aspect)
  if (H > 300) {
    H = 300
    W = Math.round(300 * aspect)
  }
  const key = `${specKey(g)}|${W}x${H}|${scrimKey(scrim)}|${framesKey(g, frames)}`
  return lru(samples, key, 24, () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    const maps: Float32Array[] = []
    for (const t of frameTimes(g, frames)) {
      paintGradient(c, g, t, scrim)
      const data = ctx.getImageData(0, 0, W, H).data
      const lum = new Float32Array(W * H)
      for (let i = 0; i < lum.length; i++) {
        lum[i] =
          0.2126 * LUT[data[i * 4]] +
          0.7152 * LUT[data[i * 4 + 1]] +
          0.0722 * LUT[data[i * 4 + 2]]
      }
      maps.push(lum)
    }
    return { W, H, phases: maps }
  })
}

/** The contrast 90% of the area reaches against a text luminance. */
function p10Contrast(s: Samples, box: ToneArea['box'], textLum: number) {
  const { W, H } = s
  const x0 = Math.max(0, Math.floor(box[0] * W))
  const x1 = Math.min(W - 1, Math.ceil(box[2] * W))
  const y0 = Math.max(0, Math.floor(box[1] * H))
  const y1 = Math.min(H - 1, Math.ceil(box[3] * H))
  if (x1 < x0 || y1 < y0) return Infinity
  const n = (x1 - x0 + 1) * (y1 - y0 + 1) * s.phases.length
  const out = new Float32Array(n)
  let i = 0
  for (const lum of s.phases) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) out[i++] = ratio(lum[y * W + x], textLum)
    }
  }
  out.sort()
  return out[Math.floor(0.1 * (n - 1))]
}

const textLum = (t: Tone) => (t === 'light' ? 1 : L_DARK)

const toneCache = new Map<string, { light: number; dark: number }>()

/**
 * How well white ("light") and Off-black ("dark") text read over the given
 * areas, using the generator's check: the contrast that 90% of each area
 * reaches over the given frames, relative to what the area needs. Each score
 * is the weakest area's; 1 or more means every area passes.
 */
export function toneScores(
  g: GradientSpec,
  aspect: number,
  areas: ToneArea[],
  frames: Frames = 0,
  scrim: Scrim | null = null,
) {
  const key = `${specKey(g)}|${aspect.toFixed(4)}|${scrimKey(scrim)}|${framesKey(g, frames)}|${areas
    .map((a) => `${a.box.map((v) => v.toFixed(3)).join(',')}:${a.need}`)
    .join(';')}`
  return lru(toneCache, key, 96, () => {
    const s = sampleLuminance(g, aspect, scrim, frames)
    let light = Infinity
    let dark = Infinity
    for (const { box, need } of areas) {
      light = Math.min(light, p10Contrast(s, box, 1) / need)
      dark = Math.min(dark, p10Contrast(s, box, L_DARK) / need)
    }
    return { light, dark }
  })
}

/** Whether white or Off-black text reads better over the areas. */
export function pickTone(
  g: GradientSpec,
  aspect: number,
  areas: ToneArea[],
  frames: Frames = 0,
): Tone {
  const { light, dark } = toneScores(g, aspect, areas, frames)
  return light >= dark ? 'light' : 'dark'
}

/** The contrast 90% of an area reaches for any #rrggbb text color. */
export function areaContrastHex(
  g: GradientSpec,
  aspect: number,
  box: ToneArea['box'],
  hex: string,
  scrim: Scrim | null,
  frames: Frames = 0,
) {
  return p10Contrast(
    sampleLuminance(g, aspect, scrim, frames),
    box,
    relLum(hex),
  )
}

/** The contrast 90% of an area reaches for one text color, over the frames. */
export function areaContrast(
  g: GradientSpec,
  aspect: number,
  box: ToneArea['box'],
  tone: Tone,
  scrim: Scrim | null,
  frames: Frames = 0,
) {
  return p10Contrast(
    sampleLuminance(g, aspect, scrim, frames),
    box,
    textLum(tone),
  )
}

/* ---------- Following the brand ---------- */

onBrandChange(() => {
  GRADIENT_PRESETS = presetsFor(getBrand())
  PALETTE_SWATCHES = (Object.keys(P) as PaletteColor[]).map((key) => ({
    key,
    hex: P[key],
    name: PALETTE_NAMES[key],
  }))
  APPROVED_TRIOS = GRADIENT_PRESETS.map(
    (g) => [...g.colors] as [string, string, string],
  ).filter((c, i, all) => all.findIndex((d) => trioKey(d) === trioKey(c)) === i)
  APPROVED = new Set(APPROVED_TRIOS.map(trioKey))
  L_DARK = relLum(TEXT_DARK)
  // Cached frames may hold the old dark color in their backing.
  cache.clear()
  samples.clear()
  toneCache.clear()
})
