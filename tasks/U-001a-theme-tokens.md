---
id: U-001a
title: Theme tokens and type
model: sonnet
phase: 7
depends: []
touches:
  - web/src/app.css
  - web/vite.config.ts
  - web/components.json
  - web/package.json
  - web/package-lock.json
  - web/src/lib/tokens.test.ts
---

## Goal
The app's colours and type become the "dark assay stone, one gold streak" look of
`docs/ui-overhaul.md`: slate neutrals, `--primary` as the gold streak, separate semantic colours,
three bundled fonts and a `num` utility for numbers. A test pins every token to its reference
value and checks text contrast in both themes. First third of U-001 (the shared controls are
U-001b and U-001c); closes the colour and type half of F11.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Direction: dark assay stone, one gold streak"
  (the token table, Type, Density).
- `web/src/app.css` (whole file: `:root`, `.dark`, `@theme inline`, `@layer base`).
- `web/src/lib/grid/DataGrid.svelte` lines 1-35 only, to see that the grid reads the same tokens
  by name (`--card`, `--muted`, `--accent`, `--ring`, `--input`). Do not edit it.
- `web/src/lib/theme.svelte.ts` (the `.dark` class on `<html>` is the switch; dark is the default).
- `web/vite.config.ts` (Vitest runs `src/**/*.test.ts` in Node; there is no DOM; step 9 adds
  one `test.css` line to it).

## Do
1. **Fonts.** In `web/`: `npm install @fontsource/inter @fontsource/jetbrains-mono
   @fontsource/bricolage-grotesque` (they go in `dependencies`). At the top of `app.css`, after the
   two existing `@import` lines, add exactly these seven imports (latin subset, the weights used):
   `@fontsource/inter/latin-400.css`, `latin-500.css`, `latin-600.css`;
   `@fontsource/jetbrains-mono/latin-400.css`, `latin-500.css`;
   `@fontsource/bricolage-grotesque/latin-600.css`, `latin-700.css`. No CDN, no `<link>`, no
   `url(http...)` anywhere.
2. **Font tokens.** In `@theme inline` add
   `--font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;`
   `--font-display: 'Bricolage Grotesque', 'Inter', ui-sans-serif, system-ui, sans-serif;`
   `--font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;`
   (Tailwind then gives `font-sans`, `font-display`, `font-mono`.)
