# Our Constellation

**Kindred Web Gifts — Catalogue Gift #4**

A single-page, mobile-first digital gift where a sender turns 8–12 shared memories into stars that the recipient taps to connect—revealing a glowing constellation and a closing letter.

It works both as a **live demo** (with a top pill toggle between both editions) and as a **single-config template** for customer orders.

---

## Two Editions (Switched by Config)

### Mode 1 — **Connect the Stars** (`mode: "custom"`)
- A warm twilight sky with 8–12 memories placed along a designed constellation shape (`"heart"`, `"infinity"`, `"dipper"`, `"crown"`, or a custom polyline).
- Quiet intro screen → pulsing next star → smooth gold line-draw animation → native accessible `<dialog>` memory card (title, date label, optional photo & caption) → glowing completed shape, closing message, sender's name, **Replay**, and one-tap revisit for every unlocked star.

### Mode 2 — **The Sky That Night** (`mode: "sky"`)
- Renders the **real night sky** calculated **100% offline** in the browser with `astronomy-engine` and a bundled 5,044-star bright-star catalog derived from Hipparcos / Yale Bright Star data (`public/data/bright-stars.json`, ~150 KB, lazy-loaded only in sky mode) plus faint constellation stick figures (`public/data/constellations.json`, ~18 KB).
- Stereographic zenith-centered projection showing **only stars above the horizon** (plus the Moon phase and bright naked-eye planets when visible above the horizon).
- No external APIs, no API keys, no environment variables.
- Caption underneath: *"The sky over {place}, {date}, {time}"*.
- Memories attach to the brightest well-separated visible stars automatically—or override any memory with a specific `starName` (e.g. `"Vega"`, `"Polaris"`).
- If `sky.time` is omitted, defaults to **9:00 PM local mean solar time** at `sky.longitude`. If `sky.timeZone` (an IANA zone like `"Europe/Rome"`) is provided, civil wall-clock time is converted accurately offline via `Intl.DateTimeFormat` with DST support.

---

## Run Locally

Requires Node.js 20+ (tested on Node 22).

```bash
npm install
npm run dev
```

To verify asset capitalization, TypeScript types, and the production build:

```bash
npm run build
npm run preview
```

---

## How to Create a New Customer Order (Step by Step)

1. **Drop any memory photos into `public/images/memories/`**
   - Use **lowercase, hyphenated filenames** (for example `paris-rain.jpg`).
   - Keep images optimized (JPEG/WebP around 1000–1400 px wide is plenty).
   - Never commit any file over **90 MB** (if adding video in a future version, compress with `ffmpeg -i input.mp4 -vcodec libx264 -crf 28 -preset medium -movflags +faststart output.mp4`).

2. **Open `src/config/constellation.config.ts`** — the *only* file you need to edit for an order.

3. **Disable the demo mode switcher** so the recipient only sees their own gift:
   ```ts
   export const showModePreviewToggle = false;
   ```

4. **Edit `constellationConfig`** (or update `customSampleConfig` / `skySampleConfig` and assign it to `constellationConfig`):
   - `mode`: `"custom"` or `"sky"`
   - `recipientName` / `senderName`
   - `introEyebrow`, `introText`, `beginLabel`
   - `finalTitle`, `finalMessage`, `finalSignOff`
   - `memories`: 8–12 entries, each with:
     - `id`: unique short slug
     - `title`: memory heading
     - `text`: short paragraph
     - `dateLabel` *(optional)*: e.g. `"October 14"`
     - `photo` *(optional)*: path relative to `/public`, e.g. `"/images/memories/paris-rain.jpg"` — **must match exact capitalization**
     - `photoAlt` *(recommended when `photo` is set)*: descriptive alt text
     - `photoCaption` *(optional)*: short italic line under the photo
     - `starName` *(sky mode only, optional)*: pin this memory to a named visible star (e.g. `"Vega"`)
     - `position` *(custom mode only, optional)*: nudge one star manually (`{ x: 0..1000, y: 0..1000 }`)
   - `shape` *(custom mode)*:
     - Preset: `{ preset: "heart" | "infinity" | "dipper" | "crown", closeLoop: true }`
     - Custom polyline: `{ preset: "custom", points: [{ x: 200, y: 300 }, ...], closeLoop: false }`
   - `sky` *(sky mode)*:
     - `date`: `"YYYY-MM-DD"`
     - `time` *(optional)*: `"HH:MM"` 24-hour local time (omit for 9:00 PM local solar time)
     - `timeZone` *(optional)*: IANA zone like `"America/New_York"` or `"Europe/Rome"` for DST-aware conversion
     - `latitude` / `longitude`: decimal degrees
     - `placeLabel`: shown beneath the sky chart
     - `showConstellationLines` / `showPlanetsAndMoon` / `closeLoop`
   - `theme` *(optional)*: override any hex/RGBA color (`skyTop`, `skyMid`, `skyBottom`, `horizonGlow`, `accentGold`, `accentSoft`, `starCore`, `textPrimary`, `textMuted`, `cardBg`, `cardBorder`).

