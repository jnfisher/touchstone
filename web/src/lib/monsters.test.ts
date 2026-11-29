import { describe, expect, it } from 'vitest';
import {
	DEFAULT_CONTROLS,
	freshControls,
	MONSTER_FILTER_KEY,
	partyBoxText,
	partyBoxValue,
	readControls,
	sanitize,
	writeControls
} from './monsters';
import { createMonsterFilterStore } from './monsters.svelte';

function memory(initial?: string) {
	const data = new Map<string, string>(initial === undefined ? [] : [[MONSTER_FILTER_KEY, initial]]);
	return {
		getItem: (k: string) => data.get(k) ?? null,
		setItem: (k: string, v: string) => void data.set(k, v),
		data
	};
}

describe('monster filter controls', () => {
	// RemoveFilters writes these into the boxes (frmMain); the extras start off.
	it('start where RemoveFilters leaves MME', () => {
		const c = freshControls();
		expect([c.regen, c.hp, c.exp, c.damage, c.magic_value]).toEqual(['999', '99999', '0', '99999', '999']);
		expect([c.lair, c.magic, c.regen_op, c.extras.enabled]).toEqual([false, false, 0, false]);
		expect(c.extras.armour_class).toBe(9999);
		expect(c.party.size).toBe('1');
	});

	it('repair damaged storage field by field', () => {
		const bad = sanitize({
			lair: 'yes',
			regen_op: 7,
			hp: 250,
			exp: { no: 1 },
			party: { size: '3', ac: null },
			extras: { enabled: true, armour_class: 'many', num_mobs_gte: 1.5, abilities: [[28, 1, 2], 'x'] }
		});
		expect(bad.lair).toBe(false);
		expect(bad.regen_op).toBe(0);
		expect(bad.hp).toBe('250');
		expect(bad.exp).toBe(DEFAULT_CONTROLS.exp);
		expect([bad.party.size, bad.party.ac]).toEqual(['3', '60']);
		expect(bad.extras.enabled).toBe(true);
		expect(bad.extras.armour_class).toBe(9999);
		expect(bad.extras.num_mobs_gte).toBe(1.5);
		expect(bad.extras.abilities[0]).toEqual([28, 1, 2]);
		expect(bad.extras.abilities[1]).toEqual([0, 1, 1]);
	});

	it('survive a reload and a blocked or garbled storage', () => {
		const s = memory();
		const c = { ...freshControls(), hp: '300', lair: true };
		writeControls(s, c);
		expect(readControls(s)).toEqual(c);
		expect(readControls(memory('{not json'))).toEqual(freshControls());
		expect(readControls(undefined)).toEqual(freshControls());
		const blocked = {
			getItem: () => {
				throw new Error('blocked');
			},
			setItem: () => {
				throw new Error('blocked');
			}
		};
		expect(readControls(blocked)).toEqual(freshControls());
		expect(() => writeControls(blocked, c)).not.toThrow();
	});
});

describe('monster filter store', () => {
	it('keeps a change of the party boxes', () => {
		const s = memory();
		const store = createMonsterFilterStore(s);
		store.setParty({ size: '4' });
		expect(readControls(s).party.size).toBe('4');
	});

	it('applyFilters replaces the filter boxes and keeps the party', () => {
		const s = memory();
		const store = createMonsterFilterStore(s);
		store.setParty({ size: '3', ac: '70' });
		const { party: _kept, ...boxes } = freshControls();
		void _kept;
		store.applyFilters({ ...boxes, lair: true, hp: '500', extras: { ...boxes.extras, enabled: true, dodge: 20 } });
		expect(store.controls.lair).toBe(true);
		expect(store.controls.hp).toBe('500');
		expect(store.controls.extras.dodge).toBe(20);
		expect(store.controls.party).toEqual({ ...DEFAULT_CONTROLS.party, size: '3', ac: '70' });
		expect(readControls(s).hp).toBe('500');
		// a second change replaces the first: what the bar leaves blank goes back to the default
		store.applyFilters(boxes);
		expect(store.controls.hp).toBe(DEFAULT_CONTROLS.hp);
		expect(store.controls.extras).toEqual(DEFAULT_CONTROLS.extras);
		expect(store.controls.party.size).toBe('3');
	});
});

describe('party boxes', () => {
	it('a blank damage box holds "no limit", and shows blank for it', () => {
		expect(partyBoxValue('damage_out_physical', ' ')).toBe('99999');
		expect(partyBoxValue('hp', '')).toBe('');
		expect(partyBoxText('damage_out_physical', '99999', undefined)).toBe('');
		expect(partyBoxText('hp', '400', undefined)).toBe('400');
	});
	it('keeps showing what was typed, the default included', () => {
		expect(partyBoxText('damage_out_magic', '99999', '99999')).toBe('99999');
		expect(partyBoxText('damage_out_magic', '9999', '9999')).toBe('9999');
		expect(partyBoxText('damage_out_magic', '99999', '')).toBe('');
	});
	it('shows the stored value once something else wrote the box', () => {
		expect(partyBoxText('damage_out_physical', '120', '99999')).toBe('120');
		expect(partyBoxText('damage_out_physical', '99999', '120')).toBe('');
	});
});