3. **Colour tokens.** Rewrite the values in `:root` (light) and `.dark` as `oklch()`. Keep every
   existing token name and every existing `--color-*` line of `@theme inline`. Values (hex is the reference the test
   checks against):

   | Token(s) | Dark | Light |
   |---|---|---|
   | `--background` | `oklch(0.206 0.009 240.3)` `#14181b` | `oklch(0.95 0.003 219.5)` `#eceff0` |
   | `--card`, `--popover` | `oklch(0.244 0.013 243.4)` `#1b2126` | `oklch(0.981 0.001 197.1)` `#f8f9f9` |
   | `--muted`, `--accent`, `--secondary` | `oklch(0.284 0.016 240.6)` `#232b31` | `oklch(0.922 0.006 223.5)` `#e1e6e8` |
   | `--foreground`, `--card-foreground`, `--popover-foreground`, `--secondary-foreground`, `--accent-foreground` | `oklch(0.935 0.005 228.8)` `#e6eaec` | `oklch(0.237 0.014 229.7)` `#182024` |
   | `--muted-foreground` | `oklch(0.698 0.019 234.6)` `#93a0a8` | `oklch(0.488 0.021 234.9)` `#55626a` |
   | `--border`, `--input` | `oklch(0.323 0.016 237.2)` `#2c353b` | `oklch(0.872 0.009 232.4)` `#cfd6da` |
   | `--primary`, `--ring` | `oklch(0.79 0.139 85.2)` `#e3b341` | `oklch(0.518 0.108 77.9)` `#8a5f00` |
   | `--primary-foreground` | `oklch(0.198 0.034 92.4)` `#1b1503` | `oklch(1 0 0)` `#ffffff` |
   | `--positive` | `oklch(0.744 0.127 158)` `#5cc48d` | `oklch(0.497 0.107 156.9)` `#1c7449` |
   | `--destructive` | `oklch(0.71 0.149 28.3)` `#f0796b` | `oklch(0.504 0.16 29.4)` `#ad3327` |
   | `--info` | `oklch(0.747 0.104 254.7)` `#7fb0ee` | `oklch(0.487 0.128 256.2)` `#285fa6` |
   | `--warning` | `oklch(0.761 0.13 55.5)` `#f09a5b` | `oklch(0.506 0.117 56.1)` `#96500f` |
   | `--violet` | `oklch(0.748 0.121 298.2)` `#b79cf0` | `oklch(0.494 0.173 293.9)` `#6a45b8` |
   | `--brand-stone` (new) | `oklch(0.284 0.016 240.6)` `#232b31` | `oklch(0.323 0.016 237.2)` `#2c353b` |
   | `--brand-stone-edge` (new) | `oklch(0.488 0.021 234.9)` `#55626a` | `oklch(0.237 0.014 229.7)` `#182024` |
   | `--brand-streak` (new) | `oklch(0.79 0.139 85.2)` `#e3b341` | `oklch(0.79 0.139 85.2)` `#e3b341` |
   | `--brand-eye` (new) | `oklch(0.935 0.005 228.8)` `#e6eaec` | `oklch(0.981 0.001 197.1)` `#f8f9f9` |

   Add `--color-brand-stone`, `--color-brand-stone-edge`, `--color-brand-streak`,
   `--color-brand-eye` to `@theme inline`. The four `--brand-*` tokens are what U-002's mascot
   draws with.
4. **Map tokens.** The `--map-*` tokens keep their names and values, except the six that have zero
   chroma in either theme (`--map-cell-plain`, `--map-cell-black`, `--map-line-general`,
   `--map-line-timed`, `--map-line-edge`, `--map-block`): keep each one's lightness and write it as
   `oklch(<L> 0.012 235)` in both themes.
5. **Radius and scheme.** `--radius: 0.5rem`. Add `color-scheme: light;` to `:root` and
   `color-scheme: dark;` to `.dark` so native scrollbars follow the theme.
6. **Base layer.** In `@layer base`: `body` also gets `font-sans`; `h1, h2, h3` get
   `font-family: var(--font-display)`. After the base layer add
   `@utility num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; text-align: right; }`
   (the one class every number in a list, tile or table uses) and a reduced-motion rule:
   `@media (prefers-reduced-motion: reduce) { *, ::before, ::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }`.
7. Replace the comment above `:root` ("neutral shadcn palette") with two lines saying the palette
   is the assay stone of `docs/ui-overhaul.md`, that `--primary` is the gold streak (selected,
   active, best) and that `web/src/lib/tokens.test.ts` pins the values.
8. `web/components.json`: `"baseColor": "slate"`.
9. **Vitest must not blank the stylesheet.** Vitest replaces every import whose id matches
   `.css` or `.css?...` with an empty string unless `test.css.include` matches it, and that
   includes `?raw` (its `vitest:css-disable` and `vitest:css-empty-post` plugins), so
   `import css from '../app.css?raw'` gives `''` today. In `web/vite.config.ts` add to `test`:
   `css: { include: [/\.css\?raw$/] }`, with a comment saying that the token test (and later
   lints) read `app.css` as text. Nothing else in the file changes. With that line neither Vite's
   CSS plugins nor Tailwind's touch a `?raw` request, and the import is the file's source.
