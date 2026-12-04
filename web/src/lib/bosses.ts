// The Bosses tab: the monsters worth planning a character's progress around, grouped by the area they live in
// or by a rough level band. The list comes from `/api/bosses` (worked out once per load on the server); this
// module holds the wire types, the client, and the grouping, filtering and wording the tab draws. The area
// and rough level are touchstone's own guides, not MME numbers (docs/differences.md, "Bosses tab").

export interface BossDrop {
	item: number;
	name: string;
	percent: number;
	chest: boolean;
}

export interface Boss {
	number: number;
	name: string;
	area: string;
	room: [number, number] | null;
	room_name: string;
	level: number;
	/** The first level of the band the level falls in: 1, 5, 10, 15... */
	band: number;
	/** The magic level a weapon needs to hit it; 0 when any weapon does. */
	magic: number;
	ac: number;
	dr: number;
	mr: number;
	hp: number;
	exp: number;
	/** Average damage a round against an unarmoured defender. */
	damage: number;
	regen_hours: number;
	game_limit: number;
	undead: boolean;
	drops: BossDrop[];
}

export interface BossList {
	bosses: Boss[];
}

export type GroupBy = 'area' | 'level';

export const GROUP_BY: readonly { id: GroupBy; label: string }[] = [
	{ id: 'area', label: 'Area' },
	{ id: 'level', label: 'Level' }
];

export function parseGroupBy(s: string | null | undefined): GroupBy {
	return s === 'level' ? 'level' : 'area';
}

type FetchFn = typeof fetch;

export class BossesError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
		this.name = 'BossesError';
	}
}

export function createBossesClient(fetchFn: FetchFn = (...a) => fetch(...a)) {
	return {
		async list(signal?: AbortSignal): Promise<BossList> {
			const res = await fetchFn('/api/bosses', { signal });
			if (!res.ok) {
				const reason = (await res.text().catch(() => '')).trim();
				throw new BossesError(res.status, reason || `HTTP ${res.status}`);
			}
			return (await res.json()) as BossList;
		}
	};
}
export type BossesClient = ReturnType<typeof createBossesClient>;
export const bossesClient = createBossesClient();

// ---------- filtering and grouping ----------

export interface LevelRange {
	min?: number;
	max?: number;
}

/** A level box's text as a level: a whole number from 1 to 999, else undefined (no bound). */
export function parseLevel(text: string): number | undefined {
	const t = text.trim();
	if (!/^\d{1,3}$/.test(t)) return undefined;
	const n = Number(t);
	return n >= 1 ? n : undefined;
}

/** The search matches the boss's name, its area, its room and what it drops. */
export function matches(b: Boss, search: string): boolean {
	const q = search.trim().toLowerCase();
	if (!q) return true;
	const hay = [b.name, b.area, b.room_name, ...b.drops.map((d) => d.name)];
	return hay.some((s) => s.toLowerCase().includes(q));
}

export function inRange(b: Boss, r: LevelRange): boolean {
	return (r.min === undefined || b.level >= r.min) && (r.max === undefined || b.level <= r.max);
}

export interface BossGroup {
	key: string;
	title: string;
	/** "Levels 15-22, 4 bosses". */
	sub: string;
	bosses: Boss[];
}

export function bandLabel(band: number): string {
	return band < 5 ? 'Levels 1-4' : `Levels ${band}-${band + 4}`;
}

function count(n: number): string {
	return `${n} ${n === 1 ? 'boss' : 'bosses'}`;
}

function levelSpan(list: Boss[]): string {
	const lo = Math.min(...list.map((b) => b.level));
	const hi = Math.max(...list.map((b) => b.level));
	return lo === hi ? `Level ${lo}` : `Levels ${lo}-${hi}`;
}

const byName = (a: Boss, b: Boss) => a.name.localeCompare(b.name) || a.number - b.number;

/**
 * The bosses the filters leave, grouped. By area: each area's bosses from the easiest, the areas in the order of
 * their easiest boss, so reading down is the order a character meets them. By level: five-level bands, each band's
 * bosses from the easiest.
 */
export function groupBosses(list: Boss[], by: GroupBy, search = '', range: LevelRange = {}): BossGroup[] {
	const kept = list.filter((b) => matches(b, search) && inRange(b, range));
	const groups = new Map<string, Boss[]>();
	for (const b of kept) {
		const key = by === 'area' ? b.area : String(b.band);
		const g = groups.get(key);
		if (g) g.push(b);
		else groups.set(key, [b]);
	}
	const out: BossGroup[] = [];
	for (const [key, bosses] of groups) {
		if (by === 'area') {
			bosses.sort((a, b) => a.level - b.level || byName(a, b));
			out.push({ key, title: key, sub: `${levelSpan(bosses)}, ${count(bosses.length)}`, bosses });
		} else {
			bosses.sort((a, b) => a.level - b.level || a.area.localeCompare(b.area) || byName(a, b));
			out.push({ key, title: bandLabel(Number(key)), sub: count(bosses.length), bosses });
		}
	}
	if (by === 'area') {
		out.sort((a, b) => a.bosses[0].level - b.bosses[0].level || a.title.localeCompare(b.title));
	} else {
		out.sort((a, b) => Number(a.key) - Number(b.key));
	}
	return out;
}

// ---------- words ----------

export function magicText(magic: number): string {
	return magic > 0 ? `+${magic}` : 'None';
}

export function magicHint(magic: number): string {
	return magic > 0
		? `Needs a weapon of magic level ${magic} or better to hit (less any Hit Magical you have); fists and feet do nothing`
		: 'Any weapon hits it';
}

export function expText(exp: number): string {
	if (exp >= 1_000_000) return `${(exp / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`;
	if (exp >= 10_000) return `${Math.round(exp / 1000).toLocaleString('en-US')}k`;
	return exp.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/** A drop as the row shows it: "black flail 5%", a chest marked as such. */
export function dropText(d: BossDrop): string {
	return `${d.name}${d.chest ? ' (chest)' : ''} ${d.percent}%`;
}

/** The drops, best chance first. */
export function sortedDrops(b: Boss): BossDrop[] {
	return [...b.drops].sort((x, y) => y.percent - x.percent || x.name.localeCompare(y.name));
}

export const LEVEL_HINT =
	"touchstone's rough guide from the boss's damage a round and hit points; the game gives monsters no level";
export const DAMAGE_HINT = 'Average damage a round against an unarmoured character with 50 magic resistance';
