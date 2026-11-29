// The class and race build's small rules: the numbers of a build as table rows, the picker's options
// and the Spellbook button's note. The numbers and the text come from the server
// (`/api/class-race-builder`); nothing here parses the text.
import type { BuilderSpellbook, ClassRaceBuild } from './api';

/** `Classes.MageryType` names, in the order of the codes. */
const MAGERY = ['None', 'Mage', 'Priest', 'Druid', 'Bard', 'Kai'];

/** What the Spellbook button reports besides opening the Spell Book (which `bookSeed` fills):
 * "No Magic" for a class without magery. An empty note means the click did nothing. */
export function spellbookNote(sb: BuilderSpellbook, className: string): string {
	if (sb.action === 'nothing') return '';
	if (sb.action === 'no_magic') return 'No Magic';
	const kind = MAGERY[sb.magery ?? 0] ?? String(sb.magery);
	return `Spell book for ${className}: level ${sb.level}, ${kind} magery, magery level ${sb.magery_level}`;
}

/** The pair the builder sends: the selected row on its own side and the picked row on the other. */
export function pairFor(kind: 'race' | 'class', selected: number, picked: number | undefined) {
	const other = picked ?? 0;
	return kind === 'race' ? { race: selected, class: other } : { race: other, class: selected };
}

/** A trainer markup the exp request can carry: a whole percent of up to three digits. */
export function validMarkup(m: number | null): m is number {
	return m !== null && Number.isInteger(m) && m >= 0 && m <= 999;
}

export interface BuildRow {
	level: number;
	exp: string;
	health: string;
	hp: string;
	weapon: string;
	agility: string;
	swings: string;
	damage: string;
}

export interface BuildView {
	expChart: string;
	hpRoll: string;
	/** Which column groups the pair has numbers for. */
	show: { exp: boolean; hp: boolean; speed: boolean };
	rows: BuildRow[];
}

const text = (n: number | null): string => (n === null ? '' : String(n));

/** A range of two numbers, or nothing when either is missing. */
function range(lo: number | null, hi: number | null): string {
	return lo === null || hi === null ? '' : `${lo}-${hi}`;
}

export function buildView(b: ClassRaceBuild): BuildView {
	return {
		expChart: b.exp_chart === null ? '' : `${b.exp_chart}%`,
		hpRoll: b.hp_roll ? `${b.hp_roll.min}-${b.hp_roll.max}` : '',
		show: {
			exp: b.steps.some((s) => s.exp !== null),
			hp: b.steps.some((s) => s.health !== null),
			speed: b.steps.some((s) => s.agility !== null)
		},
		rows: b.steps.map((s) => ({
			level: s.level,
			exp: s.exp === null ? '' : s.exp.toLocaleString('en-US'),
			health: text(s.health),
			hp: range(s.hp_min, s.hp_max),
			weapon: s.weapon_speed === null || s.weapon_damage === null ? '' : `${s.weapon_speed}/${s.weapon_damage}`,
			agility: text(s.agility),
			swings: text(s.swings),
			damage: text(s.damage)
		}))
	};
}

/** The picker's options: the named rows, in table order. */
export function otherOptions(rows: { number: number; name: string }[]): { value: string; label: string }[] {
	return rows.filter((r) => r.name !== '').map((r) => ({ value: String(r.number), label: r.name }));
}