10. **Test** `web/src/lib/tokens.test.ts` (new). It reads the stylesheet as text with
   `import css from '../app.css?raw'`, parses the `:root { ... }` and `.dark { ... }` blocks into
   `Map<string, string>` of `--name` to value (only declarations whose property starts with
   `--`; `color-scheme` is skipped), and converts `oklch(L C H)` to sRGB itself (OKLab
   to linear sRGB matrix, then the sRGB transfer curve; the helper functions live in the test
   file). A "colour token" below is a `--name` whose value starts with `oklch(` (so not
   `--radius`). The first assertion of the file is that the `:root` map is not empty, so a
   blanked import fails loudly. Cases:
   - `keeps every token name`: each of these is defined in both blocks: `--background`,
     `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`,
     `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`,
     `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--positive`,
     `--info`, `--warning`, `--violet`, `--border`, `--input`, `--ring`, the four `--brand-*`,
     and the 23 `--map-*` names present today; and every colour token of `:root` is in `.dark`
     and the other way round.
   - `matches the reference palette`: for every row of the table in step 3, both themes, the
     converted colour is within 2 of the reference hex on each of R, G, B (0..255).
   - `text contrast is at least 4.5:1` (WCAG relative luminance), both themes, for:
     `--foreground`, `--muted-foreground`, `--primary`, `--positive`, `--destructive`, `--info`,
     `--warning`, `--violet` each on `--background` and on `--card`; `--foreground` and
     `--muted-foreground` on `--muted`; `--primary-foreground` on `--primary`.
   - `no neutral is zero chroma`: the only `oklch(` value with chroma 0 in the file is light
     `--primary-foreground`.
   - `every colour token has a Tailwind colour`: for each colour token `--x` of `:root`, the
     `@theme inline` block contains `--color-x: var(--x)`.
   - `fonts are bundled`: the file has the seven `@fontsource/` imports of step 1 and no `http`;
     `--font-sans` names Inter, `--font-display` names Bricolage Grotesque, `--font-mono` names
     JetBrains Mono; `@utility num` and `prefers-reduced-motion` are present.
   The line above each expected value says where it came from (`docs/ui-overhaul.md`, the token
   table). If `svelte-check` cannot type the `?raw` import, add
   `/// <reference types="vite/client" />` as the first line of the test file.

Constraints that bite here:
- Do not edit any `.svelte` file, `app.html` or anything under `web/src/lib/components/`; in
  `vite.config.ts` only the `test.css` line of step 9 is added. Existing
  components keep working because no token is renamed; they are restyled by later cards. Gold
  buttons (the `default` button variant uses `--primary`) are intended.
- All colours stay in `app.css` as tokens; no hex in the stylesheet (hex appears only in the test,
  as the reference).
- No data-testid changes. No existing test changes.

Decisions
- Static `@fontsource/*` packages with the latin subset and seven weight files, not the variable
  packages: smallest build, and MME text is Windows-1252.
- `--ring` is the streak, so keyboard focus and the grid's accent are gold.
- `--warning` is orange (hue 56), not amber, so it cannot be mistaken for the streak; `--violet`
  keeps its job (a monster cell calculated against this character) with a value that passes
  contrast. The brief gives neither.
- The mascot's stone is dark slate in both themes and its streak is the bright gold in both
  (ochre on a dark stone does not read), hence four `--brand-*` tokens rather than reusing
  `--primary`.
- List density (28 px and 36 px rows) is not a token here; U-012 and U-043 own it.
- `<html class="dark">` before hydration is set by U-002, which owns `app.html`.
- The token test reads `app.css` through a `?raw` import with `test.css.include`, not through
  `node:fs`: the web has no `@types/node`, and adding Node's globals to a browser project's
  type check is not worth one file read. U-052b's lint reads `app.css` the same way.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/tokens.test.ts` passes with the six cases above.
- `grep -cF 'css\?raw' web/vite.config.ts` is at least `1` (the `test.css.include` line of step 9).
- `grep -c "@fontsource/" web/src/app.css` prints `7`; `grep -n "http" web/src/app.css` prints nothing.
- `grep -nE "#[0-9a-fA-F]{3,8}\b" web/src/app.css` prints nothing.
- `ls web/build/_app/immutable/assets | grep -c "woff2"` is at least `7` after the build.
- `git diff --name-only main` lists only the files in `touches`.
- `tools/guard.sh` passes.
