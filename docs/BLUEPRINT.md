# Blueprint

How Promo Graphics Studio is built, and how to make it your own. Read this first. Then read `AGENTS.md` for the detailed, file-by-file reference (it's also the brief to give an AI coding agent working on this repo).

## 1. What it is

A single-page web app that makes promo graphics: livestream and workshop announcements, guest showcases, podcast and playlist covers, and video thumbnails. You type the text, add up to four speakers with photos, pick a gradient, and download every size at once.

Design principles that shape the whole codebase:

- **The browser does the work.** Drawing, exports and background removal run in the browser. The server only stores what signed-in users save (brand kits, templates, and the logos and people's photos in their kits). Other photos never leave the device.
- **One renderer for everything.** The live preview, the small thumbnails, PNG exports and video frames all call the same `renderTemplate` function. What you see is what you download.
- **Geometry in output pixels.** Every layout is written in the size's own pixels (for example 1800×941). The renderer scales the canvas with `setTransform`, so the same code draws a 200px thumbnail and a 3000px cover.
- **Brand as data.** Colors, fonts, logo, starting text and people are a brand kit, applied with `applyBrand` (`src/lib/template/brand.ts`). Renderers read the active kit at draw time and never hard-code hex values.
- **Every saved value is validated.** Settings from local storage or an imported file go through `parseDesign`, which fills in defaults and clamps every field.

## 2. Stack and layout

- TanStack Start (React 19, TypeScript, strict), Vite, Tailwind CSS 4 with shadcn/ui (Radix) components, lucide icons, sonner toasts, Vitest
- Canvas 2D for the artwork, plus one shared WebGL context for the gradient shader
- Transformers.js 3.8.1 with MODNet, loaded at runtime from jsDelivr (not bundled)

```
src/
├── brand.config.ts          # Your brand: palette, names, fonts, logo, default text, storage prefix
├── brand.logo.ts            # Logo artwork as SVG path data
├── routes/
│   ├── __root.tsx           # HTML shell, metadata, font preloads
│   └── index.tsx            # The generator page: owns all state, export logic and the sidebar
├── components/generator/    # Stage, size picker, sizes rail, speaker cards, gradient editor, dialogs
├── components/ui/           # shadcn/ui primitives
├── lib/template/            # Everything that isn't React: state, layouts, rendering, photos, exports
└── styles.css               # Font faces and the editor's (dark) UI theme
public/fonts/                # Font files
public/speakers/             # Optional team photo cut-outs
```

The `lib/template/` modules, grouped by job:

| Job               | Modules                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| State             | `state.ts` (types, defaults, kinds, save/load, `parseDesign`), `positions.ts` (saved default photo positions)                                                 |
| Sizes and layouts | `formats.ts` (every size, its layout spec, aspect-ratio groups)                                                                                               |
| Rendering         | `render.ts` (entry point), `render-2026.ts` (main layout), `render-thumbnail.ts` (video thumbnail), `draw.ts` (text fitting, speaker placement, frames, tags) |
| Color             | `brand.ts` (palette, luminance, contrast), `gradient.ts` (gradient spec, presets, shader, tone picking)                                                       |
| Logo              | `logo.ts` (artwork constants and logo options)                                                                                                                |
| Photos            | `photo.ts` (decode, trim, feather, monochrome), `background-removal.ts`, `touch-up.ts`, `framing.ts`, `team.ts`                                               |
| Output            | `export.ts` (video loop, HTML embed, Preset JSON), `file-size.ts` (PNG/JPEG under a size limit)                                                               |

## 3. Data model

### `DesignState` (saved)

Everything about a design except the photos. Grouped by purpose:

| Group      | Fields                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kind       | `kind`: `event`, `showcase`, `cover` or `thumbnail`. Decides which sizes are offered and how the sidebar reads.                                                                                         |
| Text       | `title` (small label), `subtitle` (headline), `body`, `details` (date line), `episode` (covers), `titleScale`, `subtitleScale`, `headlineWeight`, `headlineFont`, `textPosition`, `titleBox`, `backing` |
| Speakers   | `speakers[]`, `headshots` (lineup, group, spotlight, tiles, circles), `snap`, `blackAndWhite`, `photosInFront`, `ringColor`, `popOut`, `wideLayout`                                                     |
| Background | `gradientSpec` (mode, three colors, stops, angle, warp, grain, motion…), `textTone` (auto, light, dark)                                                                                                 |
| Logo       | `logo2026` (full, mark, wordmark, tile, none), `logoColor` (auto, white, black, red), `logoPosition`, `logoSize`, `logoBesideLabel`                                                                     |
| Thumbnail  | `thumbLook`, `thumbSpeaker`, `thumbOutline`, `thumbLabelBox`, `thumbCard`, `thumbCardText`                                                                                                              |

### `Speaker` (saved, inside the design)

`id`, `name`, `role`, `teamId` (a team photo, or null), `flip`, `mystery`, plus **per-size** `adjust` (photo nudges: x, y, scale) and `tag` (name tag offsets). Each size keeps its own positions.

### `PhotoAsset` (session only, keyed by speaker id)

The uploaded `source` canvas, the `cutout` (trimmed) and `cutoutFull` (untrimmed, for touch-ups), `framing` (eye line, chin, face center as fractions of the source), and `display` canvases in color and monochrome, ready for the renderer. Photos live in React state only and are never saved or uploaded.

### `FormatSpec` (static, in `formats.ts`)

Each size has a key, pixel size, label and a `layout`: edge margin, text column, label/headline/body sizes, the speaker band (`left`, `right`, `bottom`, `photoHeight`, `faceHeight`), and optional `textOnTop` (wide sizes), `cover` and `thumbnail` specs. Sizes are grouped by aspect ratio in `RATIOS`.

## 4. Rendering pipeline

```
renderTemplate(ctx, formatKey, state, { scale, photos, preview, t, screen })
  └─ setTransform(scale)            # all geometry below is in output pixels
  └─ thumbnail size? renderThumbnail : renderBrand2026
       1. gradient background       # WebGL shader → cached canvas (getGradientCanvas)
       2. lay out logo, label, headline, body, date line → keep-clear boxes
       3. place speakers            # placeSpeakers / snapSpeakers, avoiding the keep-clear boxes
       4. draw: background → photos (if behind) → text → photos (if in front) → name tags → logo
  └─ returns hit areas for speakers and tags (in draw order), used by the stage for dragging
```

- `preview: true` adds placeholder silhouettes and hover outlines. Exports never include them.
- `renderToCanvas` makes a full-size canvas for downloads.
- Canvas `shadowBlur` ignores the transform, so blur values are multiplied by `scale`.
- Fonts must be loaded before drawing: the page awaits `document.fonts.load` for every entry in `CANVAS_FONTS`.
- Motion: `t` is the point in the gradient's loop. The paused frame is used for thumbnails and the contrast report; the playing frame for video export (`live: true` skips the cache).

### Layout and placement

- **Text fitting**: headline and label shrink and wrap to fit their column; the text is anchored top or bottom per size. Always read a size's layout through `layoutOf(f, wideLayout === 'top')`.
- **Snap to fit** (`snapSpeakers`): every speaker gets the same face height (eye line to chin), scaled by speaker count. A binary search finds the largest face size that keeps heads and shoulders clear of the text and logo boxes and of each other, so longer titles give smaller photos. Chins line up just above the name tags. Nudges apply on top.
- **Framing**: head positions come from measured team framing, from Mark face, or are estimated from the cut-out's outline (where the silhouette widens into shoulders).
- **Headshot styles**: Lineup and Group use snap to fit; Spotlight makes the first speaker large with the rest in circles; Tiles and Circles put framed photos in the free area.
- **Name tags** follow the chin (`followY`) plus their own offset, and stay on the canvas.

## 5. Color and contrast

- The gradient is three palette colors plus shape settings (`GradientSpec`). The 24 presets in `gradient.ts` are the "approved" trios; Shuffle only picks from them, and the editor shows an on-brand note when a gradient's colors are one of them.
- With `textTone: 'auto'`, `pickTone` samples the rendered gradient under each text area and picks white or dark text: the contrast reached by 90% of the area must be at least 3:1 for the headline and logo, and 4.5:1 for small text.
- The contrast report rates each element for the frame shown and for the lowest point in the motion loop (8 sampled frames), so video dips are flagged.
- Backing is a scrim the shader mixes into the gradient behind the text when a gradient is busy.

## 6. Photos

1. Upload → downscaled to 1600px on the long side.
2. More than 3% transparent pixels → treated as a cut-out and trimmed.
3. Otherwise, with automatic removal on, MODNet runs (WebGPU when an adapter is available, WebAssembly otherwise).
4. The cut-out is trimmed; photos that keep their background get feathered edges; color and monochrome versions are prepared.
5. The touch-up editor paints a mask over the original pixels (erase, restore, shrink, smooth).

## 7. Kinds, sizes and the video thumbnail

- `KIND_FORMATS` gives each kind its sizes. `applyKind` switches kinds and swaps in the kind's defaults (headshot style, logo, fonts, gradient), replacing text only if it's still the previous kind's default.
- **Cover** (3000×3000) drops speakers and body, and sets a very large headline with an optional episode number.
- **Video thumbnail** (1280×720) has its own renderer with three looks (Gradient, Banner, Portrait), a big speaker, and `*highlighted*` words on tilted chips.

## 8. Persistence and exports

| Where                                  | What                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `localStorage` `<prefix>:v1`           | The design (everything except photos)                                          |
| `localStorage` `<prefix>:brand:v1`     | The saved brand kit in use, so it shows before the API answers                 |
| `localStorage` `<prefix>:positions:v1` | "Save as my default" photo positions                                           |
| `localStorage` `<prefix>:size-limit`   | The export file size limit                                                     |
| Netlify Database `brand_kits`          | Signed-in users' brand kits (`data` is a `BrandKit`)                           |
| Netlify Database `templates`           | Signed-in users' templates (`design` is a `DesignState`, plus a small preview) |
| Netlify Blobs store `assets`           | Uploaded logos and people's photos, at `<user id>/<uuid>`                      |

`<prefix>` is `APP.storagePrefix` (`src/app.config.ts`). Read `localStorage` only inside `useEffect`, because pages are server-rendered first. Every row and upload belongs to one Netlify Identity user, and the API (`src/routes/api.*.ts` through `withUser` in `src/server/api.ts`) only ever reads or writes the signed-in user's own.

Exports: PNG per size or all sizes (JPEG fallback under a size limit), a video loop recorded in real time with `MediaRecorder`, a self-contained HTML embed with the live shader, and Preset JSON (design without photos) that can be imported again.

## 9. Making it yours

Users make their own brand in the app (Start → Brand kit): name, logo and icon, colors, fonts, starting text and people. What's left in code is the product itself and the starter kit:

| What                         | Where                                           | Notes                                                                                                                                                                |
| ---------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product name and description | `src/app.config.ts`                             | Changing `storagePrefix` starts every browser fresh.                                                                                                                 |
| Starter kit                  | `src/brand.config.ts`, `src/brand.logo.ts`      | What signed-out visitors and new kits start from, and the fallback for fields a saved kit lacks. Keep `black` and `ink` very dark and `mist` and `white` very light. |
| Gradient presets             | `presetParts` in `src/lib/template/gradient.ts` | Built from palette slots, so every kit gets its own. Check that `DEFAULT_GRADIENT` and `SHOWCASE_GRADIENT` still point at the presets you want.                      |
| Fonts on offer               | `FONT_LIBRARY` in `src/lib/brand/fonts.ts`      | Open-licence fonts from Fontsource; bundled ones also need `@font-face` in `src/styles.css`.                                                                         |
| Editor UI colors             | CSS variables in `src/styles.css`               | The app's own chrome, not the artwork.                                                                                                                               |
| Favicon                      | `public/favicon.svg`                            |                                                                                                                                                                      |
| Sizes                        | `src/lib/template/formats.ts`                   | Add a `FormatKey`, a `FORMATS` entry with its layout, a slot in `defaultAdjust()` in `state.ts`, the key in a `RATIOS` group, and its mapping in `export.ts`.        |
| Saved data                   | `db/schema.ts`                                  | Then `npx drizzle-kit generate --name <what_changed>`; Netlify applies migrations on deploy.                                                                         |

After changing the starter palette, run `pnpm test`: a few tests assert specific palette values and will tell you which ones to update.

## 10. Rebuilding it from scratch

If you'd rather rebuild than copy (for example in another framework), this order keeps each step testable:

1. **Brand and palette**: a config with colors, a WCAG `contrast()` helper.
2. **Formats**: a table of sizes with layout specs in output pixels.
3. **Static renderer**: one function that draws a flat background, the logo and fitted text for any size at any scale. Render it at small scale for thumbnails and full scale for PNG downloads.
4. **Gradient**: a WebGL fragment shader for three-color gradients, rendered to an offscreen canvas and cached, with a Canvas 2D fallback. Add automatic text tone.
5. **Speakers**: uploads, cut-out detection, bottom-aligned placement, name tags.
6. **Background removal**: lazy-load Transformers.js and MODNet from a CDN.
7. **Snap to fit**: framing estimation and the face-size binary search against keep-clear boxes.
8. **Interaction**: drag, wheel zoom and keyboard nudges on the preview, with per-size positions.
9. **State and persistence**: a single design object, `parseDesign` validation, local storage, Preset JSON import and export.
10. **Extras**: headshot styles, kinds, cover and thumbnail layouts, contrast report, video loop, HTML embed, file size limits.

## 11. Moving it into your own repository

1. Unzip `promo-graphics-studio.zip` wherever you keep your projects, and rename the folder if you like.
2. In that folder: `git init`, `pnpm install`, `pnpm dev`.
3. Fill in `src/brand.config.ts` and the other items in section 9.
4. Push to your own Git host and deploy. The included `netlify.toml` builds with `vite build` and publishes `dist/client`; connect the repository to a new Netlify project, or run `netlify deploy` with the Netlify CLI.

## 12. Gotchas

- Don't mutate photo canvases; rebuild them with `withMode` and `withCutout`.
- Background removal: check `navigator.gpu.requestAdapter()`, not just `'gpu' in navigator`. A failed WebGPU attempt leaves the runtime unable to fall back to WebAssembly.
- New saved fields need a default in `parseDesign`.
- TypeScript is strict, with no unused locals or parameters. Import from `src` with the `@/` alias.
- `pnpm lint` reports one existing `react-hooks/set-state-in-effect` error in `src/routes/index.tsx` (loading saved settings in an effect). It's carried over from the original app and doesn't affect the build.
