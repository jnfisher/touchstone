---
id: U-002
title: Mascot and brand assets
model: sonnet
phase: 7
depends: []
touches:
  - web/src/lib/components/brand/
  - web/src/lib/assets/favicon.svg
  - web/static/icon.svg
  - web/static/manifest.json
  - web/src/app.html
  - README.md
---

## Goal
touchstone has a face: the mark (a dark pebble with a diagonal gold streak), Basil the assayer's
pebble in four poses, and a wordmark, as hand-drawn SVG components under
`web/src/lib/components/brand/`; the Svelte logo is gone from the favicon; the app has an icon
and a manifest. Closes the "no identity ... the Svelte logo as favicon" part of F11. Placing the
wordmark and the poses in the shell and the states is U-010 and U-050.

## Read
- `docs/ui-overhaul.md`: "Decisions" 1, "Direction", "Mascot and brand".
- `web/src/lib/assets/favicon.svg` (the Svelte logo, replaced in place) and
  `web/src/routes/+layout.svelte` lines 1-5 and 88-91 (`import favicon from
  '$lib/assets/favicon.svg'` and `<link rel="icon" href={favicon} />`: the path must keep working;
  do not edit the layout).
- `web/src/app.html`, `web/static/` (only `robots.txt` today), `README.md`.
- `bin/touchstone/src/web.rs` `mime_for`: `.svg` and `.json` are served with the right type, which
  is why the manifest is `manifest.json`.
- `web/src/lib/components/ui/button/button.svelte` for the component conventions (`cn`,
  `class` prop, `data-slot`).

## Do
The drawing is fixed below; do not redesign it. All shapes live in a `0 0 64 64` view box.

1. `web/src/lib/components/brand/basil.ts` (data, no Svelte):
   - `export const VIEW_BOX = '0 0 64 64'`
   - `export const STONE_PATH = 'M30 7C46 5 59 17 58 33C57 48 46 58 31 58C16 58 6 47 6 32C6 18 15 9 30 7Z'`
   - `export const STREAK_PATH = 'M14 30L33 13'`
   - `export const POSES = ['assaying', 'dozing', 'stumped', 'working'] as const` and
     `export type Pose = (typeof POSES)[number]`
   - `export type Paint = 'stone' | 'edge' | 'streak' | 'eye'`
   - `export const BRAND: Record<Paint, string>` = `var(--brand-stone)`,
     `var(--brand-stone-edge)`, `var(--brand-streak)`, `var(--brand-eye)`
   - `export const BRAND_HEX = { stone: '#232b31', edge: '#55626a', streak: '#e3b341', eye:
     '#e6eaec', ground: '#14181b' } as const` (for the standalone files, which cannot read CSS
     variables; these are the dark values of the same tokens).
   - `export type Part = { tag: 'circle'; cx: number; cy: number; r: number; fill?: Paint;
     stroke?: Paint; width?: number } | { tag: 'path'; d: string; stroke: Paint; width: number }`
   - `export const FEET: [number, number, number, number][] = [[22, 58.5, 6.5, 3.5], [41, 58.5,
     6.5, 3.5]]` (cx, cy, rx, ry; filled with `edge`, drawn before the stone)
   - `export const POSE_PARTS: Record<Pose, Part[]>`, drawn over the stone in this order:
     - `assaying` (both eyes open, loupe raised to the right eye): circle 25,38 r 3.2 fill
       `eye`; circle 41,38 r 3.2 fill `eye`; circle 41,38 r 7.5 stroke `streak` width 2.5;
       path `M46.5 43.5L53 50` stroke `streak` width 3.5.
     - `dozing` (eyes closed, loupe lowered): path `M21.5 38q3.5 3 7 0M37.5 38q3.5 3 7 0`
       stroke `eye` width 2.2; circle 50,51 r 5 stroke `streak` width 2.5.
     - `stumped` (worried brows, flat mouth, loupe lowered): circle 25,39 r 3.2 fill `eye`;
       circle 41,39 r 3.2 fill `eye`; path `M20.5 32.5L28 30.5M45.5 32.5L38 30.5` stroke `eye`
       width 2; path `M29.5 48h7` stroke `eye` width 2; circle 50,51 r 5 stroke `streak`
       width 2.5.
     - `working` (left eye squinting, loupe raised): path `M21.5 38.5q3.5 -3 7 0` stroke `eye`
       width 2.2; circle 41,38 r 3.2 fill `eye`; circle 41,38 r 7.5 stroke `streak` width 2.5;
       path `M46.5 43.5L53 50` stroke `streak` width 3.5.
