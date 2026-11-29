import { describe, expect, it } from 'vitest';
import { buttonVariants } from '$lib/components/ui/button';
import type { PaneLine, RefRow, Requirement, Tone } from '$lib/detail';
import { SAMPLE_MONSTER_PANE, SAMPLE_WEAPON_PANE } from '$lib/detail.samples';
import { cn } from '$lib/utils';
import {
	INLINE_LINK_CLASS,
	SOURCE_ORDER,
	badgeVariant,
	chanceText,
	compareVerdict,
	groupLines,
	groupSources,
	linkFrom,
	metState,
	signed,
	toneClass
} from './view';

describe('groupSources', () => {
	it('keeps the source order, drops empty groups and keeps input indexes', () => {
		const groups = groupSources(SAMPLE_WEAPON_PANE.sources);
		expect(groups.map((g) => g.group)).toEqual(['monsters', 'shops', 'rooms']);
		const order = groups.map((g) => SOURCE_ORDER.indexOf(g.group));
		expect(order).toEqual([...order].sort((a, b) => a - b));
		expect(groups.map((g) => g.rows.map((r) => r.index))).toEqual([[0, 1], [2], [3]]);
		expect(groups[1].rows[0].source.label).toBe('Example Smithy (9/1)');
	});

	it('orders the groups whatever order the rows come in', () => {
		// the sample's rows already come in SOURCE_ORDER, so turn them round
		const reversed = [...SAMPLE_WEAPON_PANE.sources].reverse();
		const groups = groupSources(reversed);
		expect(groups.map((g) => g.group)).toEqual(['monsters', 'shops', 'rooms']);
		expect(groups.map((g) => g.rows.map((r) => r.index))).toEqual([[2, 3], [1], [0]]);
		for (const g of groups) for (const r of g.rows) expect(reversed[r.index]).toBe(r.source);
	});

	it('is empty for no sources', () => {
		expect(groupSources([])).toEqual([]);
	});
});

describe('chanceText', () => {
	it('words a percent', () => {
		expect(chanceText(null)).toBe('');
		expect(chanceText(0.5)).toBe('0.5%');
		expect(chanceText(12)).toBe('12%');
	});
});

describe('groupLines', () => {
	it('gives the sections in input order, drops blank lines and keeps indexes', () => {
		const lines = SAMPLE_MONSTER_PANE.lines ?? [];
		const groups = groupLines(lines);
		expect(groups.map((g) => g.section)).toEqual(['attributes', 'drops', 'attacks', 'damage', 'spawns']);
		for (const g of groups)
			for (const r of g.rows) {
				expect(lines[r.index]).toBe(r.line);
				expect(r.line.label || r.line.cells.some((c) => c.text)).toBeTruthy();
			}
		const kept = groups.reduce((n, g) => n + g.rows.length, 0);
		const blank = lines.filter((l) => !l.label && !l.cells.some((c) => c.text)).length;
		expect(blank).toBeGreaterThan(0);
		expect(kept).toBe(lines.length - blank);
	});

	it('puts a line without a section in attributes', () => {
		const loose: PaneLine = { label: 'Name', kind: 'plain', cells: [{ text: 'x' }], target: null };
		const drop: PaneLine = { ...loose, section: 'drops' };
		expect(groupLines([loose, drop, loose])).toEqual([
			{ section: 'attributes', rows: [{ line: loose, index: 0 }] },
			{ section: 'drops', rows: [{ line: drop, index: 1 }] },
			{ section: 'attributes', rows: [{ line: loose, index: 2 }] }
		]);
	});
});

describe('tones', () => {
	const cases: [Tone | undefined, string, string][] = [
		['positive', 'text-positive', 'positive'],
		['destructive', 'text-destructive', 'destructive'],
		['info', 'text-info', 'info'],
		['warning', 'text-warning', 'warning'],
		['violet', 'text-violet', 'default'],
		['muted', 'text-muted-foreground', 'outline'],
		[undefined, '', 'default']
	];
	it.each(cases)('%s', (tone, cls, variant) => {
		expect(toneClass(tone)).toBe(cls);
		expect(badgeVariant(tone)).toBe(variant);
	});
});

describe('INLINE_LINK_CLASS', () => {
	it('leaves a link button none of its own box, size or weight', () => {
		const classes = cn(buttonVariants({ variant: 'link' }), INLINE_LINK_CLASS).split(' ');
		expect(classes).toContain('text-info');
		for (const own of ['h-8', 'px-2.5', 'border', 'text-sm', 'font-medium', 'whitespace-nowrap'])
			expect(classes, own).not.toContain(own);
	});
});

describe('compareVerdict', () => {
	it('decides by the stat', () => {
		expect(compareVerdict('max', 2)).toBe('better');
		expect(compareVerdict('ac', -1)).toBe('worse');
		expect(compareVerdict('speed', -100)).toBe('better');
		expect(compareVerdict('weight', 5)).toBe('worse');
		expect(compareVerdict('limit', 1)).toBe('same');
		expect(compareVerdict('max', 0)).toBe('same');
	});
});

describe('signed', () => {
	it('signs a number', () => {
		expect(signed(3)).toBe('+3');
		expect(signed(-2)).toBe('-2');
		expect(signed(0)).toBe('0');
	});
});

describe('metState', () => {
	const req = (met: boolean | null): Requirement => ({ id: 'level', label: 'Level', need: '5', have: null, met });
	it('reads met', () => {
		expect(metState(req(true))).toBe('met');
		expect(metState(req(false))).toBe('unmet');
		expect(metState(req(null))).toBe('unknown');
	});
});

describe('linkFrom', () => {
	it('is nothing without a row', () => {
		expect(linkFrom(undefined)).toBeUndefined();
	});

	it('takes the label from the first cell and the chance from the row text', () => {
		const row: RefRow = {
			kind: 'room',
			text: '12% ',
			tag: null,
			cells: [{ text: 'Room cmd x: Alley', tag: '1/2|1/3' }],
			target: null
		};
		expect(linkFrom(row)).toEqual({ label: 'Room cmd x: Alley', chance: '12%' });
	});

	it('takes a one-column row whole', () => {
		const row: RefRow = { kind: 'room', text: 'Room: Alley (1/2)', tag: null, cells: [], target: null };
		expect(linkFrom(row)).toEqual({ label: 'Room: Alley (1/2)', chance: '' });
	});
});
