// The character sheet's pure parts, shared by the Sandbox and a realm character: the order of the slot grid,
// the list request behind a slot's candidates and how its answer is read, the stat tiles and the carried
// stacks. Every number is a field of a server response, passed on unchanged.
import type { CharacterDoc, EvalState } from './character';
import type { Tile } from './components/detail/view';
import { deltaText, evaluateBody, VS_WORN_WORDS, type EvalOptions, type EvalRequest, type EvalTable } from './evaluate';
import { DEFAULT_FILTER } from './globalfilter';
import type { RealmDetail } from './realm';

/** The grid's order: weapon and off-hand first, then head to feet, then Worn and Everywhere. */
export const SLOT_ORDER: readonly number[] = [16, 15, 0, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 19];

/** Equipment slot to the Armour list's `slot` filter key; the weapon slot reads the Weapons list. */
export const SLOT_FILTER: Record<number, string | null> = {
	0: 'head',
	1: 'ears',
	2: 'neck',
	3: 'back',
	4: 'torso',
	5: 'arms',
	6: 'wrist',
	7: 'wrist',
	8: 'hands',
	9: 'finger',
	10: 'finger',
	11: 'waist',
	12: 'legs',
	13: 'feet',
	14: 'worn',
	15: 'off_hand',
	16: null,
	17: 'eyes',
	18: 'face',
	19: 'everywhere'
};

/**
 * The list request for one slot's candidates. The filter is the character itself, whatever the lists' own
 * "Usable by" says, at the minimum item level the equip call applies, so a listed item is one "Wear" accepts.
 */
export function slotRequest(slot: number, doc: CharacterDoc, minItemLevel = 0): { tab: 'weapons' | 'armour'; body: EvalRequest } {
	const filter = { ...DEFAULT_FILTER, use_character: true, min_item_level: minItemLevel };
	const weapon = SLOT_FILTER[slot] === null;
	const options: EvalOptions = weapon ? { vs_worn: true } : { armour: { slot: SLOT_FILTER[slot] ?? undefined }, vs_worn: true };
	return { tab: weapon ? 'weapons' : 'armour', body: evaluateBody(doc, filter, options) };
}

export interface CarriedRow {
	where: 'carried' | 'stash';
	item: number;
	name: string;
	qty: number;
}

export function carriedRows(doc: Pick<CharacterDoc, 'carried' | 'stash'>, name: (n: number) => string | undefined): CarriedRow[] {
	const rows = (where: CarriedRow['where'], list: { item: number; qty: number }[] | undefined): CarriedRow[] =>
		(list ?? []).map((s) => ({ where, item: s.item, name: name(s.item) ?? `Item ${s.item}`, qty: s.qty }));
	return [...rows('carried', doc.carried), ...rows('stash', doc.stash)];
}

export interface Candidate {
	number: number;
	name: string;
	worn: boolean;
	upgrade: boolean;
	deltas: { id: string; label: string; text: string; verdict: 'better' | 'worse' }[];
}

/**
 * A slot's rows as the popover lists them. `here` is the item worn in the slot the popover belongs to; for
 * the paired slots the server may have compared with the other one, so `against` names the item it used.
 */
export function candidates(table: EvalTable, here: number): { against: string; rows: Candidate[] } {
	const nameAt = table.columns.findIndex((c) => c.id === 'name');
	const cols = table.vs_worn?.columns ?? [];
	const listed = table.rows.filter((r) => r.number > 0);

	// a worn row is compared with itself, so it says nothing about what the others stand against
	const compared = listed.filter((r) => r.vs_worn !== undefined);
	const ref = compared.find((r) => r.vs_worn!.worn !== r.number) ?? compared[0];
	const wornEntry = ref ? table.vs_worn?.worn.find((w) => w.slot === ref.vs_worn!.slot) : undefined;
	const against = wornEntry?.name ?? 'nothing';

	const first = cols[0];
	const rank = (r: (typeof listed)[number]) => {
		const d = r.vs_worn?.deltas[0] ?? 0;
		return first?.better === 'lower' ? -d : d;
	};
	const group = (r: (typeof listed)[number]) => (r.number === here ? 0 : r.vs_worn?.upgrade === true ? 1 : 2);

	const rows = [...listed]
		.sort((a, b) => group(a) - group(b) || rank(b) - rank(a) || name(a).localeCompare(name(b)))
		.map((r): Candidate => ({
			number: r.number,
			name: name(r),
			worn: r.number === here,
			upgrade: r.vs_worn?.upgrade === true,
			deltas: r.vs_worn
				? cols.flatMap((c, i) => {
						const d = r.vs_worn!.deltas[i] ?? 0;
						if (d === 0) return [];
						const good = c.better === 'higher' ? d > 0 : d < 0;
						return [{ id: c.id, label: VS_WORN_WORDS[c.id]?.label ?? c.header, text: deltaText(d), verdict: good ? 'better' : 'worse' }];
					})
				: []
		}));
	return { against, rows };

	function name(r: (typeof listed)[number]): string {
		return nameAt < 0 ? '' : (r.cells[nameAt]?.text ?? '');
	}
}

/**
 * The six numbers at the head of the sheet. Hit points and mana are the character's own (the Vitals figures);
 * `lblInvenCharStat(5)` and `(6)` are only what gear and bless add to them, and its damage entries are
 * bonuses too, so none of those stands under a total's name here. Armour and accuracy are that list's totals.
 */
export function sheetTiles(ev: EvalState): Tile[] {
	const s = ev.stats;
	const known = (n: number | null) => (n === null ? '\u2014' : String(n));
	const range = ev.hp.min !== null && ev.hp.max !== null ? `${ev.hp.min} to ${ev.hp.max}` : undefined;
	return [
		{ id: 'hp', label: 'Hit points', value: known(ev.hp.average), sub: range },
		{ id: 'mana', label: 'Mana', value: known(ev.mana.max_mana) },
		{ id: 'defence', label: 'AC / DR', value: `${s[2]} / ${s[3]}` },
		{ id: 'accuracy', label: 'Accuracy', value: s[10] },
		{ id: 'dodge', label: 'Dodge', value: String(ev.dodge) },
		{ id: 'encum', label: 'Encumbrance', value: `${ev.encum.current} / ${ev.encum.max}`, sub: ev.encum.tag ?? undefined }
	];
}

/** A realm character's gear on MME's twenty slots, the wielded weapon in 16 when MME has a place for it. */
export function wornSlots(d: Pick<RealmDetail, 'worn' | 'weapon'>): { item: number; name: string }[] {
	const slots = Array.from({ length: 20 }, () => ({ item: 0, name: '' }));
	for (const w of d.worn) {
		if (w.mme_slot >= 0 && w.mme_slot < 20) slots[w.mme_slot] = { item: w.item, name: w.name };
	}
	if (d.weapon?.mapped) slots[16] = { item: d.weapon.item, name: d.weapon.name };
	return slots;
}