2. `brand/Mark.svelte`: the stone and the streak, no face. Props `size: number | string = 24`
   (width and height; a number is pixels), `title?: string`, `class?: string`. An `<svg
   data-slot="mark" viewBox={VIEW_BOX}>` with the stone (`<path d={STONE_PATH}>`, fill
   `BRAND.stone`, stroke `BRAND.edge`, `stroke-width="3"`, `stroke-linejoin="round"`) and the
   streak (`<path d={STREAK_PATH}>`, no fill, stroke `BRAND.streak`, `stroke-width="6"`,
   `stroke-linecap="round"`). With `title` it has `role="img"` and a `<title>`; without, it is
   `aria-hidden="true"`.
3. `brand/Basil.svelte`: props `pose: Pose = 'assaying'`, `size: number | string = 96`,
   `title?: string`, `class?: string`. An `<svg data-slot="basil" data-pose={pose}>` drawing, in
   order: the two `FEET` ellipses, the stone and streak exactly as in `Mark`, then
   `POSE_PARTS[pose]` (all strokes `stroke-linecap="round"`, `fill="none"` on stroked parts).
   Same `title` rule as `Mark`. In the `working` pose the streak path has the class
   `basil-streak`, set with the directive `class:basil-streak={pose === 'working'}` (a class
   built in an expression makes the compiler report the selector as unused, and warnings fail
   the check from U-052b on). It is animated in the component's `<style>`: opacity 1 to 0.45
   and back, 1.2 s, ease-in-out, infinite, alternate; inside `@media (prefers-reduced-motion:
   reduce)` the animation is `none`.
4. `brand/Wordmark.svelte`: props `size: 'sm' | 'md' = 'md'`, `class?: string`. A `<span
   data-slot="wordmark" class="inline-flex items-center gap-2 font-display font-bold
   tracking-tight">` holding `<Mark>` (22 px for `md`, 18 px for `sm`, decorative) and the text
   `touchstone` (`text-lg` for `md`, `text-base` for `sm`).
5. `brand/index.ts` exports `Mark`, `Basil`, `Wordmark`, `POSES` and the type `Pose`.
6. `web/src/lib/assets/favicon.svg` (same path, new content): a standalone `<svg
   xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` with `<title>touchstone</title>`,
   the stone and the streak as in `Mark` with the `BRAND_HEX` colours (stone, edge, streak).
