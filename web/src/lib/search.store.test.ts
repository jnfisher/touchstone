import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchDeps } from './search.svelte';
import { createSearchStore } from './search.svelte';
import type { SearchTables } from './search';

const empty: SearchTables = { items: [], monsters: [], spells: [], shops: [], classes: [], races: [] };

function make(over: Partial<SearchDeps> = {}) {
	const deps = {
		tables: vi.fn(async (_fresh: boolean) => empty),
		nmr: vi.fn(async () => 1.83),
		rooms: vi.fn(async (_q: string, _l: number, _s: AbortSignal) => ({ matches: [{ map: 1, room: 2, name: 'Hall' }] })),
		pages: [{ id: 'weapons', label: 'Weapons', href: '/weapons' }],
		...over
	};
	return { deps, store: createSearchStore(deps as SearchDeps) };
}
const roomIds = (s: ReturnType<typeof make>['store']) => s.groups.find((g) => g.kind === 'rooms')?.entries.map((e) => e.id);

describe('search store', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('builds the index on the first open and not again', async () => {
		const { deps, store } = make();
		await store.show();
		store.hide();
		await store.show();
		expect(deps.tables).toHaveBeenCalledTimes(1);
		expect(deps.tables).toHaveBeenCalledWith(false);
		expect(store.status).toBe('ready');
	});

	it('opens that overlap share one build', async () => {
		const { deps, store } = make();
		const a = store.show();
		const b = store.show();
		expect(store.status).toBe('loading');
		await Promise.all([a, b]);
		expect(deps.tables).toHaveBeenCalledTimes(1);
		expect(store.status).toBe('ready');
	});

	it('a refresh during a build drops that build', async () => {
		const old: SearchTables = { ...empty, monsters: [{ number: 1, name: 'Old Rat', in_game: true } as never] };
		const now: SearchTables = { ...empty, monsters: [{ number: 2, name: 'New Rat', in_game: true } as never] };
		let finishOld!: (t: SearchTables) => void;
		const tables = vi.fn(async (_fresh: boolean) => now);
		tables.mockImplementationOnce(() => new Promise<SearchTables>((resolve) => (finishOld = resolve)));
		const { store } = make({ tables });
		const first = store.show();
		// the database is read again while the first build still waits for its tables
		store.refresh();
		finishOld(old);
		await first;
		expect(store.status).toBe('idle');
		await store.show();
		expect(tables).toHaveBeenLastCalledWith(true);
		store.setQuery('rat');
		expect(store.groups.flatMap((g) => g.entries.map((e) => e.name))).toEqual(['New Rat']);
	});

	it('asks for rooms once typing pauses', async () => {
		const { deps, store } = make();
		await store.show();
		store.setQuery('hal');
		await vi.advanceTimersByTimeAsync(100);
		store.setQuery('hall');
		await vi.advanceTimersByTimeAsync(100);
		store.setQuery('hallw');
		expect(store.roomsBusy).toBe(true);
		await vi.advanceTimersByTimeAsync(300);
		expect(deps.rooms).toHaveBeenCalledTimes(1);
		expect(deps.rooms).toHaveBeenCalledWith('hallw', 8, expect.any(AbortSignal));
		expect(store.roomsBusy).toBe(false);
		expect(roomIds(store)).toEqual(['1/2']);
	});

	it('does not ask for rooms under three letters', async () => {
		const { deps, store } = make();
		await store.show();
		store.setQuery('ha');
		await vi.advanceTimersByTimeAsync(500);
		expect(deps.rooms).not.toHaveBeenCalled();
		expect(store.roomsBusy).toBe(false);
	});

	it('drops a late answer', async () => {
		const resolvers: ((v: { matches: { map: number; room: number; name: string }[] }) => void)[] = [];
		const signals: AbortSignal[] = [];
		const { store } = make({
			rooms: vi.fn(
				(_q: string, _l: number, s: AbortSignal) =>
					new Promise((resolve) => {
						signals.push(s);
						resolvers.push(resolve as never);
					})
			) as never
		});
		await store.show();
		store.setQuery('first');
		await vi.advanceTimersByTimeAsync(300);
		store.setQuery('second');
		await vi.advanceTimersByTimeAsync(300);
		expect(signals[0].aborted).toBe(true);
		resolvers[1]({ matches: [{ map: 2, room: 2, name: 'Second' }] });
		await vi.advanceTimersByTimeAsync(0);
		resolvers[0]({ matches: [{ map: 1, room: 1, name: 'First' }] });
		await vi.advanceTimersByTimeAsync(0);
		expect(roomIds(store)).toEqual(['2/2']);
	});

	it('a map/room query needs no request', async () => {
		const { deps, store } = make();
		await store.show();
		store.setQuery('1/224');
		await vi.advanceTimersByTimeAsync(500);
		expect(deps.rooms).not.toHaveBeenCalled();
		expect(roomIds(store)).toEqual(['1/224']);
	});

	it('a failed room search leaves the other results', async () => {
		const { store } = make({ rooms: vi.fn(async () => Promise.reject(new Error('down'))) as never });
		await store.show();
		store.setQuery('weap');
		await vi.advanceTimersByTimeAsync(300);
		expect(store.groups.map((g) => g.kind)).toEqual(['page']);
		expect(store.roomsBusy).toBe(false);
	});

	it('reports an index that could not be built', async () => {
		const tables = vi.fn(async (_fresh: boolean) => empty);
		tables.mockRejectedValueOnce(new Error('offline'));
		const { store } = make({ tables });
		await store.show();
		expect(store.status).toBe('error');
		expect(store.error).toBe('offline');
		store.refresh();
		await store.show();
		expect(store.status).toBe('ready');
	});

	it('refresh rebuilds with fresh tables', async () => {
		const { deps, store } = make();
		await store.show();
		store.refresh();
		await store.show();
		expect(deps.tables).toHaveBeenCalledTimes(2);
		expect(deps.tables).toHaveBeenLastCalledWith(true);
	});

	it('hide clears the query', async () => {
		const signals: AbortSignal[] = [];
		const { deps, store } = make({
			rooms: vi.fn((_q: string, _l: number, s: AbortSignal) => {
				signals.push(s);
				return new Promise(() => {});
			}) as never
		});
		await store.show();
		store.setQuery('weapons');
		await vi.advanceTimersByTimeAsync(300);
		expect(store.roomsBusy).toBe(true);
		store.hide();
		expect(store.query).toBe('');
		expect(store.open).toBe(false);
		expect(signals[0].aborted).toBe(true);
		expect(store.roomsBusy).toBe(false);
		// a request that was still waiting for the pause is not sent after the palette closed
		void store.show();
		store.setQuery('hall');
		store.hide();
		await vi.advanceTimersByTimeAsync(500);
		expect(deps.rooms).toHaveBeenCalledTimes(1);
	});
});
