import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReachabilityStatus } from './api';
import { newCharacter, type CharacterClient } from './character';
import { createCharacterStore } from './character.svelte';
import { createGlobalFilterStore } from './globalfilter.svelte';
import { createMonsterFilterStore } from './monsters.svelte';
import { createDamageStore } from './monsterdamage.svelte';
import { emptyStatus, type DamageClient } from './monsterdamage';
import { createOptionsStore } from './options.svelte';
import { setNotifier, type Notifier } from './notify';

let restoreNotifier: (() => void) | undefined;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	restoreNotifier?.();
});

const reached = (computed: boolean): ReachabilityStatus => ({
	computed,
	rooms: 1,
	edges: 1,
	random_groups: 0,
	level_bands: 1,
	monsters: 1,
	located: 1
});

function setup(answers: Record<string, string | undefined> = {}) {
	const charClient = {
		evaluate: vi.fn().mockResolvedValue({}),
		blessSpells: vi.fn().mockResolvedValue([]),
		list: vi.fn().mockResolvedValue([]),
		get: vi.fn(),
		put: vi.fn(async (_n: string, d: unknown) => d),
		remove: vi.fn()
	};
	const chars = createCharacterStore(charClient as unknown as CharacterClient);
	chars.set({ ...newCharacter('Arden'), class: 1, race: 2, learned_spells: [3, 4] });
	const status = emptyStatus();
	const dmgClient = {
		status: vi.fn(async () => structuredClone(status)),
		calculate: vi.fn(async () => ({ mode: 'char', monsters: 3, skipped: 0, elapsed_ms: 1 })),
		clear: vi.fn(async () => structuredClone(status)),
		dismiss: vi.fn()
	};
	const damage = createDamageStore(dmgClient as unknown as DamageClient);
	const boxes = createMonsterFilterStore(undefined);
	const bar = createGlobalFilterStore(undefined);
	const asked: string[] = [];
	const ask = vi.fn(async (title: string, text: string) => {
		asked.push(`${title}: ${text}`);
		return answers[text];
	});
	let reachOk = true;
	const reachability = {
		reachabilityStatus: vi.fn(async () => reached(false)),
		computeReachability: vi.fn(async () => reached(reachOk))
	};
	const notifier: Notifier = { info: vi.fn(), success: vi.fn(), error: vi.fn() };
	restoreNotifier = setNotifier(notifier);
	const opts = createOptionsStore({ chars, damage, boxes, bar, ask, reachability });
	return {
		opts, notifier, chars, damage, boxes, bar, asked, ask, dmgClient, reachability,
		failReach: () => (reachOk = false)
	};
}

describe('Options menu actions', () => {
	it('Paste Character opens the paste dialog', () => {
		const x = setup();
		x.opts.pasteCharacter();
		expect(x.opts.pasteOpen).toBe(true);
	});

	it('the pane\'s uncomputed Reachable row computes, and only redraws when something else computed meanwhile', async () => {
		const x = setup();
		const before = x.boxes.reachRev;
		await x.opts.reachRow();
		// lvMonsterDetail_DblClick reach_compute: ReachRecompute, then the pane is pulled again
		expect(x.reachability.computeReachability).toHaveBeenCalledOnce();
		expect(x.boxes.reachRev).toBe(before + 1);
		x.reachability.reachabilityStatus.mockResolvedValueOnce(reached(true));
		await x.opts.reachRow();
		expect(x.reachability.computeReachability).toHaveBeenCalledOnce();
		expect(x.boxes.reachRev).toBe(before + 2);
		x.failReach();
		x.reachability.reachabilityStatus.mockResolvedValueOnce(reached(false));
		await x.opts.reachRow();
		expect(x.notifier.error).toHaveBeenCalledWith('Reachability could not be computed for this database.');
	});

	it('Calculate Reachability computes, tells the Monsters list to ask again, and says when it could not', async () => {
		const x = setup();
		const before = x.boxes.reachRev;
		await x.opts.calculateReachability();
		expect(x.reachability.computeReachability).toHaveBeenCalledOnce();
		expect(x.boxes.reachRev).toBe(before + 1);
		expect(x.opts.reach?.computed).toBe(true);
		expect(x.notifier.error).not.toHaveBeenCalled();
		x.failReach();
		await x.opts.calculateReachability();
		// mnuOptionsItems_Click case 1: the MsgBox when ReachIsComputed is false
		expect(x.notifier.error).toHaveBeenCalledWith('Reachability could not be computed for this database.');
	});

	it('Calc. Monster Dmg vs Char / Party and Clear go through the damage store', async () => {
		const x = setup();
		expect(x.opts.canCalcDamage).toBe(true);
		expect(await x.opts.calcDamage('char')).toBe(true);
		expect(x.dmgClient.calculate).toHaveBeenCalledOnce();
		const v = x.damage.version;
		await x.opts.clearDamage();
		expect(x.dmgClient.clear).toHaveBeenCalledOnce();
		expect(x.damage.version).toBe(v + 1);
		x.chars.edit((d) => (d.race = null));
		expect(x.opts.canCalcDamage).toBe(false);
		// mnuOptionsItems(3) depends on the lair party size and not on a character
		expect(x.opts.canCalcPartyDamage).toBe(true);
		expect(await x.opts.calcDamage('party')).toBe(true);
		expect(await x.opts.calcDamage('char')).toBe(false);
	});

	it('Clear Learned Spells asks first (default No) and empties the learned spells', async () => {
		const no = setup({ 'Are you sure?': 'no' });
		expect(await no.opts.clearLearnedSpells()).toBe(false);
		expect(no.chars.doc.learned_spells).toEqual([3, 4]);
		expect(no.asked[0]).toBe('Reset Learned Spells: Are you sure?');

		const yes = setup({ 'Are you sure?': 'yes' });
		expect(await yes.opts.clearLearnedSpells()).toBe(true);
		expect(yes.chars.doc.learned_spells).toEqual([]);
	});

	it('Reset All Character Fields blanks the character after one question, and stops on No', async () => {
		const x = setup({ 'Are you sure?': 'yes' });
		x.chars.edit((d) => (d.carried = [{ item: 1, qty: 2 }]));
		x.bar.set({ level: 40 });
		expect(await x.opts.resetAllCharacterFields()).toBe(true);
		expect(x.chars.doc.name).toBe('');
		expect(x.chars.doc.class).toBeNull();
		expect(x.chars.doc.learned_spells).toEqual([]);
		// a new character carries nothing
		expect(x.chars.doc.carried ?? []).toEqual([]);
		expect(x.bar.filter.level).toBe(999);
		expect(x.asked).toHaveLength(1);
		const n = setup({ 'Are you sure?': 'no' });
		expect(await n.opts.resetAllCharacterFields()).toBe(false);
		expect(n.chars.doc.name).toBe('Arden');
	});
});
