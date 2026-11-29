import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { LineCell, PaneLine } from '$lib/detail';
import LinesTable from './LinesTable.svelte';
import type { DetailContext } from './view';

const line = (section: NonNullable<PaneLine['section']>, label: string, text: string, more: Partial<PaneLine> & { cell?: Partial<LineCell> } = {}): PaneLine => {
	const { cell, ...rest } = more;
	return { label, kind: 'plain', cells: [{ text, ...cell }], target: null, section, ...rest };
};

const ctx: DetailContext = { kind: 'monsters', slug: 'monsters', number: 1, mode: 'panel', hasCharacter: false, hideNumbers: false };

// Vitest runs in Node with no DOM, so the lines are checked on the server-rendered markup.
const html = (lines: PaneLine[], more: Partial<DetailContext> = {}) => render(LinesTable, { props: { lines, ctx: { ...ctx, ...more } } }).body;
/** The markup without the hydration comments Svelte puts between the tags and the words. */
const bare = (markup: string) => markup.replace(/<!--[\s\S]*?-->/g, '');
/** What a reader sees, with a bar where a tag was. */
const shown = (markup: string) => bare(markup).replace(/<[^>]+>/g, '|');

describe('LinesTable', () => {
	// The labels and texts are the server's (detail/monster.rs `lair_stats`, `scripting_and_lair`).
	const lines = [
		line('attributes', 'Charm LVL', '40'),
		line('scripting', 'Scripting vs Lair', '(global filter inactive. default stats used.)', { bold: true }),
		line('scripting', 'Scripting Estimate', '12.5 K/hr'),
		line('lair', 'AVG DMG/mob', '14/mob/round'),
		line('lair', 'ACC Maj/Max', '60 / 85', { tone: 'destructive' }),
		line('reach', 'Reachable', '(double-click to compute)', { kind: 'reach_compute', tone: 'muted', cell: { tone: 'muted' } })
	];

	it('shows the calculated lines in words and keeps the figures', () => {
		const text = shown(html(lines));
		for (const words of ['Scripting its lairs', 'Exp per hour', 'Damage per monster', 'Attack accuracy', 'No character is in use, so default stats were used.']) {
			expect(text, words).toContain(`|${words}|`);
		}
		for (const figure of ['12.5 K/hr', '14/mob/round', '60 / 85']) expect(text, figure).toContain(figure);
		for (const mme of ['Scripting vs Lair', 'Scripting Estimate', 'AVG DMG/mob', 'ACC Maj/Max', 'global filter', 'double-click']) {
			expect(text, mme).not.toContain(mme);
		}
	});

	it("leaves the other sections' labels as the server sends them", () => {
		expect(shown(html(lines))).toContain('|Charm LVL|');
	});

	it('marks a label that has a hint, and only that', () => {
		const out = bare(html(lines));
		const term = (label: string) => new RegExp(`<span\\b[^>]*>${label}</span>`).exec(out)?.[0] ?? '';
		expect(term('Damage per monster')).toContain('cursor-help');
		expect(term('Charm LVL')).not.toBe('');
		expect(term('Charm LVL')).not.toContain('cursor-help');
	});

	it('keeps the sections, the tones and the bold', () => {
		const out = bare(html(lines));
		for (const id of ['pane-lines', 'lines-attributes', 'lines-scripting', 'lines-lair', 'lines-reach']) {
			expect(out, id).toContain(`data-testid="${id}"`);
		}
		const dt = (label: string) => new RegExp(`<dt\\b[^>]*>\\s*<span\\b[^>]*>${label}</span>`).exec(out)?.[0] ?? '';
		expect(dt('Attack accuracy')).toContain('text-destructive');
		expect(dt('Scripting its lairs')).toContain('font-semibold');
	});

	it('makes the reach line a button where the host can calculate, and words it either way', () => {
		const plain = html(lines);
		expect(plain).not.toContain('data-testid="pane-reach-compute"');
		expect(shown(plain)).toContain('|Calculate|');
		const button = /<button\b[^>]*data-testid="pane-reach-compute"[^>]*>([\s\S]*?)<\/button>/.exec(html(lines, { onReachCompute: () => {} }));
		expect(shown(button?.[1] ?? '').replace(/\|/g, '').trim()).toBe('Calculate');
	});
});
