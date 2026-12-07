# thumbgood

Make it thumb good.

A browser-based generator for livestream, workshop, podcast and video promo graphics in your own brand. Pick your brand kit and what you're making, type the words, add speakers, style it, and download pixel-exact PNGs (or a looping video) in every size at once.

Anyone can use it without an account. Signing in (free, with email, Google or GitHub) adds saved **brand kits** (logo, colors, fonts, starting text and people) and **templates** to start the next graphic from. Drawing, exports and background removal run in the browser; only what you save to your account is stored, in Netlify Database and Netlify Blobs.

[`docs/BLUEPRINT.md`](docs/BLUEPRINT.md) explains how the app works. [`AGENTS.md`](AGENTS.md) is the file-by-file reference.

## Quick start

Requires Node 22.13+ or Node 24, and pnpm.

```bash
pnpm install
netlify dev       # the app with Database and Blobs emulated (Identity sign-in needs a deploy)
```

Other scripts: `pnpm dev` (the app alone), `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`.

The first background removal downloads the model (about 25 MB) from Hugging Face and the runtime from jsDelivr. The browser caches both after that.

## Changing the product

- **Name and description**: `src/app.config.ts`.
- **The starter brand kit** (what signed-out visitors see): `src/brand.config.ts` and `src/brand.logo.ts`.
- **Fonts on offer**: `FONT_LIBRARY` in `src/lib/brand/fonts.ts`.
- **Gradient presets**: `presetParts` in `src/lib/template/gradient.ts`, built from palette slots so every kit gets its own.
- **Saved data**: `db/schema.ts`, then `npx drizzle-kit generate --name <what_changed>`. Netlify applies migrations on deploy.
- **Editor UI colors**: the CSS variables in `src/styles.css`. **Favicon**: `public/favicon.svg`.

## Sizes

| Size            | Pixels    | Use                                   |
| --------------- | --------- | ------------------------------------- |
| Square          | 1200×1200 | Social feeds                          |
| Cover           | 3000×3000 | Podcast and playlist covers           |
| 4:5             | 1080×1350 | Portrait feed posts                   |
| 9:16            | 1080×1920 | Stories and vertical video            |
| Wide            | 1800×941  | Event pages and link previews         |
| 16:9            | 1920×1080 | Stream holding slide                  |
| Social card     | 1200×630  | Open Graph link previews              |
| UI card         | 424×410   | Cards on your site and in apps        |
| Video thumbnail | 1280×720  | YouTube and video platform thumbnails |

## Features

- Four kinds of graphic: event promo, guest showcase, series cover and video thumbnail
- Label, headline, body text and a date line, with automatic fitting and wrapping
- Up to four speakers with photos, name tags and roles, in five headshot styles (Lineup, Group, Spotlight, Tiles, Circles)
- In-browser background removal (MODNet via Transformers.js), a touch-up brush editor, and Mark face for precise framing
- Snap to fit: every face the same size, lined up, and kept clear of the text and logo
- A gradient editor (five modes, three colors, motion and grain) with 24 presets and Shuffle
- Automatic white or dark text with a WCAG contrast report, including dips during the video loop
- Exports: PNG (with optional 5 MB or 2 MB limits), a video loop (MP4 or WebM), an HTML embed of the live gradient, and Preset JSON
- Settings are saved in local storage; photos stay in memory only

## Tech stack

- [TanStack Start](https://tanstack.com/start) with React 19 and TypeScript
- A Canvas 2D renderer (`src/lib/template/`), shared by the preview, thumbnails and exports, plus a WebGL gradient shader
- Tailwind CSS 4 with shadcn/ui components
- Inter and JetBrains Mono (SIL Open Font License, see `public/fonts/`) as placeholder fonts
- Set up to deploy on Netlify (`netlify.toml` and `@netlify/vite-plugin-tanstack-start`).
