import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaneError, type Pane, type PaneKind, type PaneRequest } from '$lib/detail';
import { createPaneLoader } from './pane.svelte';

const body: PaneRequest = { global_filter: {} as PaneRequest['global_filter'], options: {} };

function pane(kind: PaneKind, number: number): Pane {
	return {
		kind,
		number,
		text: `pane ${number}`,
		rows: [],
		references: [],
		compare: [],
		errors: [],
		header: { name: `record ${number}`, number, badges: [] },
		sources: []
	};
}

/** A client whose answers are released by hand, recording the signal of each call. */
function fake(fail?: Error) {
	const calls: { number: number; signal?: AbortSignal; release: () => void }[] = [];
	const client = {
		pane: vi.fn(
			(kind: PaneKind, number: number, _body: PaneRequest, signal?: AbortSignal) =>
				new Promise<Pane>((resolve, reject) => {
					calls.push({ number, signal, release: () => (fail ? reject(fail) : resolve(pane(kind, number))) });
				})
		)
	};
	return { client, calls };
}

async function settle() {
	await vi.runAllTimersAsync();
}

describe('pane loader', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('fetches once and shows the pane', async () => {
		const { client, calls } = fake();
		const loader = createPaneLoader(client);
		loader.load({ kind: 'items', number: 5, body });
		await settle();
		expect(client.pane).toHaveBeenCalledOnce();
		calls[0].release();
		await settle();
		expect(loader.pane?.number).toBe(5);
		expect(loader.error).toBeUndefined();
	});

	it('aborts the request in flight for a newer one', async () => {
		const { client, calls } = fake();
		const loader = createPaneLoader(client);
		loader.load({ kind: 'items', number: 5, body });
		await settle();
		loader.load({ kind: 'items', number: 6, body });
		await settle();
		expect(calls[0].signal?.aborted).toBe(true);
		calls[0].release();
		calls[1].release();
		await settle();
		expect(loader.pane?.number).toBe(6);
	});

	it('waits for a pause before asking again for the shown record', async () => {
		const { client, calls } = fake();
		const loader = createPaneLoader(client);
		loader.load({ kind: 'items', number: 5, body });
		await settle();
		calls[0].release();
		await settle();
		loader.load({ kind: 'items', number: 5, body });
		await vi.advanceTimersByTimeAsync(100);
		expect(client.pane).toHaveBeenCalledOnce();
		await vi.advanceTimersByTimeAsync(60);
		expect(client.pane).toHaveBeenCalledTimes(2);
	});

	it('reports a failure with its status', async () => {
		const { client, calls } = fake(new PaneError(404, 'no item 9'));
		const loader = createPaneLoader(client);
		loader.load({ kind: 'items', number: 9, body });
		await settle();
		calls[0].release();
		await settle();
		expect(loader.error).toBe('no item 9');
		expect(loader.status).toBe(404);
		expect(loader.pane).toBeUndefined();
	});

	it('does not show the pane of an earlier record', async () => {
		const { client, calls } = fake();
		const loader = createPaneLoader(client);
		loader.load({ kind: 'items', number: 5, body });
		await settle();
		calls[0].release();
		await settle();
		expect(loader.pane?.number).toBe(5);
		loader.load({ kind: 'items', number: 6, body });
		expect(loader.pane).toBeUndefined();
	});

	it('clears everything for no record', async () => {
		const { client, calls } = fake(new PaneError(500, 'boom'));
		const loader = createPaneLoader(client);
		loader.load({ kind: 'items', number: 5, body });
		await settle();
		calls[0].release();
		await settle();
		expect(loader.error).toBe('boom');
		loader.load(undefined);
		expect(loader.pane).toBeUndefined();
		expect(loader.error).toBeUndefined();
		expect(loader.status).toBeUndefined();
	});
});
