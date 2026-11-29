import { describe, expect, it } from 'vitest';

// Vitest blanks every stylesheet import, `?raw` included, unless `test.css` opts the file in, and the web
// project has no Node typings; so the file is read from disk through Node's built-in lookup, typed here.
type NodeFs = { readFileSync(path: URL, encoding: 'utf8'): string };
const { process } = globalThis as unknown as {
	process: { getBuiltinModule(id: 'node:fs'): NodeFs };
};
const fs = process.getBuiltinModule('node:fs');
const css = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const badge = fs.readFileSync(new URL('./components/ui/badge/badge.svelte', import.meta.url), 'utf8');

type Rgb = [number, number, number];
type ThemeName = 'dark' | 'light';

const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The custom properties of one top-level rule, `--name` to value. */
function block(selector: string): Map<string, string> {
	const start = plain.search(new RegExp(`^${selector.replace('.', '\\.')}\\s*\\{`, 'm'));
	if (start < 0) throw new Error(`no ${selector} block in app.css`);
	const body = plain.slice(plain.indexOf('{', start) + 1, plain.indexOf('}', start));
	const out = new Map<string, string>();
	for (const decl of body.split(';')) {
		const m = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(decl);
		if (m) out.set(m[1], m[2]);
	}
	return out;
}

const themes: Record<ThemeName, Map<string, string>> = { dark: block('.dark'), light: block(':root') };
const themeNames: ThemeName[] = ['dark', 'light'];
const inline = block('@theme inline');

const OKLCH = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/;

function oklch(value: string): { l: number; c: number; h: number } {
	const m = OKLCH.exec(value);
	if (!m) throw new Error(`not an opaque oklch() colour: ${value}`);
	return { l: Number(m[1]), c: Number(m[2]), h: Number(m[3]) };
}

type Lab = [number, number, number];

