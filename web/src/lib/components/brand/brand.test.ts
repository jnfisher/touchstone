import { describe, expect, it } from 'vitest';
import { BRAND, BRAND_HEX, FEET, POSES, POSE_PARTS, STONE_PATH, STREAK_PATH } from './basil';
// Vitest runs in Node with no DOM, so the components and the standalone files are checked as text.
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
});
