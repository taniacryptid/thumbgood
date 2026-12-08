# AGENTS.md

Guide for AI agents and developers working on this codebase.

## What this is

A TanStack Start app anyone can use to make on-brand livestream, workshop, podcast and video graphics. Drawing, exporting and background removal all run in the browser. Signing in is optional (Netlify Identity: email, Google, GitHub). An account adds saved **brand kits** (logo, colors, fonts, starting text, people) and **templates** (saved designs), stored in Netlify Database, with uploads in Netlify Blobs. Signed out, everything else works, and a brand kit can be tried but not saved. The editor is `src/routes/index.tsx`; the API is `src/routes/api.*.ts`.

### Accounts and saving (keep it this simple)

- `src/lib/brand/kit.ts`: the `BrandKit` type and `parseBrandKit`, which every kit goes through (built in, from the server, or edited). `brand.config.ts` holds the three example kits (`EXAMPLE_KITS`, IDs in `EXAMPLE_IDS`, `isExample`), all taniacryptid's brand with Tania as the saved person and host, in feels that match the UI themes, named "vintage paper", "taniacryptid" and "retro bit": `PAPER_KIT` (after the Sakura Chroma template, a retro cassette-package look: cream paper, warm-brown ink as its one dark, stamp red, sakura pink, sunset orange, mustard, grass green and tape blue; light backgrounds with petal blobs and diagonal ribbons; Big Shoulders Display, Albert Sans, JetBrains Mono), `STARTER_KIT` (Midnight, the default and the fallback for missing fields) and `ARCADE_KIT` (a black theme with every channel color from taniacryptid.netlify.app: night and cabinet black, with power-up green as its accent (the `red` slot, so its headlines never look like the taniacryptid kit's red; channel red lives in the `lime` slot, used by the red and teal glow), mustard, teal and hot pink, and pixelated 8-bit backgrounds; its look is fixed and doesn't follow the UI theme; Pixelify Sans, JetBrains Mono, Instrument Sans). Examples are remembered in localStorage by ID only. Kits made from any example go through `fromStarter`, which drops the example person.
- `src/lib/template/brand.ts` holds the **active** kit. `applyBrand(kit)` updates `PALETTE` in place and runs every `onBrandChange` listener. Modules that derive tables from the brand (`draw.ts` fonts, `logo.ts` colors, `gradient.ts` presets, swatches and trios) rebuild them there as `export let` bindings. **The one rule: read brand values at draw time; never copy them into module-level constants.**
- `src/lib/brand/apply.ts`: `prepareBrand` loads a kit's fonts and logo images before it's applied; `recolorDesign` moves the open design's gradient to the same palette slots of the new kit.
- Colors are changed with `ColorSwatchPicker` / `ColorPanel` (`components/account/ColorPicker.tsx`: saturation and brightness square, hue strip, hex field, shades, the kit's other colors, Reset). The active kit in the Start step's kit list shows its colors as these pickers; changes apply live (`recolor` in `index.tsx`), an example becomes an unsaved "My …" copy, and Save or Undo appear until it's saved. The kit editor's color rows use the same picker.
- `src/lib/brand/fonts.ts`: the font library (four bundled fonts plus open-licence fonts loaded from Fontsource on jsDelivr). To offer a font, add an entry.
- `src/lib/brand/uploads.ts`: logos become one-color PNG masks (solid backgrounds knocked out), and "Save to brand" turns a speaker's photo into a person. Both are data URLs until the kit is saved.
- `src/lib/account/`: `auth.ts` (`useAuth`), `api.ts` (fetch helpers; `uploadPending` uploads a kit's data URLs before saving), `useBrandKits.ts` (the kits, the active one, save and delete; the active kit is cached in localStorage).
- Server: `db/schema.ts` (`brand_kits`, `templates`; every row has `owner_id`, the Identity user ID), `src/server/api.ts` (`withUser`: requires sign-in, checks the Origin on writes, scopes every query to the user), `src/server/brands.ts` (validation; deleting uploads no kit uses), `src/server/templates.ts`. Uploads are PNG, JPEG or WebP only (no SVG), at `/api/assets/<user>/<id>`, readable only by their owner.
- Schema changes: edit `db/schema.ts`, then `npx drizzle-kit generate --name <what_changed>`. Netlify applies migrations on deploy. Never apply them by hand.
- Admins (the `admin` Identity role, set in the Netlify dashboard; `isAdmin` in `auth.ts` and `src/server/api.ts`, `withAdmin` on the server) can edit the example kits for everyone: "Edit example for everyone" in the Start step. Edits are rows in `example_kits` (keyed by `EXAMPLE_IDS`), served publicly by `GET /api/examples` and merged over `EXAMPLE_KITS` in `useBrandKits` (`examples`). Saving copies the admin's uploads to `shared/` in Blobs (`src/server/examples.ts`), which `/api/assets/shared/<id>` serves to anyone; reset deletes the row.
- Personal accounts only for now. A workspace table can take over `owner_id` later without changing the JSON in `data` and `design`.

### The sidebar

Five steps in the order a graphic gets made (`components/generator/Steps.tsx`): **Start** (brand kit, kind, start from a template or Preset JSON), **Content** (words and people), **Layout** (thumbnail look, headshot style, wide layout, text and logo placement, snap and fine-tuning positions), **Style** (background, texture and motion, type, logo style, color and size, text and logo colors, accents, black and white), **Export** (contrast check, downloads, save as a template). The brand kit editor (`components/account/BrandKitEditor.tsx`) replaces the steps while open; edits show live and Back reverts. Put a new control in the step where the decision is made.

## Architecture

```
src/
├── app.config.ts             # The product's name, description and saved-settings prefix
├── brand.config.ts           # The starter brand kit: palette, names, fonts, logo, starting text
├── brand.logo.ts             # The starter kit's placeholder logo (sparkle SVG paths)
├── lib/brand/                # BrandKit type and validation, font library, uploads, switching kits
├── lib/account/              # Sign-in state, API client, brand kits hook
├── server/                   # API helpers: auth and ownership, kit and template validation
├── components/account/       # Sign-in dialog, account menu, brand kit picker and editor, templates
├── lib/template/
│   ├── brand.ts              # The active brand kit (applyBrand, onBrandChange), PALETTE, the text colors, luminance and contrast
│   ├── formats.ts            # Output sizes with their layout specs (in output pixels), including Text on top for the wide sizes
│   ├── draw.ts               # Shared drawing helpers: fonts, text fitting, speaker placement for every headshot style, snap to fit, frames
│   ├── framing.ts            # Where the head sits in a photo (measured or estimated), for snap to fit
│   ├── render.ts             # Entry point: transform, hit areas, preview outlines
│   ├── render-2026.ts        # The layout: gradient, logo, label and headline, name tags, contrast report
│   ├── render-thumbnail.ts   # The video thumbnail layout: Screen, Gradient, Banner or Portrait look, big speaker, *highlighted* headline
│   ├── gradient.ts           # GradientSpec, the 7 presets, approved trios, Shuffle, the WebGL shader (with backing), cache, contrast checks
│   ├── export.ts             # Video loop recording, HTML embed, Preset JSON export and import
│   ├── file-size.ts          # Image downloads under a size limit (none, 5 MB, 2 MB): PNG if it fits, else the best JPEG
│   ├── state.ts              # DesignState, Speaker, PhotoAsset types, kinds (applyKind), headshot styles, defaults, localStorage save/load
│   ├── positions.ts          # Copying nudges to same-shaped sizes, and saved default positions (own localStorage key)
│   ├── photo.ts              # Upload decoding, transparency detection, trimming, feathering, monochrome
│   ├── background-removal.ts # Lazy-loads Transformers.js from a CDN and runs MODNet
│   ├── touch-up.ts           # Mask painting, edge shrink/smooth for the touch-up editor
│   ├── team.ts               # The active kit's people (saved headshots), and loading their photos
│   └── logo.ts               # Drawing the kit's mark, full logo and wordmark (paths or images, one color), logo options and colors
├── components/generator/
│   ├── StageCanvas.tsx       # Main preview: drag, wheel zoom, and keyboard nudges for photos
│   ├── SpeakerEditor.tsx     # Per-speaker card: photo, team photo picker, name, role, cut-out toggle, Mark face, Adjust photo, mystery guest, size, mirror
│   ├── FaceMarker.tsx        # Mark face dialog: eye, chin and center guides that set a photo's framing
│   ├── OptionCards.tsx       # Choices as cards with small diagrams (kinds, headshot styles, wide layouts)
│   ├── PhotoTouchUp.tsx      # Dialog with erase/restore brushes for refining a cut-out
│   ├── SizePicker.tsx        # RatioIcon (the old size picker above the preview is no longer used)
│   ├── SizesRail.tsx         # The strip under the canvas: small live thumbnails of every size, grouped by ratio; click one to edit it; Download all
│   ├── GradientPicker.tsx    # The brand gradient swatches, with an "Aa" tone sample
│   ├── GradientEditor.tsx    # Gradient panel (mode, colors with palette popover, stops, shape, Shuffle) and Texture and motion
│   ├── ContrastReport.tsx    # The generator's per-element contrast report
│   └── controls.tsx          # Section, RangeRow, ToggleRow, Segmented, BrandMark
├── routes/
│   ├── __root.tsx            # HTML shell, site metadata, favicon, font preloads; <html class="dark">
│   └── index.tsx             # Generator page: owns all state and export logic
└── styles.css                # @font-face for the brand fonts, UI theme variables, range input styles
public/fonts/                 # Archivo, Libre Franklin Black, Inter and JetBrains Mono woff2 files (SIL Open Font License)
public/speakers/              # Team photo cut-outs (transparent PNGs)
```

### Brand

Everything brand-specific is a `BrandKit` (see Accounts and saving above): the 18 palette slots and their names, the fonts (library IDs), the logo artwork, starting text, people and the logo's black (`logoBlack`). The starter kit is `src/brand.config.ts`. Renderers read the active kit through `brand.ts` (`PALETTE`, `PALETTE_NAMES`, `TEXT_LIGHT`, `TEXT_DARK`, `getBrand()`), `logo.ts` (`logoArt`, `drawLogoPiece`, `LOGO_HEX`) and `draw.ts` (`FONT_*`). The gradient presets are built from palette slots (`presetParts` and `presetsFor(kit)` in `gradient.ts`), so every kit gets its own. `BrandKit.ground` picks the set: `'dark'` (the presets below), `'light'` (`lightParts`: cream and kraft grounds with dark text; three use tape stripes, then a plain cream-to-kraft fade, a tilted red band, a flat orange sleeve and kraft with petal blobs; light kits show one dark, `black`). Light kits also get `paperTexture` in `paintGradient` (a faint halftone dot screen, fibers and aged edges). `GradientSpec.tape` (0 none, 1 corner bundle, 2 bottom band, 3 right-edge strip; Tape stripes under Texture and motion) with `tapeAt` (slides the bundle across its direction, 0.5 is the usual spot), `tapeAngle` (tilt added to the style's angle, ±45°) and `tapeSize` (thickness, 0.4–2×), all clamped in `sanitizeSpec` and edited as Position, Tilt and Thickness under Tape stripes. At the sliders' middle the corner bundle is bold (bars 7.5% of the short side, at −35°, slid toward the corner), and the bottom and side bands use 5% bars. `drawTape` five cassette stripes in lilac, orange, gold, lime and sky via `drawTape`, clipped out of the Backing area. Both run after the shader, so the contrast checks (which sample `paintGradient`) see them, and live frames for light kits or taped specs skip the bare WebGL canvas. The HTML embed shows neither or `'neon'` ("8-bit" in the editor; `neonParts`, the Arcade kit's: a purple synth sunset first, so it's the kit's default background, then hard stripes and bands, a red and teal glow, waves, flat black and a green glow). Arcade's Soft light (`mist`) equals its Light, so its 9 shown colors are black, ink, white, red, purple, gold, turquoise, lime and lilac. The kit list's icon (`kitIcon` in `BrandKitPicker.tsx`) sketches the kit's default background with the logo in its accent. Linear angles: 0° runs top to bottom, so a hard band near the bottom uses a small angle (a few degrees tilts it). Neon kits also draw every background 8-bit: `paintGradient` runs `pixelate` (about 160 big pixels on the short side, a 4×4 ordered dither to 7 levels per channel, like the site's TV shader), so live frames skip the bare WebGL canvas for them. The HTML embed isn't pixelated. All three sets are in the same order, so `recolorDesign` moves a preset to the same preset of the new kit). The brand kit editor sets it under Colors (Backgrounds). A kit shows only the colors it uses, 5 to 9: `KIT_COLORS[ground]` / `kitColors(kit)` in `kit.ts` (the text and box slots plus the ones that set's presets are built from). The kit list's swatches, the kit editor's color rows, the gradient editor's palette popover and the ring color choices all use it; the other palette slots stay in saved data but aren't shown. A test checks every preset color is in the kit's colors. Keep it in step when a preset uses a new slot. The editor's own UI colors are in `styles.css`; bundled font files are in `public/fonts/`. The look notes below describe the starter kit. See `docs/BLUEPRINT.md`.