5. **Run the safety check & build:**
   ```bash
   npm run build
   ```
   `npm run build` automatically executes `scripts/check-assets.mjs`, which scans every `/images/...` and `/data/...` reference in `src/` and `index.html` and verifies **exact case-sensitive existence** inside `public/` so nothing 404s on Vercel.

---

## How to Switch Modes

In `src/config/constellation.config.ts`, change:

```ts
export const constellationConfig: ConstellationConfig = customSampleConfig;
// → swap to:
export const constellationConfig: ConstellationConfig = skySampleConfig;
```

During the live demo (`showModePreviewToggle = true`), you can also switch directly in the UI or via `?mode=custom` / `?mode=sky`.

---

## Deploy to Vercel

1. Confirm all files you want live are committed (and not ignored by `.gitignore`). Notice `public/data/bright-stars.json` and `public/data/constellations.json` are committed directly—Vercel needs no build-time download.
2. Push the repository to GitHub/GitLab/Bitbucket (or run `npx vercel`).
3. Vercel automatically detects Vite via `vercel.json`:
   - **Build command:** `npm run build` (runs asset case check → TypeScript check → Vite production bundle)
   - **Output directory:** `dist`
   - **Environment variables:** None required.
4. After deployment, open the live URL on a phone to confirm both the intro and memory photos load cleanly.

---

## Notes on Fonts & Future Audio

- **Fonts:** `Cormorant Garamond` (display serif) and `DM Sans` (body sans) are self-hosted via `@fontsource` so they bundle directly into `dist/` and never break on Vercel or offline previews, with `Georgia` and `system-ui` fallbacks.
- **Audio:** Disabled in v1 per brief. `assets.music` in `constellation.config.ts` and `src/lib/audio.ts` reserve the exact config shape and hook seam so adding an optional ambient track later only requires wiring an `<audio>` element inside `src/lib/audio.ts` and toggling the button already stubbed in `App.tsx`.

---

## Regenerating the Star Catalog (Optional)

The pre-built JSON files in `public/data/` are ready to ship. If you ever want to rebuild them from `ofrohn/d3-celestial`:
1. Place `stars.6.json`, `starnames.json`, and `constellations.lines.json` in `scripts/raw-data/` (git-ignored).
2. Run `node scripts/build-star-catalog.mjs`.

See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for star catalog attribution (BSD-3-Clause).

---

## Assumptions, Limitations & Next Ideas

- **Assumptions made:**
  - Included both complete sample configs and enabled a discreet demo mode toggle (`showModePreviewToggle: true`) so the single deployment works immediately as a Kindred Web Gifts live showcase; real orders simply flip it to `false`.
  - Generated four warm 35mm-style placeholder keepsake photos in `public/images/memories/` (`cafe-rain.jpg`, `train-window.jpg`, `string-lights.jpg`, `coastal-lookout.jpg`) and left the remaining memories text-only so both card layouts are demonstrated.
  - Added a discreet **Pause motion / Resume motion** control in the footer (WCAG 2.2.2) for the twinkling night sky canvas, and automatically paused all ambient/line animations when `prefers-reduced-motion: reduce` is enabled.
  - Used `Europe/Rome` on the Lake Como sample sky config to showcase exact DST-aware local time conversion offline.
- **What could be built next — a two-person, growing constellation (not built yet):**
  - Evolve the static JSON memory array into an append-only timeline stored in a lightweight backend (e.g., Supabase or Cloudflare D1 + R2 for photos) behind a shared private invite link/passcode per couple.
  - Let both partners contribute new stars on future anniversaries ("Add a star"), tagging each star with author, date, optional voice note or photo, and allowing the sky to organically expand into new rings or seasonal clusters while preserving the original founding shape (`v1` core stars in warm gold, newly added memories in soft blush-ivory).
  - Add a subtle "Year view" filter or date scrubber so couples can replay the sky from any milestone night—or export a high-resolution printable poster SVG of their constellation as an add-on product for Kindred Web Gifts.
