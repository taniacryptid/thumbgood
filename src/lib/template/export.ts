/**
 * The gradient generator's extra exports: a video loop of the animated
 * artwork, a self-contained HTML embed of the live gradient, and Preset JSON
 * that round-trips between this app and the generator.
 */

import { APP } from '@/app.config'
import { getBrand } from './brand'
import { TEXT_DARK, TEXT_LIGHT } from './brand'
import { FORMATS, layoutOf, type FormatKey } from './formats'
import {
  GRADIENT_FRAGMENT_SHADER,
  GRADIENT_VERTEX_SHADER,
  TAU,
  sanitizeSpec,
  type GradientSpec,
  type Tone,
} from './gradient'
import {
  HEADLINE_WEIGHTS,
  LOGO_POSITIONS,
  TEXT_POSITIONS,
  parseDesign,
  type DesignState,
  type TextTone,
} from './state'
import { LOGO_STYLES } from './logo'

/** Saves a file through the browser's download. */
export function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/* ---------- Video loop ---------- */

const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm',
]

/** The best video type this browser can record, or null. */
export function videoType(): { mime: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null
  const mime = VIDEO_TYPES.find((t) => MediaRecorder.isTypeSupported(t))
  if (!mime) return null
  return { mime, ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' }
}

/**
 * Records one seamless loop in real time, as the generator does. `drawFrame`
 * paints the canvas for a point in the loop (0 to 2π).
 */
export async function recordLoop(
  canvas: HTMLCanvasElement,
  seconds: number,
  drawFrame: (t: number) => void,
  onProgress: (fraction: number) => void,
) {
  const type = videoType()
  if (!type) throw new Error('Video export isn’t supported in this browser.')
  drawFrame(0)
  const stream = canvas.captureStream(30)
  const rec = new MediaRecorder(stream, {
    mimeType: type.mime,
    videoBitsPerSecond: 14e6,
  })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  const stopped = new Promise<void>((resolve) => {
    rec.onstop = () => resolve()
  })
  rec.start(250)
  const duration = seconds * 1000
  const t0 = performance.now()
  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const e = Math.min(1, (now - t0) / duration)
      drawFrame(e * TAU)
      onProgress(e)
      if (e < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
  rec.stop()
  await stopped
  stream.getTracks().forEach((t) => t.stop())
  return { blob: new Blob(chunks, { type: type.mime }), ext: type.ext }
}

/* ---------- HTML embed ---------- */

/**
 * A self-contained page with the live, looping WebGL gradient, sized to fill
 * its container. Like the generator's embed, it has no text or logo.
 */
export function embedHtml(g: GradientSpec) {
  const settings = JSON.stringify(g)
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${getBrand().name} gradient</title>
<style>html,body{margin:0;height:100%;background:${g.colors[0]}}canvas{display:block;width:100%;height:100%}</style>
</head><body><canvas id="g" aria-hidden="true"></canvas>
<script>
const S = ${settings};
const VS = ${JSON.stringify(GRADIENT_VERTEX_SHADER)};
const FS = ${JSON.stringify(GRADIENT_FRAGMENT_SHADER)};
const MODES = {linear:0, radial:1, mesh:2, flow:3, wave:4};
function ok(hex){
  const h = hex.replace('#','');
  const [r,g,b] = [0,2,4].map(i => { const c = parseInt(h.slice(i,i+2),16)/255; return c <= .04045 ? c/12.92 : Math.pow((c+.055)/1.055,2.4); });
  const l = Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m = Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s = Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.793617785*m-.0040720468*s, 1.9779984951*l-2.428592205*m+.4505937099*s, .0259040371*l+.7827717662*m-.808675766*s];
}
const c = document.getElementById('g');
const gl = c.getContext('webgl', {antialias:false, alpha:false});
if (gl) {
  const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(p, n);
  const st = S.stops.slice(); for (let i = 1; i < 3; i++) st[i] = Math.max(st[i], st[i-1] + .002);
  gl.uniform1f(U('uCycles'), Math.round(S.motion*2)); gl.uniform1i(U('uMode'), MODES[S.mode] || 0);
  for (let i = 0; i < 3; i++) gl.uniform3fv(U('uC'+i), ok(S.colors[i]));
  gl.uniform3fv(U('uStops'), st); gl.uniform1f(U('uAngle'), S.angle*Math.PI/180);
  gl.uniform2f(U('uCenter'), S.center[0], S.center[1]); gl.uniform2f(U('uSize'), S.sizeX, S.sizeY);
  gl.uniform1f(U('uAmp'), S.amp); gl.uniform1f(U('uFreq'), S.freq);
  gl.uniform1f(U('uWarp'), S.warp); gl.uniform1f(U('uWarpScale'), S.warpScale);
  gl.uniform1f(U('uGrain'), S.grain); gl.uniform1f(U('uMotion'), S.motion);
  gl.uniform2f(U('uSeed'), (S.seed*13.17)%97, (S.seed*7.31)%89);
  gl.uniform2f(U('uP1'), S.points[0][0], S.points[0][1]); gl.uniform2f(U('uP2'), S.points[1][0], S.points[1][1]);
  gl.uniform2f(U('uPR'), S.radii[0], S.radii[1]); gl.uniform1f(U('uScrimA'), 0);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fit(){
    const d = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(c.clientWidth*d)); c.height = Math.max(1, Math.round(c.clientHeight*d));
    gl.viewport(0, 0, c.width, c.height); gl.uniform2f(U('uRes'), c.width, c.height);
    gl.uniform1f(U('uGrainPx'), Math.max(1, Math.min(c.width, c.height)/540));
  }
  new ResizeObserver(fit).observe(c); fit();
  let t = 0, last = performance.now();
  (function loop(now){
    if (!still) t = (t + (now - last)/1000/S.loop*Math.PI*2) % (Math.PI*2);
    last = now; gl.uniform1f(U('uT'), t); gl.drawArrays(gl.TRIANGLES, 0, 3); requestAnimationFrame(loop);
  })(last);
}
</script></body></html>
`
}

/* ---------- Preset JSON ---------- */

/** The generator's name for each size, so its API can read our presets. */
const GENERATOR_FORMAT: Record<FormatKey, string> = {
  square: 'square',
  cover: 'square',
  portrait: 'portrait',
  story: 'story',
  wide: 'og',
  stream: 'wide',
  og: 'og',
  card: 'card',
  thumb: 'wide',
}

const FROM_GENERATOR: Record<string, FormatKey> = {
  square: 'square',
  portrait: 'portrait',
  story: 'story',
  wide: 'stream',
  og: 'og',
  card: 'card',
}

/**
 * Preset JSON: the gradient and text settings in the generator's own shape
 * (so the generator's API accepts the file as it is), plus this app's full
 * design under `design`. Photos are never included.
 */
export function presetJson(
  s: DesignState,
  format: FormatKey,
  tone: Tone | null,
) {
  const f = FORMATS[format]
  const T = layoutOf(f, s.wideLayout === 'top').text
  const pos = s.textPosition === 'auto' ? T.anchor : s.textPosition
  // The generator has no Top center, tile or wordmark-only logo.
  const layout = pos === 'topcenter' ? 'top' : pos
  const logo =
    s.logo2026 === 'tile'
      ? 'mark'
      : s.logo2026 === 'wordmark'
        ? 'full'
        : s.logo2026
  return {
    generator: APP.name,
    format,
    gradient: { ...s.gradientSpec, format: GENERATOR_FORMAT[format] },
    text: {
      label: s.subtitle.trim() ? s.title : '',
      headline: s.subtitle.trim() ? s.subtitle : s.title,
      body: s.body,
      layout,
      weight: s.headlineWeight,
      size: (T.headlineSize * s.subtitleScale) / Math.min(f.w, f.h),
      color: s.textTone,
      backing: s.backing,
      logo,
      logoPos: s.logoPosition,
      logoSize: s.logoSize,
    },
    textColor: tone === 'dark' ? TEXT_DARK : TEXT_LIGHT,
    design: s,
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : null)
const pick = <T>(v: unknown, values: readonly { value: T }[]) =>
  values.some((x) => x.value === v) ? (v as T) : null

/**
 * Reads Preset JSON from this app or from the gradient generator. Settings
 * the file doesn't have keep their current values. Returns null when the file
 * has no design or gradient in it.
 */
export function readPresetJson(
  json: unknown,
  current: DesignState,
): { design: DesignState; format: FormatKey | null } | null {
  if (!json || typeof json !== 'object') return null
  const o = json as Record<string, unknown>
  const formatOf = (v: unknown) =>
    typeof v === 'string' && v in FORMATS ? (v as FormatKey) : null

  // This app's own file.
  if (o.design && typeof o.design === 'object') {
    const design = parseDesign(o.design)
    return design ? { design, format: formatOf(o.format) } : null
  }

  // The generator's Preset JSON, or a bare set of gradient settings.
  const gradient =
    o.gradient && typeof o.gradient === 'object'
      ? (o.gradient as Record<string, unknown>)
      : 'mode' in o && 'colors' in o
        ? o
        : null
  if (!gradient) return null
  const spec = sanitizeSpec(gradient, current.gradientSpec)
  if (!spec) return null
  const design: DesignState = { ...current, gradientSpec: spec }

  const t =
    o.text && typeof o.text === 'object'
      ? (o.text as Record<string, unknown>)
      : null
  if (t) {
    const label = str(t.label)
    const headline = str(t.headline)
    if (label !== null || headline !== null) {
      // Our title is the label and our subtitle the headline.
      design.title = label ?? ''
      design.subtitle = headline ?? ''
      if (!design.title.trim()) {
        design.title = design.subtitle
        design.subtitle = ''
      }
    }
    design.body = str(t.body) ?? design.body
    design.textPosition = pick(t.layout, TEXT_POSITIONS) ?? design.textPosition
    design.headlineWeight =
      pick(t.weight, HEADLINE_WEIGHTS) ?? design.headlineWeight
    if (['auto', 'light', 'dark'].includes(t.color as string)) {
      design.textTone = t.color as TextTone
    }
    if (typeof t.backing === 'number' && Number.isFinite(t.backing)) {
      design.backing = Math.max(0, Math.min(0.9, t.backing))
    }
    design.logo2026 = pick(t.logo, LOGO_STYLES) ?? design.logo2026
    design.logoPosition = pick(t.logoPos, LOGO_POSITIONS) ?? design.logoPosition
    if (typeof t.logoSize === 'number' && Number.isFinite(t.logoSize)) {
      design.logoSize = Math.max(0.03, Math.min(0.2, t.logoSize))
    }
  }
  const gf = gradient.format
  return {
    design,
    format: typeof gf === 'string' ? (FROM_GENERATOR[gf] ?? null) : null,
  }
}