The palette keys (`black`, `ink`, `sky`, …) are slot IDs, not promises about hue (the brand editor shows the main ones by role: Dark, Deep, Light, Soft light, Accent, Dark accent, Bright accent). Keep `black` and `ink` very dark and `mist` and `white` very light: text is `white` or `black`, and boxes, circles and tags use `black` to `ink`.

Some identifiers still carry "2026" from the app's first brand (`renderBrand2026`, `analyze2026`, `render-2026.ts`, and the saved fields `logo2026`, `adjust2026`, `tag2026`). They're just names; renaming saved fields would need a migration in `parseDesign`.

The layout follows a gradient-generator design: a brand palette, 24 presets and a WebGL shader, editable `GradientSpec` settings, Shuffle, motion, logo options, typography (a mono label at 0.1em tracking, a sans headline at −0.025em in a choice of weight, sans 400 body, 8% edge margin), Backing, the contrast report, and exports (Preset JSON follows that generator's shape). The title is the small label and the subtitle is the headline; with no subtitle, the title becomes the headline.

- The look follows an action movie poster: white text, a bold Poster red headline, and lots of night black and midnight navy. There are 7 presets (`PRESET_PARTS`): the default (`DEFAULT_GRADIENT`, night black with a red glow low behind the speakers), flat black and navy, black into deep blue, navy with a hard red band, flat red and a blue glow. A hard edge is three stops at the same spot (`edge()`, `isHardEdge`); flat presets use one color three times. `shuffleGradient` makes a hard-edged shape 25% of the time. The sidebar calls the section Background.
- Type: the label (title) is Archivo Bold (`FONT_LABEL`, `LABEL_WEIGHT`, the kit's `fonts.label`), on the thumbnail's series name too. The headline is always Libre Franklin Black (`headlineFont: 'display'`, `FONT_DISPLAY`, `DISPLAY_WEIGHT`, the kit's `fonts.display`), a free stand-in for Franklin Gothic Heavy and Helvetica Black, which can't be bundled. The sans and mono headline options and the weight picker were removed; `parseDesign` opens saved `'sans'` or `'mono'` designs on the display font, and `headlineWeight` is only kept for Preset JSON. Body, details and name tags are Inter and JetBrains Mono.
- `DesignState.headlineRed` (on by default) sets the headline in `PALETTE.red` when red reaches 3:1 there (`redHeadline` in `render-2026.ts`, using `areaContrastHex`, or against the title box); otherwise the headline keeps the text color. The contrast report rates it in red. Thumbnails ignore it.
- `DesignState.gradientSpec` is the gradient in use. Presets are copied in with `presetSpec`; `matchPreset` finds which preset a spec still is (−1 once edited). Saved designs from before editing stored a preset number in `gradient` plus the global `grain` multiplier; `parseDesign` converts them. Grain is `gradientSpec.grain`.
- Imported or saved specs always go through `sanitizeSpec`. Colors go through `normalizeColor` (hex or palette key/name). The UI allows any hex, as the generator does, but shows an on-brand note using `isOnBrand` (the trio, in any order, is one of the presets'). `shuffleGradient` only picks approved trios.
- Motion: `RenderOptions.t` is the point in the loop (radians). The page keeps the paused frame in `time` (thumbnails and the contrast report) and the playing frame in `timeRef` (exports). Playing frames pass `live: true`, which skips the gradient cache, and `toneT` (the paused frame) so the text color doesn't flicker. The video loop renders the full artwork per frame in real time through `MediaRecorder`.
- Text color: with `textTone: 'auto'`, `pickTone` uses the generator's check (the contrast 90% of each text area reaches, against 3:1 for the headline and logo and 4.5:1 for small text) on the frame shown. `analyze2026` builds the report for the selected size: ratios for the frame shown (what PNGs export), plus each element's lowest ratio through the loop (`'loop'`, 8 frames, as the generator samples) so video dips can be flagged.
- Backing is a scrim, mixed into the gradient by the shader (`Scrim`), dark behind white text and white behind dark text, over the union of the text areas plus 5% of the short side.
- Logo: the artwork is a sparkle placeholder (`brand.logo.ts`) until a real logo exists; every logo style works with it. `logoColor` is `'auto'` (white or pure black, by `pickTone` on the logo's corner), `'white'`, `'black'` (pure the kit's `logoBlack`, not the text's Night black) or `'red'` (`PALETTE.red`); `logoHex` turns it into the color drawn and checked (`areaContrastHex`). The tile's mark is black, or red when Red is chosen (`tileMarkColor`). `logoPosition` (corner) and `logoSize` (the mark's height as a share of the short side; the full logo is `scale` × that, from `brand.logo.ts`). Text moves clear of the logo only when the logo sits over the text column. `logoBesideLabel` ("Next to the label", shown for Top center text) sets the logo beside the label instead, the two centered together as one row (`logoBesideLabel()` in `render-2026.ts` says when it applies: Top center, a logo, and a label). The label's width shrinks to make room, the row is as tall as the taller of the two, the logo takes the text color (and is inside the title box and the backing), and with no label the logo stays in its corner.
- Text position: `textPosition` `'auto'` uses the layout's `text.anchor`; `'center'` also centers the text horizontally in its column.

Gradients are rendered with one shared WebGL context at the output's device-pixel size and still frames are cached (LRU). Without WebGL, a Canvas 2D approximation is drawn instead. The HTML embed (`embedHtml`) inlines the same shader.

### Kinds

`DesignState.kind` is what the graphic is for: `'event'` (event promo), `'showcase'` (guest showcase), `'cover'` (series cover) or `'thumbnail'` (video thumbnail). `KIND_FORMATS` and `ratiosFor` (`formats.ts`) give each kind its sizes: Cover alone for `'cover'`, Video thumbnail alone for `'thumbnail'`, every other size for the rest. The sizes strip and Download all sizes only show the kind's sizes, and the page derives the selected size so it's always one of them. The sidebar adapts: Series cover hides Layout and Speakers and renames the fields (Show name, Episode topic, Episode number); the episode field only shows for covers.

`applyKind` switches kinds. Photos are in color by default (`blackAndWhite: false`). Entering the video thumbnail sets color photos and the logo in the top right and keeps the default gradient (its dark ground suits the white headline); leaving it puts the logo back and keeps the photos as they are. Entering the showcase sets Circles, the title box, Text on top, Top center, the logo tile in the top right and color photos. Leaving it puts those back. Switching kinds or sizes never changes the background (`gradientSpec`); a test checks it. Text that is still a kind's default text (`KIND_TEXT`) is replaced by the new kind's; typed text is kept.

### Headshot styles

`DesignState.headshots` arranges the speakers, in `placeSpeakers` (`draw.ts`), within the layout's speaker band:

- `lineup`: snap to fit as below, spread evenly. Neighbors' heads may overlap 15%. One speaker in a band beside the text sits at 58% across it.
- `group`: snap to fit in a tighter cluster (90% of the band for 3+), the middle speakers 8% larger and drawn in front (`z`), heads may overlap 30%.
- `spotlight`: the first speaker as a large snapped cut-out (1.35× `faceHeight`) that may run off the side, the others in small circles to its side on the bottom.
- `tiles` and `circles`: framed photos (`PhotoFrame`), in one row or two (whichever is larger), centered in the free area under the text and logo (`freeArea`). Circles in one row alternate up and down. `inFrame` centers the face in the frame; photos that aren't cut-outs are enlarged to cover it. Circles are dark (Off-black to Night) with a glowing ring in `ringColorOf(s)` (the chosen palette color, or with Auto the most colorful gradient color with 3:1 against Off-black); `popOut` shows cut-outs larger with the head over the ring. Tiles take the gradient's colors in turn (`tileColorsOf`).

Framed placements carry `frame` and `tagCenterY` (the tag sits across the frame's bottom edge), and their hit area is the frame. Nudges move and resize the frame. `Speaker.mystery` exports a question mark in a frame that has no photo. `renderTemplate` lists hit areas in draw order (`byDrawOrder`) so the stage picks the one on top. Snap to fit applies to Lineup and Group; the other styles always place photos automatically.

### Title box and text

`DesignState.titleBox` sets the text in a rounded box (Off-black to Night with light text, or white to Mist when the text color is Off-black) with an edge and glow in the ring color. The box is inset from the column, is the text's keep-clear area, replaces Backing, and its contrast in the report is against the box colors. `textPosition: 'topcenter'` anchors the text to the top and centers it on the canvas when the speakers are below the text.

### Wide layouts

`DesignState.wideLayout` is `'side'` (default, text bottom left and speakers on the right) or `'top'` ("Text on top": text across the top under the logo, speakers in a band below it). It only affects sizes with a `layout.textOnTop` spec (Wide, 16:9, Social card); every other size always has the text on top. Always read a size's layout through `layoutOf(f, s.wideLayout === 'top')` (the `layout` helper in `render-2026.ts`), never `f.layout` directly, for anything about the text or speakers. Both layouts share the same photo nudges and tag offsets. Choosing a layout while a non-wide size is selected switches the preview to Wide.

### Name tags

- Each speaker has tag offsets per size (`Speaker.tag`). `placeTag` (`draw.ts`) puts a tag at its usual spot under the face, moves it by `SpeakerPlacement.followY` (how far the chin moved because of photo nudges) and by the offset, and keeps it on the canvas. So tags stay attached when the photo moves and can still be dragged clear of a chin.
- Renderers return `Drawn` (`placements` and tag hit areas); `renderTemplate` returns both `speakers` and `tags`. On the stage, tags are hit-tested before photos, dragging snaps back within 18px of the attached spot, and Alt with the arrow keys (or the arrows after clicking a tag) moves the selected tag. Snap all photos back doesn't reset tags; each speaker card has its own Tag reset.

### Rendering

- `renderTemplate(ctx, formatKey, state, { scale, photos, preview })` draws one size. All geometry is in the format's own pixels (for example 1800×941). The function applies `setTransform(scale…)`, so the same code serves the HiDPI preview, small thumbnails, and full-size exports (`renderToCanvas`).
- Draw order: background, then photos (if behind), text, photos (if in front), name tags, logo.
- Canvas `shadowBlur` ignores the transform, so blur values are multiplied by the current scale. Keep this in mind when adding shadows.
- `preview: true` adds placeholder silhouettes for speakers without photos and a dashed outline for the hovered or dragged photo. Exports never include these.
- Image downloads go through `fitToLimit` (`file-size.ts`) with the Export section's file size limit (saved in its own `localStorage` key, not in `DesignState`). With a limit, the PNG is kept if it fits; otherwise the highest JPEG quality from 0.95 down to 0.6 that fits at full size (binary search), and only if none does, smaller sizes. Limits are decimal (2,000,000 bytes), so files pass both MB and MiB checks. The file name's extension and dimensions follow what was saved.

### Layout specs

`FORMATS[*].layout` holds the edge margin, the text column, and the speaker band for each size, in output pixels. Square and Wide follow the reference artwork (square 1200×1200, wide 1800×941). Text uses the sans font's cap height (`CAP_HEIGHT` in `brand.config.ts`). Speakers are spread evenly across `[left, right]`. With snap to fit off, photos are bottom-aligned and fit within `photoHeight` and 1.12× the slot width (or `widthFit`), then the per-format `adjust` (x, y, scale) is applied.

### Snap to fit

`DesignState.snap` (on by default) places photos by face instead of by photo size, in `snapSpeakers` (`draw.ts`):

- Every speaker gets the same face size, measured from eye line to chin, so tight and loose crops match. The size depends on the speaker count: `faceFor` multiplies the layout's `faceHeight` (the size for two) by `FACE_BY_COUNT` (1.25, 1, 0.88, 0.78 for one to four). The face is centered in its slot and the chins line up just above the name tags (`chinMax`).
- The face size is the layout's `faceHeight`, or the largest size below it that keeps each head and its shoulders clear of the `keepClear` boxes (the text blocks and logo, which the renderers lay out before placing photos) and keeps neighbors' heads apart. A binary search finds it, so longer text gives smaller photos automatically.
- A photo cropped too close under the chin to reach the bottom edge gets `extendTo`: its bottom rows, softened sideways, are stretched down to the edge (up to 0.75 of the face height). Hit areas and the drag outline include that strip.
- `adjust` nudges apply on top of the snapped spot: scale works around the face and keeps the photo on the bottom edge. Resetting the nudges is "snap back". On the stage, a drag that ends within 18px of the snapped spot snaps to it, and wheel zoom settles at 100%.
- Head positions come from `PhotoAsset.framing` (fractions of `source`; `displayFraming` converts them for the trimmed cut-out). People have their `framing` saved in the kit. For uploads, `estimateFraming` guesses from the cut-out's outline, where the silhouette widens into the shoulders. Photos without a cut-out use `PORTRAIT_FRAMING`. Mark face (`FaceMarker`) lets the user set the eye line, chin and face center; `framingFromGuides` builds the framing and the page stores it with `framingMeasured: true` (session only, like photos).

### Photo positions

`positions.ts`: Use in (similar sizes) copies the selected size's nudges and tag offsets, scaled, to the other sizes in its ratio group (Square and UI card, Wide and Social card). Save as my default stores every speaker's nudges and tag offsets per headshot style and speaker count under its own `localStorage` key; they're applied when speakers are added or removed or the style changes while nothing has been moved (`allAtDefault`), or with Use my default.

- Designs saved before snap to fit existed open with snap on and their nudges cleared, because those nudges were made against the old fixed size.

The text column is anchored to the top under the logo for Square, 4:5, 9:16 and UI card, and to the bottom margin for Wide, 16:9 and Social card (to the top in their `textOnTop` variant). With no speakers, the text uses the full width.

There are eight sizes: Square, Wide and 16:9 from the livestream artwork, the gradient generator's 4:5, 9:16, Social card (`og`) and UI card (`card`), whose layouts are scaled from Square and Wide, and Cover (`cover`, 3000×3000). `export.ts` maps our size keys to the generator's in Preset JSON (Cover maps to `square`).

### Video thumbnail

Video thumbnail (`thumb`, 1280×720, in the 16:9 group) is the only size with `layout.thumbnail` (`isThumbnail`), and `renderTemplate` draws it with `renderThumbnail` (`render-thumbnail.ts`) instead of `renderBrand2026`. It's modeled on conference-talk thumbnails:

- The background is always the brand gradient from the shader (`getGradientCanvas`, with grain, motion and the Backing scrim), as in the other layouts; nothing is painted over it except the elements below.
- `thumbLook`: `'gradient'` (the default) adds a large brand mark at 14% in the series name's color. The Screen look (screenshot, terminal and code cards, snippets) was removed; `parseDesign` opens saved `'screen'` designs on `'gradient'` and drops `thumbCard` and `thumbCardText`.
- `'banner'` (modeled on talk thumbnails with a lower-third title) sets the headline on one line across the frame when it fits at 70% of the base size, two lines otherwise, on a full-width Off-black band (`HeadlineLayout.band`) that ends at 90% of the height, so the speaker shows below it and players' duration badges don't cover it. The letters are a horizontal gradient of `bannerColors(s)`: the trio's colors with 3:1 against Off-black, in order (from White when only one passes, White to the accent when none do). Faces shrink and sit so chins stay above the band. Backing isn't used there (the band does that job), and the report rates the headline against the band.
- `'portrait'` puts the speakers large (1.12× the face, eyes at 42%) on one half (`sideOf`: Center counts as Left, and the page offers only Left and Right) and fades the photos into the gradient at the middle. `layoutStackedHeadline` stacks the headline in the other half (`portraitColumn`), each line at the size that fills the column (`HeadlineLayout.perLine`; a short line at most 2.4× the smallest), centered in the height under the series name and logo. It picks one to three lines by the largest type, favoring fewer lines, and typed line breaks set the stack exactly. Auto picks the headline's color on the gradient there.
- The speakers stand large (`faceHeight` is the face for one speaker, smaller for more) around `thumbSpeaker` (left, center or right), eyes a third of the way down, lowered only to clear the series name and logo. Nudges zoom around the eyes. Name tags aren't drawn. `thumbOutline` (on by default) adds a white sticker outline to cut-outs, drawn through a scratch canvas with the shadow.
- Colors (`planThumbnail`): with `textTone: 'auto'`, the series name and the logo each get `pickTone` over their own areas. The headline stays white whenever there are speakers behind it (it sits over them), with a shadow and the Backing scrim behind it; only on the bare gradient is it picked. Entering the kind sets `backing` to `THUMB_BACKING` when it was 0, and leaving takes it back to 0 when it's still that. `analyzeThumbnail` builds the contrast report (the page calls it instead of `analyze2026`, which returns null for thumbnails).
- The headline's words in `*asterisks*` go on tilted accent chips (`ringColorOf`, so they have 3:1 with Off-black text). `fitHeadline` picks the fewest lines (two, or three with two typed line breaks), then the most even break that doesn't split a chip, then shrinks. The other layouts strip the asterisks (`plainText`).
- The series name sits in the top corner opposite the logo. With `thumbLabelBox` (on by default) it's in an outlined box with `details` set into the box's top edge; off, it stands on its own with `details` above it as a small label. The logo is 1.5× `logoSize`, only uses the top corners, and is centered on the series name's row. The page hides Layout, text position and the title box for thumbnails.

### Cover

Cover is a podcast and playlist cover in the 1:1 group, and the only size with `layout.cover` (`isCover`). `forSize` in `render-2026.ts` drops the speakers, body and date line for it, so the label (show name) and a very large headline (about 13% of the height) sit on the bottom margin. `DesignState.episode` (for example "EP 12") is drawn in the mono font in the top corner away from the logo (`layoutEpisode`), shares the text color, pushes top-anchored text down, and has its own row in the contrast report; Backing doesn't cover it. While Cover is selected, the speaker cards edit Square's nudges.

Sizes are grouped by aspect ratio in `RATIOS` (`formats.ts`): 1:1, 4:5, 9:16, 16:9 and 1.91:1. A size goes in the group nearest its own shape (UI card, 424×410, is 1:1), within 4%, which a test checks. `FORMAT_ORDER` is derived from `RATIOS`, and the size picker, the sizes rail and Download all sizes follow it. `SizePicker` remembers the size last picked in each ratio.

Sizes with their own layout (Cover and Video thumbnail) are only offered by their own kind.

To add a size, add a `FormatKey`, a `FORMATS` entry with its `layout` (including `bodySize`, the speaker band's `faceHeight`, and `textOnTop` for a landscape size), a slot in `defaultAdjust()` in `state.ts`, the key in its `RATIOS` group (or a new group), and its mapping in `export.ts`.

### Photos

- Uploads are downscaled to 1600px on the long side. If more than 3% of pixels are transparent, the upload is treated as a cut-out and trimmed.
- Otherwise, when automatic removal is on, `removeBackground` runs MODNet (Apache-2.0) through Transformers.js 3.8.1, imported at runtime from jsDelivr with `/* @vite-ignore */` so it isn't bundled. It uses WebGPU only when `navigator.gpu.requestAdapter()` returns an adapter, and WebAssembly otherwise. A failed WebGPU attempt leaves the runtime unable to fall back, so don't go back to checking only `'gpu' in navigator`.
- `PhotoAsset.cutoutFull` is the cut-out at the source's size, untrimmed. The touch-up editor paints into a mask the same size as `source` (starting from `cutoutFull`, or fully opaque when there's no cut-out) and shows `source` clipped by that mask, so Restore brings back original pixels. Applying it goes through `withCutout`.
- People: a `Speaker.teamId` links a speaker to one of the active kit's `people` (`team.ts`, `teamMembers()`). The page loads that photo whenever the linked speaker has no matching photo, so people's photos survive reloads even though uploads don't. Uploading or clearing a photo sets `teamId` to `null`. Saved designs without a `teamId` key are matched to a person by name. New designs start with the kit's host (`hostId`), or one blank speaker. People are added with Save to brand on a speaker card, which stores the cut-out (uploaded when the kit is saved) and its `framing`.
- `PhotoAsset.display` holds the canvases the renderer draws, in color and monochrome. Photos that keep their background have faded edges (`featherEdges`) so they blend into the gradient; `display.framed` is the same without the fade, and circles and tiles (`inFrame`, including Spotlight's small circles) always draw it, so frames never show a dark blur. Rebuild them with `withMode` and `withCutout`; don't mutate the canvases.
- Photo adjustments: `Speaker.tone` (`PhotoTone`: brightness, contrast and saturation, each −100 to 100, 0 is unchanged) is saved with the design, so team photos keep it across reloads. `speakerItems` (`draw.ts`) draws every photo through `applyTone` (`photo.ts`), which caches the adjusted canvas per source canvas (latest tone only) and returns the canvas itself for a neutral tone. The speaker card's Adjust photo panel edits it for every size; Saturation is hidden in black and white.
- Photos are React state only. They're never persisted or uploaded, except people saved to a brand kit. `saveDesign` saves everything else, and Preset JSON contains the same (no photos). Touch-up edits are part of the photo, so they also last only for the session.

## Conventions

- Every color in the artwork comes from `PALETTE` (the active brand kit), and the gradient presets are the brand's approved three-color trios. Add colors to the palette rather than hard-coding hex values in renderers.
- Logo artwork comes from `brand.logo.ts` and is drawn unmodified, in one color.
- Saved and imported designs go through `parseDesign` in `state.ts`, which fills in and clamps every field. Add new fields there with a default.
- The UI chrome uses the CSS variables in `styles.css`. There are three themes (`src/lib/ui/theme.ts`, `ThemeToggle` in the header): Paper (light), Midnight (the default, `:root`) and Arcade (dark, following taniacryptid.netlify.app: power-up green accent with a glow, Pixelify Sans for `h1`, section labels (with a `+`) and primary buttons, the same rounded corners as the other themes, hard 3px pixel drop shadows on primary buttons, accent slider knobs, scanlines on UI surfaces only, the channel stripe). Arcade's accent is fixed at power-up green (`--ui-accent`, `--arcade-glow`), with no channel picker; brand kits never follow the UI theme. The themes override the variables under `:root[data-theme=…]`. Only Paper drops the `dark` class. Use the variables, never hard-coded UI colors.
- Read `localStorage` inside `useEffect`, never during render, because pages are server-rendered first.
- TypeScript is strict, with no unused locals or parameters.
- Import from `src` with the `@/` alias. Components use PascalCase file names.

## Commands

```bash
pnpm dev        # Vite dev server on port 3000
pnpm build      # Production build
pnpm typecheck
pnpm lint
pnpm test
```
