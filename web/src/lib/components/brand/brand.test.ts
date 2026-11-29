import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { BRAND, BRAND_HEX, FEET, PAINTING_MIN_PX, POSES, POSE_PARTS, STONE_PATH, STREAK_PATH } from './basil';
import { Basil, Mark, Wordmark } from './index';
// Vitest runs in Node with no DOM: the standalone files and the "no literal colour" rule are checked as
// text, and what the props do is checked on the server-rendered markup.
import markSource from './Mark.svelte?raw';
import basilSource from './Basil.svelte?raw';
import wordmarkSource from './Wordmark.svelte?raw';
import favicon from '$lib/assets/favicon.svg?raw';
import icon from '../../../../static/icon.svg?raw';
import appHtml from '../../../app.html?raw';
import manifest from '../../../../static/manifest.json';

const HEX = /#[0-9a-fA-F]{3,8}\b/g;

function hexColours(text: string): string[] {
	return [...new Set((text.match(HEX) ?? []).map((c) => c.toLowerCase()))].sort();
}

describe('brand', () => {
	it('four poses', () => {
		expect([...POSES]).toEqual(['assaying', 'dozing', 'stumped', 'working']);
		expect(Object.keys(POSE_PARTS).sort()).toEqual([...POSES]);
		for (const pose of POSES) {
			const parts = POSE_PARTS[pose];
			expect(parts.length, pose).toBeGreaterThanOrEqual(2);
			for (const part of parts) {
				// The stone and its edge belong to the mark; a pose only adds the face and the loupe.
				const paints = part.tag === 'circle' ? [part.fill, part.stroke] : [part.stroke];
				const used = paints.filter((p) => p !== undefined);
				expect(used.length, pose).toBeGreaterThan(0);
				for (const paint of used) expect(['eye', 'streak'], pose).toContain(paint);
				if (part.tag === 'circle') {
					for (const edge of [part.cx - part.r, part.cx + part.r, part.cy - part.r, part.cy + part.r]) {
						expect(edge, pose).toBeGreaterThanOrEqual(0);
						expect(edge, pose).toBeLessThanOrEqual(64);
					}
				}
			}
		}
		expect(FEET).toHaveLength(2);
		for (const [cx, cy, rx, ry] of FEET) {
			for (const edge of [cx - rx, cx + rx, cy - ry, cy + ry]) {
				expect(edge).toBeGreaterThanOrEqual(0);
				expect(edge).toBeLessThanOrEqual(64);
			}
		}
	});

	it('components draw with brand tokens only', () => {
		expect(BRAND).toEqual({
			stone: 'var(--brand-stone)',
			edge: 'var(--brand-stone-edge)',
			streak: 'var(--brand-streak)',
			eye: 'var(--brand-eye)'
		});
		for (const source of [markSource, basilSource, wordmarkSource]) {
			// Proves the text is the source, not compiled output, so the colour checks mean something.
			expect(source).toContain('<script lang="ts">');
			expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
			expect(source).not.toMatch(/rgba?\(/);
			expect(source).not.toMatch(/oklch\(/);
		}
		expect(markSource).toContain('data-slot="mark"');
		expect(basilSource).toContain('data-slot="basil"');
		expect(wordmarkSource).toContain('data-slot="wordmark"');
		expect(basilSource).toContain('prefers-reduced-motion');
	});

	it('standalone files carry the same mark', () => {
		const { stone, edge, streak, ground } = BRAND_HEX;
		for (const svg of [favicon, icon]) {
			expect(svg).toContain(STONE_PATH);
			expect(svg).toContain(STREAK_PATH);
			expect(svg).toContain('<title>');
			expect(svg.toLowerCase()).not.toContain('svelte');
		}
		expect(hexColours(favicon)).toEqual([stone, edge, streak].sort());
		expect(hexColours(icon)).toEqual([stone, edge, streak, ground].sort());
	});

	it('manifest and shell', () => {
		expect(manifest.name).toBe('touchstone');
		expect(manifest.icons[0].src).toBe('/icon.svg');
		expect(manifest.background_color).toBe(BRAND_HEX.ground);
		expect(appHtml).toContain('class="dark"');
		expect(appHtml).toContain('rel="manifest"');
		expect(appHtml).toContain('name="theme-color"');
		// The app's first paint and the installed app's splash use the dark page colour.
		expect(appHtml).toContain(`content="${BRAND_HEX.ground}"`);
		expect(manifest.theme_color).toBe(BRAND_HEX.ground);
	});

	it('components render the drawing', () => {
		const mark = render(Mark, { props: {} }).body;
		expect(mark).toContain('data-slot="mark"');
		expect(mark).toContain('width="24" height="24"');
		// Decorative unless it is given a name.
		expect(mark).toContain('aria-hidden="true"');
		expect(mark).not.toContain('role=');
		expect(mark).not.toContain('<title>');
		const named = render(Mark, { props: { title: 'touchstone', size: '2rem' } }).body;
		expect(named).toContain('role="img"');
		expect(named).toContain('<title>touchstone</title>');
		expect(named).toContain('width="2rem" height="2rem"');
		expect(named).not.toContain('aria-hidden');

		// From PAINTING_MIN_PX up, Basil is the painting for the pose; a number below it gets the drawing.
		const painting = render(Basil, { props: {} }).body;
		expect(painting).toMatch(/<img\b/);
		expect(painting).toContain('data-slot="basil"');
		expect(painting).toContain('data-pose="assaying"');
		expect(painting).toContain('width="96" height="96"');
		expect(painting).toContain('alt=""');
		expect(painting).toContain('aria-hidden="true"');
		expect(painting).not.toContain('<svg');
		const namedPainting = render(Basil, { props: { title: 'Basil' } }).body;
		expect(namedPainting).toContain('alt="Basil"');
		expect(namedPainting).not.toContain('aria-hidden');
		expect(render(Basil, { props: { size: PAINTING_MIN_PX } }).body).toMatch(/<img\b/);
		expect(render(Basil, { props: { size: '4rem' } }).body).toMatch(/<img\b/);
		expect(render(Basil, { props: { size: PAINTING_MIN_PX - 1 } }).body).toMatch(/<svg\b/);
		for (const pose of POSES) {
			const img = render(Basil, { props: { pose, size: 72 } }).body;
			expect(img, pose).toContain(`data-pose="${pose}"`);
			expect(img, pose).toMatch(new RegExp(`src="[^"]*${pose}[^"]*\\.webp"`));
			// Only the working pose moves.
			expect(img.includes('basil-working'), pose).toBe(pose === 'working');
		}

		const small = { size: 20 };
		expect(render(Basil, { props: { ...small, title: 'Basil' } }).body).toContain('<title>Basil</title>');
		for (const pose of POSES) {
			const out = render(Basil, { props: { pose, ...small } }).body;
			expect(out, pose).toContain(`data-pose="${pose}"`);
			// Later shapes paint over earlier ones: feet under the stone, the face and the loupe on top.
			const order = [
				...FEET.map(([cx, cy, rx, ry]) => `cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"`),
				`d="${STONE_PATH}"`,
				`d="${STREAK_PATH}"`,
				...POSE_PARTS[pose].map((part) =>
					part.tag === 'circle' ? `cx="${part.cx}" cy="${part.cy}" r="${part.r}"` : `d="${part.d}"`
				)
			];
			let at = 0;
			for (const shape of order) {
				at = out.indexOf(shape, at);
				expect(at, `${pose}: ${shape}`).toBeGreaterThan(-1);
				at += shape.length;
			}
			expect(out.match(/<(ellipse|path|circle)\b/g), pose).toHaveLength(order.length);
			const paints = [...out.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);
			expect(paints.length, pose).toBeGreaterThan(0);
			for (const paint of paints) expect(['none', ...Object.values(BRAND)], pose).toContain(paint);
			// Only the working pose moves.
			expect(out.includes('basil-streak'), pose).toBe(pose === 'working');
		}

		const md = render(Wordmark, { props: {} }).body;
		expect(md).toContain('data-slot="wordmark"');
		expect(md).toContain('touchstone');
		expect(md).toContain('width="22" height="22"');
		expect(md).toContain('text-lg');
		// The mark beside the word is decorative; the word is the name.
		expect(md).toContain('aria-hidden="true"');
		const sm = render(Wordmark, { props: { size: 'sm' } }).body;
		expect(sm).toContain('width="18" height="18"');
		expect(sm).toContain('text-base');
		expect(sm).not.toContain('text-lg');
	});
});