7. `web/static/icon.svg`: a standalone 64-unit square app icon: `<title>touchstone</title>`, a
   full `<rect width="64" height="64" fill="#14181b"/>`, then the mark inside `<g
   transform="translate(9.6 9.6) scale(0.7)">` (keeps it inside a maskable icon's safe zone),
   `BRAND_HEX` colours.
8. `web/static/manifest.json`: `{"name": "touchstone", "short_name": "touchstone", "start_url":
   "/", "display": "standalone", "background_color": "#14181b", "theme_color": "#14181b",
   "icons": [{"src": "/icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any
   maskable"}]}`.
9. `web/src/app.html`: `<html lang="en" class="dark">` (dark is the default theme, so the first
   paint matches it; the theme store in `+layout.svelte` removes the class for a saved light
   choice), and in `<head>` before `%sveltekit.head%`: `<meta name="theme-color"
   content="#14181b" />` and `<link rel="manifest" href="%sveltekit.assets%/manifest.json" />`.
   Do not add a second `rel="icon"` link; the layout's stays the only one.
10. `README.md`: directly under the `# touchstone` heading add `<img src="web/static/icon.svg"
    alt="The touchstone mark: a dark pebble with a streak of gold" width="96" align="right">`,
    and immediately before the `## Install` heading add one short paragraph: the name is the
    assayer's touchstone, a slab of dark stone that gold is rubbed across to show its quality,
    and the pebble with eyes in the app is Basil. Change nothing else in the README.
11. `web/src/lib/components/brand/brand.test.ts` (new; Vitest runs in Node with no DOM, so the
    test reads data and source text). Raw text comes from `?raw` imports: `./Mark.svelte?raw`,
    `./Basil.svelte?raw`, `./Wordmark.svelte?raw`, `$lib/assets/favicon.svg?raw`,
    `../../../../static/icon.svg?raw`, `../../../app.html?raw`; the manifest is a JSON import of
    `../../../../static/manifest.json`. Cases:
    - `four poses`: `POSES` is exactly `['assaying', 'dozing', 'stumped', 'working']`; every pose
      has at least two parts; every part paints with `eye` or `streak` only; every coordinate of
      a circle (and of `FEET`) is within 0..64.
    - `components draw with brand tokens only`: `BRAND` is the four `var(--brand-...)` strings;
      none of the three component sources matches `/#[0-9a-fA-F]{3,8}\b/`, `/rgba?\(/` or
      `/oklch\(/`; `Basil.svelte` contains `prefers-reduced-motion`.
    - `standalone files carry the same mark`: both SVG files contain `STONE_PATH`, `STREAK_PATH`
      and a `<title>`; the set of hex colours in `favicon.svg` is `{stone, edge, streak}` of
      `BRAND_HEX` and in `icon.svg` the same plus `ground`; neither contains `svelte`.
    - `manifest and shell`: the manifest's `name` is `touchstone`, `icons[0].src` is `/icon.svg`,
      `background_color` is `BRAND_HEX.ground`; `app.html` contains `class="dark"`,
      `rel="manifest"` and `name="theme-color"`.
    If `svelte-check` cannot type a `?raw` import, add `/// <reference types="vite/client" />`
    as the first line of the test.

Constraints that bite here:
- The four `--brand-*` tokens are defined by U-001a in `web/src/app.css`, which runs in parallel.
  Do not edit `app.css`; in this worktree the variables may not exist yet, which no check here
  depends on.
- Component colours come only from `BRAND` (theme tokens). The three standalone files
  (`favicon.svg`, `icon.svg`, `manifest.json`) and `theme-color` are the exception: a file the
  browser loads on its own cannot read the page's CSS variables, so they carry `BRAND_HEX`.
- Hand-drawn SVG only: no generated or traced art, no raster images, no `<text>` in an SVG.
- Do not edit `web/src/routes/+layout.svelte` or any other component. No data-testid is added or
  removed (the brand components carry `data-slot` and `data-pose`); no existing test changes.
- `tools/guard.sh` file types: only `.svelte`, `.ts`, `.svg`, `.json`, `.html`, `.md` are added
  or changed.

Decisions
- The geometry above was drawn and checked at 16, 24, 32, 48 and 160 px on both page
  backgrounds before this card was written; it is the design, not a starting point.
- The loupe is drawn in the streak colour (a brass loupe), so Basil stays at three flat colours
  plus the eye colour.
- The favicon is one look for both browser themes: a dark stone with a lighter edge reads on
  light and dark tab strips, and the streak carries the identity.
- No PNG icons: nothing in the repository can rasterise without a new tool, and the browsers
  the app targets accept an SVG manifest icon. iOS home-screen icons are a follow-up.
- `class="dark"` and `theme-color` are set here rather than in U-001a so that one wave-1 card
  owns `app.html`.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/components/brand/brand.test.ts` passes with the four cases.
- `grep -rn "svelte-logo\|ff3e00" web/src web/static` prints nothing.
- `grep -rnE "#[0-9a-fA-F]{3,8}\b" web/src/lib/components/brand --include=*.svelte` prints nothing.
- `test -f web/build/icon.svg && test -f web/build/manifest.json` succeeds after the build.
- `grep -c "favicon" web/src/routes/+layout.svelte` still prints `2` (the layout is untouched).
- `git diff --name-only main` lists only files in `touches`.
- `tools/guard.sh` passes.
