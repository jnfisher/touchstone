// The pane request of a self-loading view (the record page). The component owns the effect and calls
// `load` from it, so this module has no `$effect` and its timing is tested in Node.
import { untrack } from 'svelte';
import { PaneError, paneClient, type Pane, type PaneKind, type PaneRequest } from '$lib/detail';

export interface PaneLoadRequest {
	kind: PaneKind;
	number: number;
	body: PaneRequest;
}

type Client = Pick<typeof paneClient, 'pane'>;

/** An edit to the shown record waits for a pause in the typing; a new record is asked for at once. */
const EDIT_DELAY_MS = 150;

export function createPaneLoader(client: Client = paneClient) {
	let pane = $state.raw<Pane>();
	let error = $state<string>();
	let status = $state<number>();
	let last = $state.raw<{ kind: PaneKind; number: number }>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	let ctl: AbortController | undefined;

	const isLast = (p: Pane | undefined) => !!p && !!last && p.kind === last.kind && p.number === last.number;

	function cancel() {
		clearTimeout(timer);
		timer = undefined;
		ctl?.abort();
		ctl = undefined;
	}

	// Called from the host's effect: what it reads here is its own bookkeeping, not what the effect follows.
	function load(request: PaneLoadRequest | undefined) {
		untrack(() => start(request));
	}

	function start(request: PaneLoadRequest | undefined) {
		cancel();
		if (!request) {
			last = undefined;
			pane = undefined;
			error = undefined;
			status = undefined;
			return;
		}
		const { kind, number, body } = request;
		const same = !!last && last.kind === kind && last.number === number;
		// a failure belongs to the record it was for
		if (!same) {
			error = undefined;
			status = undefined;
		}
		last = { kind, number };
		const shown = isLast(pane);
		const mine = new AbortController();
		ctl = mine;
		timer = setTimeout(
			async () => {
				timer = undefined;
				try {
					const p = await client.pane(kind, number, body, mine.signal);
					if (mine.signal.aborted) return;
					pane = p;
					error = undefined;
					status = undefined;
				} catch (e) {
					if (mine.signal.aborted) return;
					error = e instanceof Error ? e.message : String(e);
					status = e instanceof PaneError ? e.status : undefined;
				}
			},
			shown ? EDIT_DELAY_MS : 0
		);
	}

	return {
		/** Only the pane of the last request: another record's would flash while the new one loads. */
		get pane(): Pane | undefined {
			return isLast(pane) ? pane : undefined;
		},
		get error() {
			return error;
		},
		get status() {
			return status;
		},
		load,
		cancel
	};
}

export type PaneLoader = ReturnType<typeof createPaneLoader>;
