// The address's query string as a page's state. A page reads its parameters from `query.params` and changes
// them with `query.set`; several changes made in one go become one navigation. Replacing the history entry
// is the default: a filter or a selected row is not a place to go back to.
import { goto } from '$app/navigation';
import { navigating, page } from '$app/state';
import { addressKey, applyQuery, type QueryChange } from './urlstate';

/**
 * The least time between two writes. Browsers refuse history changes that come too fast (the strictest
 * limit is Safari's, 100 in 30 seconds; Firefox throws after 200 in 10), and a held arrow key asks for
 * about 30 a second. The first change of a burst is written at once; the rest wait and are written together.
 */
const SPACING_MS = 320;

/** The changes waiting to be written, and the page they were made on. */
let pending: { path: string; change: QueryChange; push: boolean } | undefined;
let scheduled = false;
/** The navigation this module started that has not finished: the address it leads to. */
let flight: { path: string; search: string } | undefined;
let lastWrite = -SPACING_MS;
let writing = false;
/**
 * The addresses the page's own state accounts for while a write is under way: the one its last change was made
 * on, and each one this module navigated to since. Any other address on screen came from somewhere else.
 */
const known = new Set<string>();

function current(): string {
	return addressKey(page.url.pathname, page.url.search);
}

function settle() {
	writing = pending !== undefined || flight !== undefined;
	if (!writing) known.clear();
}

/**
 * A navigation this module did not start (Back, Forward, a link) while a write was under way: its address is
 * the page's to take, and the changes still waiting were made on the address it replaced, so they are dropped.
 */
function sync() {
	if (!writing || known.has(current())) return;
	pending = undefined;
	flight = undefined;
	settle();
}

function flush() {
	scheduled = false;
	sync();
	const job = pending;
	pending = undefined;
	// A change is for the page it was made on. One that outlives it (the page was left, or is being left:
	// a navigation started here would take the place of the user's own) is dropped.
	const leaving = navigating.to !== null && navigating.to.url.pathname !== job?.path;
	if (job && !leaving && page.url.pathname === job.path) {
		// on top of a write that has not landed yet, or the two would each undo the other's keys
		const base = flight?.path === job.path ? flight.search : page.url.search;
		const next = applyQuery(base, job.change);
		// compared as `applyQuery` spells both, so an address written by hand in another encoding is not rewritten for nothing
		if (next !== applyQuery(base, {})) {
			const mine = { path: job.path, search: next };
			flight = mine;
			known.add(addressKey(mine.path, mine.search));
			lastWrite = performance.now();
			// a later write supersedes this one: only the newest may say that nothing is in flight
			const done = () => {
				if (flight === mine) flight = undefined;
				settle();
			};
			goto(job.path + next + page.url.hash, { replaceState: !job.push, keepFocus: true, noScroll: true }).then(done, done);
		}
	}
	settle();
}

export const query = {
	/** The address's parameters; reactive, as `page.url` is. */
	get params(): URLSearchParams {
		return page.url.searchParams;
	},
	/**
	 * True from a `set` until the address has caught up, while the address on screen is one the page's own
	 * writes account for. Not reactive. A page that mirrors a parameter into state of its own copies the address
	 * into that state only while this is false: the address then shows the page's own, slightly older write, and
	 * must not override what the user did since. An address that came from Back, Forward or a link makes it false
	 * at once, and drops the page's changes that had not been written yet.
	 */
	get writing(): boolean {
		sync();
		return writing;
	},
	/** Sets or removes parameters (see `applyQuery`). `push` adds a history entry instead of replacing this one. */
	set(change: QueryChange, opts: { push?: boolean } = {}): void {
		sync();
		const path = page.url.pathname;
		const push = opts.push === true;
		if (pending?.path === path) {
			pending.change = { ...pending.change, ...change };
			pending.push ||= push;
		} else {
			pending = { path, change: { ...change }, push };
		}
		// the change is made on the address on screen, which the page's state now accounts for
		known.add(current());
		writing = true;
		if (scheduled) return;
		scheduled = true;
		const wait = lastWrite + SPACING_MS - performance.now();
		if (wait > 0) setTimeout(flush, wait);
		else queueMicrotask(flush);
	}
};
