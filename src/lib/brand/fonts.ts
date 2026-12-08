/**
 * The fonts a brand kit can choose from. The four bundled fonts load from
 * public/fonts/ (see the @font-face rules in styles.css); the rest load on
 * demand from Fontsource on jsDelivr, the same CDN as the background remover.
 * All are open-licence fonts.
 *
 * To offer another font, add an entry: `id` is its Fontsource ID, `weights`
 * the weights it has, and `bold` the weight used for headlines and labels.
 */

export type FontKind = 'display' | 'sans' | 'serif' | 'mono'

export interface LibraryFont {
  id: string
  family: string
  kind: FontKind
  /** Weight for headlines and labels. */
  bold: number
  weights: number[]
  /** Bundled in public/fonts/, so it never loads from the CDN. */
  local?: boolean
}

export const FONT_LIBRARY: LibraryFont[] = [
  // Bundled.
  {
    id: 'libre-franklin',
    family: 'Libre Franklin',
    kind: 'display',
    bold: 900,
    weights: [900],
    local: true,
  },
  {
    id: 'archivo',
    family: 'Archivo',
    kind: 'sans',
    bold: 700,
    weights: [500, 700],
    local: true,
  },
  {
    id: 'inter',
    family: 'Inter',
    kind: 'sans',
    bold: 600,
    weights: [400, 500, 600],
    local: true,
  },
  {
    id: 'jetbrains-mono',
    family: 'JetBrains Mono',
    kind: 'mono',
    bold: 600,
    weights: [400, 500, 600],
    local: true,
  },
  // Headlines.
  { id: 'anton', family: 'Anton', kind: 'display', bold: 400, weights: [400] },
  {
    id: 'archivo-black',
    family: 'Archivo Black',
    kind: 'display',
    bold: 400,
    weights: [400],
  },
  {
    id: 'bebas-neue',
    family: 'Bebas Neue',
    kind: 'display',
    bold: 400,
    weights: [400],
  },
  {
    id: 'bricolage-grotesque',
    family: 'Bricolage Grotesque',
    kind: 'display',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'league-spartan',
    family: 'League Spartan',
    kind: 'display',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'oswald',
    family: 'Oswald',
    kind: 'display',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'syne',
    family: 'Syne',
    kind: 'display',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'unbounded',
    family: 'Unbounded',
    kind: 'display',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'pixelify-sans',
    family: 'Pixelify Sans',
    kind: 'display',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'big-shoulders-display',
    family: 'Big Shoulders Display',
    kind: 'display',
    bold: 900,
    weights: [700, 900],
  },
  // Sans.
  {
    id: 'albert-sans',
    family: 'Albert Sans',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'chakra-petch',
    family: 'Chakra Petch',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'instrument-sans',
    family: 'Instrument Sans',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'dm-sans',
    family: 'DM Sans',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'manrope',
    family: 'Manrope',
    kind: 'sans',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'montserrat',
    family: 'Montserrat',
    kind: 'sans',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'outfit',
    family: 'Outfit',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'poppins',
    family: 'Poppins',
    kind: 'sans',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'space-grotesk',
    family: 'Space Grotesk',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  {
    id: 'work-sans',
    family: 'Work Sans',
    kind: 'sans',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  // Serif.
  {
    id: 'dm-serif-display',
    family: 'DM Serif Display',
    kind: 'serif',
    bold: 400,
    weights: [400],
  },
  {
    id: 'fraunces',
    family: 'Fraunces',
    kind: 'serif',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'playfair-display',
    family: 'Playfair Display',
    kind: 'serif',
    bold: 800,
    weights: [400, 500, 600, 800],
  },
  {
    id: 'source-serif-4',
    family: 'Source Serif 4',
    kind: 'serif',
    bold: 700,
    weights: [400, 500, 600, 700],
  },
  // Mono.
  {
    id: 'courier-prime',
    family: 'Courier Prime',
    kind: 'mono',
    bold: 700,
    weights: [400, 700],
  },
  {
    id: 'dm-mono',
    family: 'DM Mono',
    kind: 'mono',
    bold: 500,
    weights: [400, 500],
  },
  {
    id: 'ibm-plex-mono',
    family: 'IBM Plex Mono',
    kind: 'mono',
    bold: 600,
    weights: [400, 500, 600],
  },
  {
    id: 'space-mono',
    family: 'Space Mono',
    kind: 'mono',
    bold: 700,
    weights: [400, 700],
  },
]

export const fontById = (id: string) => FONT_LIBRARY.find((f) => f.id === id)

/** Which fonts each role offers. */
export const FONT_ROLES = {
  display: {
    label: 'Headline',
    kinds: ['display', 'sans', 'serif'] as FontKind[],
  },
  label: { label: 'Label', kinds: ['sans', 'display', 'mono'] as FontKind[] },
  sans: { label: 'Body and name tags', kinds: ['sans', 'serif'] as FontKind[] },
  mono: { label: 'Small details', kinds: ['mono', 'sans'] as FontKind[] },
} as const

export type FontRole = keyof typeof FONT_ROLES

export const fontsFor = (role: FontRole) =>
  FONT_LIBRARY.filter((f) =>
    (FONT_ROLES[role].kinds as readonly FontKind[]).includes(f.kind),
  )

/** The weights each role draws with. */
export const roleWeights = (role: FontRole, f: LibraryFont) =>
  role === 'display'
    ? [f.bold]
    : role === 'label'
      ? [f.bold, 500]
      : [400, 500, 600]

/** The available weight closest to the one asked for. */
const nearest = (f: LibraryFont, w: number) =>
  f.weights.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a))

const loads = new Map<string, Promise<void>>()

/** Loads one weight of a font once per tab. Failures fall back quietly. */
function loadWeight(f: LibraryFont, weight: number) {
  if (f.local || typeof FontFace === 'undefined') return Promise.resolve()
  const w = nearest(f, weight)
  const key = `${f.id}:${w}`
  let p = loads.get(key)
  if (!p) {
    const face = new FontFace(
      f.family,
      `url(https://cdn.jsdelivr.net/fontsource/fonts/${f.id}@latest/latin-${w}-normal.woff2) format('woff2')`,
      // Registered for the weight asked for too, so the canvas finds it.
      { weight: String(w), display: 'swap' },
    )
    p = face
      .load()
      .then(() => {
        document.fonts.add(face)
      })
      .catch(() => {
        loads.delete(key)
      })
    loads.set(key, p)
  }
  return p
}

/** Loads every font a kit's roles need. */
export async function loadFonts(fonts: Record<FontRole, string>) {
  await Promise.all(
    (Object.keys(fonts) as FontRole[]).flatMap((role) => {
      const f = fontById(fonts[role])
      return f ? roleWeights(role, f).map((w) => loadWeight(f, w)) : []
    }),
  )
}
