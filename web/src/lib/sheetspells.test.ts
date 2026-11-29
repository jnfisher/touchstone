import { describe, expect, it } from 'vitest';
import { learnedChips, needsSpellNames, sheetBookRequest } from './sheetspells';

const files = import.meta.glob('/src/lib/components/character/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

describe('the sheet spell list request', () => {
	const doc = { class: 12, level: 30, alignment: 1 };
	it("asks for the character's class, level and alignment", () => {
		expect(sheetBookRequest(doc, { magery_type: 1, magery_lvl: 5 }, { magery: 1, magery_level: 3 }, false)).toEqual({
			class: 12,
			level: '30',
			alignment: 1,
			magery: 1,
			magery_level: 3,
			filter_on: true,
			global_level: '30',
			global_class: 12,
			char_magery: 1,
			char_magery_level: 3
		});
	});
	it("every level asks at 999 and keeps the character's own level for the filter", () => {
		const req = sheetBookRequest(doc, undefined, undefined, true);
		expect(req?.level).toBe('999');
		expect(req?.global_level).toBe('30');
	});
	it('a class with no magic sends zeros', () => {
		const req = sheetBookRequest(doc, { magery_type: 0, magery_lvl: 0 }, { magery: null, magery_level: null }, false);
		expect(req).toMatchObject({ magery: 0, magery_level: 0, char_magery: 0, char_magery_level: 0 });
	});
	it('nothing to ask without a class', () => {
		expect(sheetBookRequest({ class: null, level: 1, alignment: 0 }, undefined, undefined, false)).toBeUndefined();
	});
});

describe('the learned spells', () => {
	const names = new Map([
		[7, 'bless'],
		[9, '']
	]);
	it('links each spell to its page under the name it came with', () => {
		expect(learnedChips([{ number: 7, name: 'holy aura' }], names)).toEqual([{ label: 'holy aura', href: '/spells/7' }]);
	});
	it('looks a missing or blank name up, and falls back to the number', () => {
		const chips = learnedChips([{ number: 7 }, { number: 7, name: '' }, { number: 9 }, { number: 11 }], names);
		expect(chips.map((c) => c.label)).toEqual(['bless', 'bless', 'Spell 9', 'Spell 11']);
	});
	it('asks for the names only when one is missing', () => {
		expect(needsSpellNames([])).toBe(false);
		expect(needsSpellNames([{ number: 7, name: 'bless' }])).toBe(false);
		expect(needsSpellNames([{ number: 7, name: 'bless' }, { number: 9 }])).toBe(true);
		expect(needsSpellNames([{ number: 9, name: '' }])).toBe(true);
	});
});

describe('the sheets', () => {
	it('the Sandbox lists only real learned spells', () => {
		const src = Object.entries(files).find(([k]) => k.endsWith('/SandboxSheet.svelte'))?.[1] ?? '';
		expect(src).toContain('learned_spells.filter(');
	});
});

// The web tests have no DOM to mount a sheet in, so these read the sheets' own source.
const src = (name: string) => Object.entries(files).find(([k]) => k.endsWith(`/${name}`))?.[1] ?? '';

describe('the sheets, loose ends', () => {
	it('the spell list retries a failed request and shows no table under the error', () => {
		const s = src('SheetSpells.svelte');
		expect(s).toMatch(/<ErrorState[^>]*onretry=\{retry\}/);
		expect(s).toMatch(/\{#if error\}[\s\S]*\{:else if !table\}\s*<LoadingState/);
	});
	it('a realm sheet tries a planned set through the page, which queues it with the picks', () => {
		expect(src('SheetPlanner.svelte')).not.toContain('copyToSandbox');
		expect(src('CharacterTab.svelte')).toMatch(/onTry=\{\(doc\) => copy\(sheet\.id, doc\)\}/);
		expect(src('CharacterTab.svelte')).toMatch(/async function copy\(id: number, doc\?: CharacterDoc\)[\s\S]*?await inTurn\(/);
	});
	it("a realm sheet's per-row button says it goes to the Sandbox, as the whole set's does", () => {
		expect(src('SheetPlanner.svelte')).toContain('wearOneLabel="Try in the Sandbox"');
	});
	it('the Combat button says why while it is disabled, and the save status is announced', () => {
		const s = src('SandboxView.svelte');
		expect(s).toMatch(/<Hint text=\{COMBAT_BLOCKED\}>[\s\S]*?<span \{\.\.\.props\}[\s\S]*?disabled data-testid="char-combat"/);
		expect(s).toMatch(/role="status" aria-live="polite"[^>]*data-testid="char-status"/);
	});
});
