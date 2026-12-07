/**
 * Placeholder logo artwork for the starter kit: sparkles. Brand kits replace
 * it with an uploaded logo. Paths are single-color SVG path data in the
 * boxes given (the mark in a square, the full logo and wordmark wide).
 */

/** A four-point sparkle centered on (cx, cy), reaching r in each direction. */
function sparkle(cx: number, cy: number, r: number) {
  const k = r * 0.12
  const f = (n: number) => +n.toFixed(2)
  return (
    `M${f(cx)} ${f(cy - r)}` +
    `Q${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}` +
    `Q${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)}` +
    `Q${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
    `Q${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)}Z`
  )
}

const MARK = sparkle(50, 50, 50)

export const LOGO_ARTWORK = {
  /** The mark: one large sparkle. */
  mark: { width: 100, height: 100, path: MARK },
  /** The full logo: the sparkle with two small ones beside it. */
  full: {
    width: 150,
    height: 100,
    path: MARK + sparkle(122, 30, 26) + sparkle(110, 80, 16),
  },
  /** The wordmark stand-in: a row of three sparkles, large to small. */
  wordmark: {
    width: 230,
    height: 100,
    path: sparkle(50, 50, 50) + sparkle(140, 50, 34) + sparkle(206, 50, 24),
  },
}