function oklab(value: string): Lab {
	const { l, c, h } = oklch(value);
	return [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
}

/** OKLCH to linear sRGB (Ottosson's OKLab matrices), clipped to the gamut. */
function linear(value: string | Lab): Rgb {
	const [l, a, b] = typeof value === 'string' ? oklab(value) : value;
	const lp = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const mp = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const sp = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const clip = (x: number) => Math.min(1, Math.max(0, x));
	return [
		clip(4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp),
		clip(-1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp),
		clip(-0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp)
	];
}

/** The sRGB transfer curve, to 0..255. */
function srgb8(value: string): Rgb {
	const enc = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
	return linear(value).map((x) => Math.round(enc(x) * 255)) as Rgb;
}

function hex8(hex: string): Rgb {
	return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** WCAG 2 relative luminance. */
function luminance(value: string | Lab): number {
	const [r, g, b] = linear(value);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string | Lab, bg: string | Lab): number {
	const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

function token(theme: ThemeName, name: string): string {
	const v = themes[theme].get(name);
	if (v === undefined) throw new Error(`${name} is not defined for ${theme}`);
	return v;
}

function colourTokens(theme: ThemeName): string[] {
	return [...themes[theme]].filter(([, v]) => v.startsWith('oklch(')).map(([k]) => k);
}

// docs/ui-overhaul.md, the token table ("Direction: dark assay stone, one gold streak"): tokens, dark, light.
// The brief has no value for --warning, --violet or --brand-*; those rows are from the U-001a card's table.
const REFERENCE: [string[], string, string][] = [
	[['--background'], '#14181b', '#eceff0'],
	[['--card', '--popover'], '#1b2126', '#f8f9f9'],
	[['--muted', '--accent', '--secondary'], '#232b31', '#e1e6e8'],
	[
		[
			'--foreground',
			'--card-foreground',
			'--popover-foreground',
			'--secondary-foreground',
			'--accent-foreground'
		],
		'#e6eaec',
		'#182024'
	],
	[['--muted-foreground'], '#93a0a8', '#55626a'],
	[['--border'], '#2c353b', '#cfd6da'],
	// the edge of a control: darker than a dividing line, so an empty box can be seen (see the 3:1 case)
	[['--input'], '#66747d', '#7d8a92'],
	[['--primary', '--ring'], '#e3b341', '#8a5f00'],
	[['--primary-foreground'], '#1b1503', '#ffffff'],
	[['--positive'], '#5cc48d', '#1c7449'],
	[['--destructive'], '#f0796b', '#ad3327'],
	[['--info'], '#7fb0ee', '#285fa6'],
	[['--warning'], '#f09a5b', '#96500f'],
	[['--violet'], '#b79cf0', '#6a45b8'],
	[['--brand-stone'], '#232b31', '#2c353b'],
	[['--brand-stone-edge'], '#55626a', '#182024'],
	[['--brand-streak'], '#e3b341', '#e3b341'],
	[['--brand-eye'], '#e6eaec', '#f8f9f9']
];

// The 23 map tokens of M-002 (the map legend's entries); components read them by name.
const MAP_TOKENS = [
	'--map-cell-plain',
	'--map-cell-up',
	'--map-cell-down',
	'--map-cell-updown',
	'--map-cell-black',
	'--map-line-general',
	'--map-line-mapchange',
	'--map-line-trap',
	'--map-line-text',
	'--map-line-doorgate',
	'--map-line-keyitemtoll',
	'--map-line-restricted',
	'--map-line-timed',
	'--map-line-hidden',
	'--map-line-edge',
	'--map-mark-command',
	'--map-mark-npc',
	'--map-mark-lair',
	'--map-mark-marked',
	'--map-mark-missing',
	'--map-mark-overwritten',
	'--map-mark-start',
	'--map-block'
];

describe('theme tokens', () => {
	it('keeps every token name', () => {
		// Every row of the reference table, plus the map tokens: existing components and the grid use these names.
		const names = [...REFERENCE.flatMap(([tokens]) => tokens), ...MAP_TOKENS];
		expect(names).toHaveLength(26 + 23);
		for (const theme of themeNames) {
			const missing = names.filter((n) => !themes[theme].has(n));
			expect(missing, theme).toEqual([]);
		}
		// A colour defined for one theme only would fall through to the other theme's value.
		expect(colourTokens('dark').sort()).toEqual(colourTokens('light').sort());
		// colourTokens() sees only oklch(): a token written as rgb(), hsl() or a name would skip every case here.
		const others = (theme: ThemeName) =>
			[...themes[theme].keys()].filter((n) => !colourTokens(theme).includes(n));
		expect(others('light')).toEqual(['--radius']);
		expect(others('dark')).toEqual([]);
	});

	it('matches the reference palette', () => {
		const off: string[] = [];
		for (const [tokens, dark, light] of REFERENCE) {
			for (const name of tokens) {
				for (const [theme, hex] of [
					['dark', dark],
					['light', light]
				] as [ThemeName, string][]) {
					const got = srgb8(token(theme, name));
					const want = hex8(hex);
					// Three-decimal oklch() does not round-trip to the exact hex; 2 of 255 is not visible.
					if (got.some((x, i) => Math.abs(x - want[i]) > 2)) {
						off.push(`${theme} ${name}: ${token(theme, name)} is rgb(${got}), want ${hex}`);
					}
				}
			}
		}
		expect(off).toEqual([]);
	});

	it('text contrast is at least 4.5:1', () => {
		const text = [
			'--foreground',
			'--muted-foreground',
			'--primary',
			'--positive',
			'--destructive',
			'--info',
			'--warning',
			'--violet'
		];
		const pairs: [string, string][] = [
			...text.flatMap((fg): [string, string][] => [
				[fg, '--background'],
				[fg, '--card']
			]),
			['--foreground', '--muted'],
			['--muted-foreground', '--muted'],
			['--primary-foreground', '--primary']
		];
		const low: string[] = [];
		for (const theme of themeNames) {
			for (const [fg, bg] of pairs) {
				const ratio = contrast(token(theme, fg), token(theme, bg));
				// docs/ui-overhaul.md: "checks text contrast of at least 4.5:1 in both themes" (WCAG AA, body text).
				if (ratio < 4.5) low.push(`${theme} ${fg} on ${bg}: ${ratio.toFixed(2)}`);
			}
		}
		expect(low).toEqual([]);
	});

	it('badge text on its tint is at least 4.5:1', () => {
		// The badge's tint is `color-mix(in oklab, var(--x) N%, var(--card))`, one mix per theme, so it is the
		// same colour on any surface; this reads the mixes from the component and checks the text on each.
		const every = [...badge.matchAll(/^\s*(\w+): "([^"]*)",?$/gm)];
		const variants = every.filter(([, , cls]) => cls.includes('color-mix'));
		expect(variants.map(([, name]) => name)).toEqual(['streak', 'positive', 'destructive', 'info', 'warning']);
		// A see-through fill (bg-x/15) takes the colour of whatever is behind it, which no case here can check; the
		// two plain variants (bg-muted, no fill) are whole tokens, whose pairs the case above holds.
		const seeThrough = every.filter(([, , cls]) => /(?:^|[\s:])bg-[\w-]+\/\d/.test(cls)).map(([, name]) => name);
		expect(seeThrough).toEqual([]);
		const low: string[] = [];
		for (const [, name, cls] of variants) {
			const text = /(?:^|\s)text-([\w-]+)/.exec(cls)?.[1];
			expect(text, name).toBeDefined();
			for (const theme of themeNames) {
				const mix = new RegExp(`(?:^|\\s)${theme === 'dark' ? 'dark:' : ''}bg-\\[color-mix\\(in_oklab,var\\((--[\\w-]+)\\)_(\\d+)%,var\\((--[\\w-]+)\\)\\)\\]`).exec(cls);
				expect(mix, `${name} ${theme}`).not.toBeNull();
				const [, tint, pct, base] = mix!;
				const w = Number(pct) / 100;
				const [t, b] = [oklab(token(theme, tint)), oklab(token(theme, base))];
				const bg = t.map((x, i) => x * w + b[i] * (1 - w)) as Lab;
				const ratio = contrast(token(theme, `--${text}`), bg);
				if (ratio < 4.5) low.push(`${theme} ${name}: --${text} on ${pct}% ${tint} in ${base}: ${ratio.toFixed(2)}`);
			}
		}
		expect(low).toEqual([]);
	});

	it('a control\'s edge is at least 3:1 against the page and a panel', () => {
		// WCAG 1.4.11 (non-text contrast): the border is all that shows an empty box, tick or switch is there.
		// At the divider's colour it was about 1.3:1 in both themes.
		const low: string[] = [];
		for (const theme of themeNames) {
			for (const bg of ['--background', '--card']) {
				const ratio = contrast(token(theme, '--input'), token(theme, bg));
				if (ratio < 3) low.push(`${theme} --input on ${bg}: ${ratio.toFixed(2)}`);
			}
		}
		expect(low).toEqual([]);
	});

	it('no neutral is zero chroma', () => {
		const flat: string[] = [];
		for (const theme of themeNames) {
			for (const name of colourTokens(theme)) {
				if (oklch(token(theme, name)).c === 0) flat.push(`${theme} ${name}`);
			}
		}
		// docs/ui-overhaul.md: neutrals are "never zero chroma". The table's one pure white is the text on
		// the light streak.
		expect(flat).toEqual(['light --primary-foreground']);
		// Nothing outside the two theme blocks defines a colour of its own.
		const total = themeNames.reduce((n, theme) => n + colourTokens(theme).length, 0);
		expect(plain.match(/oklch\(/g)).toHaveLength(total);
		// A grey written as hex or rgb() is zero chroma too, and the count above would not see it.
		expect(plain).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|color)\(/i);
	});

	it('every colour token has a Tailwind colour', () => {
		const unmapped = colourTokens('light').filter(
			(name) => inline.get(`--color-${name.slice(2)}`) !== `var(${name})`
		);
		expect(unmapped).toEqual([]);
	});

	it('fonts are bundled', () => {
		// The U-001a card, step 1: latin subset, only the weights the interface uses.
		const files = [
			'@fontsource/inter/latin-400.css',
			'@fontsource/inter/latin-500.css',
			'@fontsource/inter/latin-600.css',
			'@fontsource/jetbrains-mono/latin-400.css',
			'@fontsource/jetbrains-mono/latin-500.css',
			'@fontsource/bricolage-grotesque/latin-600.css',
			'@fontsource/bricolage-grotesque/latin-700.css'
		];
		const imports = [...css.matchAll(/^@import '(@fontsource\/[^']+)';$/gm)].map((m) => m[1]);
		expect(imports).toEqual(files);
		// docs/ui-overhaul.md, Type: "the Pi may have no internet; no CDN".
		expect(css).not.toContain('http');
		// docs/ui-overhaul.md, Type: Inter for the interface, Bricolage Grotesque for display, JetBrains Mono
		// for numbers.
		expect(inline.get('--font-sans')).toMatch(/^'Inter',/);
		expect(inline.get('--font-display')).toMatch(/^'Bricolage Grotesque',/);
		expect(inline.get('--font-mono')).toMatch(/^'JetBrains Mono',/);
		expect(plain).toMatch(/@utility num\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
		expect(plain).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
	});
});
