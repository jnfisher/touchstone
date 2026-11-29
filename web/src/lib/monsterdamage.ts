// The monster damage actions (`/api/monster-damage/*`): MME's Calculate Monster Damage vs Character and
// vs Party, and Clear Calculated Monster Damage. The server runs the simulations and keeps the arrays; this module
// shapes the requests and the progress text.
import type { CharacterDoc } from './character';
import type { PartyBoxes } from './monsters';

export type DamageMode = 'char' | 'party';

/** `GET /api/monster-damage/status`. */
export interface DamageStatus {
	char: { calculated: boolean };
	party: { calculated: boolean };
	/** A calculation in progress. */
	running: { mode: DamageMode; done: number; total: number; elapsed_ms: number; cancelling?: boolean } | null;
	/** Counts every change of the stored arrays. */
	generation: number;
}

/** What `POST /api/monster-damage/calculate` answers. */
export interface DamageDone {
	mode: DamageMode;
	monsters: number;
	skipped: number;
	elapsed_ms: number;
	/** A Cancel stopped the run: nothing was stored, the previous values stand. */
	cancelled?: boolean;
}

/** One of `FilterMonsters`' "calculate the monster damage first?" questions, as the list reports it. */
export interface DamagePrompt {
	dialog: 'calc_char' | 'recalc_char' | 'calc_party' | 'recalc_party';
	title: string;
	message: string;
	mode: DamageMode;
	/** What a No sends to `/dismiss`. */
	key: string;
}

/** One question as the list meets it again: the same dialog for the same defenses. */
export function promptId(q: DamagePrompt): string {
	return `${q.dialog}|${q.key}`;
}

/**
 * What the list does about a question it meets: calculate, unless it already tried for this very question (the run
 * failed or was cancelled), when it takes MME's "No" and lists with the damage as it stands.
 */
export function promptAction(q: DamagePrompt, tried: string | undefined): 'calculate' | 'dismiss' {
	return tried === promptId(q) ? 'dismiss' : 'calculate';
}

/**
 * The question the list remembers after its calculation for question `id`: none once the damage was stored, so the
 * same question met again (after a Clear) calculates again; the question itself when the run stored nothing, so
 * the next meeting takes MME's "No".
 */
export function triedAfter(stored: boolean, id: string): string | undefined {
	return stored ? undefined : id;
}

export const emptyStatus = (): DamageStatus => ({
	char: { calculated: false },
	party: { calculated: false },
	running: null,
	generation: 0
});

export interface CalcRequest {
	character: CharacterDoc;
	mode: DamageMode;
	party: PartyBoxes;
}

export function calcBody(character: CharacterDoc, mode: DamageMode, party: PartyBoxes): CalcRequest {
	return { character, mode, party };
}

/** The calculation needs the character's defenses (or the party boxes) and so a class and a race. */
export function canCalculate(doc: CharacterDoc | undefined): boolean {
	return !!doc && doc.class !== null && doc.race !== null;
}

export const MODE_LABEL: Record<DamageMode, string> = { char: 'vs character', party: 'vs party' };

/** MME's progress form caption, with the monsters done and the time so far. */
export function progressText(r: NonNullable<DamageStatus['running']>): string {
	if (r.cancelling) return `Cancelling the monster damage calculation... ${r.done.toLocaleString('en-US')} of ${r.total.toLocaleString('en-US')}`;
	const secs = Math.floor(r.elapsed_ms / 1000);
	return `Calculating monster damage ${MODE_LABEL[r.mode]}... ${r.done.toLocaleString('en-US')} of ${r.total.toLocaleString('en-US')} (${secs}s)`;
}

type FetchFn = typeof fetch;

export class DamageError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
		this.name = 'DamageError';
	}
}

export function createDamageClient(fetchFn: FetchFn = (...a) => fetch(...a)) {
	async function send<T>(url: string, init?: RequestInit): Promise<T> {
		const res = await fetchFn(url, init);
		if (!res.ok) {
			const reason = (await res.text().catch(() => '')).trim();
			throw new DamageError(res.status, reason || `HTTP ${res.status}`);
		}
		return (await res.json()) as T;
	}
	const post = (body: unknown): RequestInit => ({
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
	return {
		status: () => send<DamageStatus>('/api/monster-damage/status', { cache: 'no-store' }),
		calculate: (body: CalcRequest) => send<DamageDone>('/api/monster-damage/calculate', post(body)),
		/** Stop the running calculation after the monster it is on; the status answers. */
		cancel: () => send<DamageStatus>('/api/monster-damage/cancel', post({})),
		/** Both arrays, as the menu does; `mode` clears just one. */
		clear: (mode?: DamageMode) => send<DamageStatus>('/api/monster-damage/clear', post(mode ? { mode } : {})),
		dismiss: (p: Pick<DamagePrompt, 'mode' | 'key'>) =>
			send<DamageStatus>('/api/monster-damage/dismiss', post({ mode: p.mode, key: p.key }))
	};
}

export type DamageClient = ReturnType<typeof createDamageClient>;
export const damageClient = createDamageClient();

/** Who a calculation is for, as the status chip and the Calculate menu's items word it. */
export function damageWho(mode: DamageMode, characterName: string, partyNames: readonly string[]): string {
	if (mode === 'char') return characterName.trim() || 'Unnamed';
	return partyNames.length ? partyNames.join(', ') : 'the party boxes';
}
