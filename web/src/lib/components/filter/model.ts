/**
 * The filter bar's model: a list of filter definitions and a plain values object. The same definitions
 * draw the bar, decide what counts as an active filter, and turn the values into a query string and back,
 * so a list's toolbar and its address can never disagree about what a filter means.
 */

export type FilterValue = boolean | number | string | string[] | null;
export type FilterValues = Record<string, FilterValue>;

export interface FilterOption {
	value: string;
	label: string;
}

export interface FilterDef {
	/** Key in `FilterValues`, unique in a list. */
	id: string;
	/** Query-string key, unique in a list. */
	param: string;
	kind: 'facet' | 'toggle' | 'number' | 'select' | 'text';
	label: string;
	/** One line under the field in the popover. */
	hint?: string;
	/** Heading in the popover; defs without one come first. */
	group?: string;
	/** Facet and select. */
	options?: FilterOption[];
	/** Facet only: several values at once. */
	multiple?: boolean;
	/** Number only. */
	min?: number;
	max?: number;
	/** Number and text; the default for number is 'no limit'. */
	placeholder?: string;
	/** Id of a def that must be active for this one to count. */
	needs?: string;
	/** Id of the def whose pill shows this one (no pill of its own). */
	pillOf?: string;
	/** 'custom': not drawn or cleared by the bar; its owner draws it. */
	place?: 'bar' | 'custom';
	pill?: (value: FilterValue, values: FilterValues) => string;
}

/** The value that filters nothing, fixed by kind so that "off" never depends on who wrote the def. */
export function offValue(def: FilterDef): FilterValue {
	switch (def.kind) {
		case 'facet':
			return def.multiple ? [] : '';
		case 'toggle':
			return false;
		case 'number':
			return null;
		case 'select':
		case 'text':
			return '';
	}
}

export function emptyValues(defs: FilterDef[]): FilterValues {
	return Object.fromEntries(defs.map((def) => [def.id, offValue(def)]));
}

const find = (defs: FilterDef[], id: string) => defs.find((def) => def.id === id);

/** A value of the wrong shape for its kind (a missing key, a stale object) is off, not an error. */
function isOff(def: FilterDef, value: FilterValue | undefined): boolean {
	switch (def.kind) {
		case 'facet':
			if (def.multiple) return !Array.isArray(value) || value.length === 0;
			return typeof value !== 'string' || value === '';
		case 'toggle':
			return value !== true;
		case 'number':
			return typeof value !== 'number' || !Number.isFinite(value);
		case 'select':
			return typeof value !== 'string' || value === '';
		case 'text':
			return typeof value !== 'string' || value.trim() === '';
	}
}

// `seen` stops two defs that need each other from recursing for ever; such a pair is never active.
function active(defs: FilterDef[], values: FilterValues, id: string, seen: Set<string>): boolean {
	const def = find(defs, id);
	if (!def || seen.has(id) || isOff(def, values[id])) return false;
	if (def.needs === undefined) return true;
	return active(defs, values, def.needs, new Set(seen).add(id));
}

export function isActive(defs: FilterDef[], values: FilterValues, id: string): boolean {
	return active(defs, values, id, new Set());
}

function toNumber(def: FilterDef, value: FilterValue): number | null {
	let n: number;
	if (typeof value === 'number') n = value;
	else if (typeof value === 'string' && value.trim() !== '') n = Number(value.trim());
	else return null;
	if (!Number.isFinite(n)) return null;
	n = Math.trunc(n);
	if (def.min !== undefined && n < def.min) n = def.min;
	if (def.max !== undefined && n > def.max) n = def.max;
	// Truncating -0.5 leaves -0, which would compare unequal to 0 and still print as '0'.
	return n === 0 ? 0 : n;
}

function toChoice(def: FilterDef, value: FilterValue): string {
	if (typeof value !== 'string') return '';
	const options = def.options ?? [];
	return options.length === 0 || options.some((option) => option.value === value) ? value : '';
}

function toChoices(def: FilterDef, value: FilterValue): string[] {
	if (!Array.isArray(value)) return [];
	const given = [...new Set(value.filter((entry) => typeof entry === 'string' && entry !== ''))];
	const options = def.options ?? [];
	if (options.length === 0) return given;
	return options.map((option) => option.value).filter((entry) => given.includes(entry));
}

function normalise(def: FilterDef, value: FilterValue): FilterValue {
	switch (def.kind) {
		case 'facet':
			return def.multiple ? toChoices(def, value) : toChoice(def, value);
		case 'toggle':
			return value === true;
		case 'number':
			return toNumber(def, value);
		case 'select':
			return toChoice(def, value);
		case 'text':
			return typeof value === 'string' ? value : '';
	}
}

/** A new values object with `id` set to `value`, normalised for the def's kind. */
export function setValue(defs: FilterDef[], values: FilterValues, id: string, value: FilterValue): FilterValues {
	const def = find(defs, id);
	if (!def) return values;
	return { ...values, [id]: normalise(def, value) };
}

/** The facet's value after a click on the chip for `value`. */
export function toggleFacet(def: FilterDef, current: FilterValue, value: string): FilterValue {
	if (!def.multiple) return current === value ? '' : value;
	const chosen = Array.isArray(current) ? current : [];
	const next = chosen.includes(value) ? chosen.filter((entry) => entry !== value) : [...chosen, value];
	return toChoices(def, next);
}

function pillText(def: FilterDef, value: FilterValue, values: FilterValues): string {
	if (def.pill) return def.pill(value, values);
	switch (def.kind) {
		case 'toggle':
			return def.label;
		case 'number':
			return `${def.label} ${value}`;
		case 'select':
			return `${def.label}: ${def.options?.find((option) => option.value === value)?.label ?? value}`;
		default:
			// Trimmed as the address has it: the box keeps the spaces being typed, the pill has no use for them.
			return `${def.label}: ${String(value).trim()}`;
	}
}

/** The removable pills: a facet's choice shows on its chips, so facets make none. */
export function pills(defs: FilterDef[], values: FilterValues): { id: string; text: string }[] {
	return defs
		.filter(
			(def) =>
				def.kind !== 'facet' &&
				def.pillOf === undefined &&
				def.place !== 'custom' &&
				isActive(defs, values, def.id)
		)
		.map((def) => ({ id: def.id, text: pillText(def, values[def.id], values) }));
}

/**
 * `id` back to off, with everything that hangs on it (shown in its pill, or counting only while it is
 * active), so removing a pill leaves no hidden value behind to come back with the next change.
 */
export function clearOne(defs: FilterDef[], values: FilterValues, id: string): FilterValues {
	if (!find(defs, id)) return values;
	const cleared = new Set([id]);
	// Repeats until nothing is added: what hangs on a cleared def may have its own dependants.
	for (let grown = true; grown; ) {
		grown = false;
		for (const def of defs) {
			if (cleared.has(def.id)) continue;
			if ((def.pillOf !== undefined && cleared.has(def.pillOf)) || (def.needs !== undefined && cleared.has(def.needs))) {
				cleared.add(def.id);
				grown = true;
			}
		}
	}
	const next = { ...values };
	for (const def of defs) if (cleared.has(def.id)) next[def.id] = offValue(def);
	return next;
}

/** Everything the bar draws back to off; a custom def is its owner's to clear. */
export function clearAll(defs: FilterDef[], values: FilterValues): FilterValues {
	const next = { ...values };
	for (const def of defs) if (def.place !== 'custom') next[def.id] = offValue(def);
	return next;
}

/** How many filters the bar itself shows as on: a def shown in another's pill is not counted twice. */
export function activeCount(defs: FilterDef[], values: FilterValues): number {
	return defs.filter((def) => def.place !== 'custom' && def.pillOf === undefined && isActive(defs, values, def.id))
		.length;
}

/** One query-string entry per active def, keyed by `param`. */
export function toQuery(defs: FilterDef[], values: FilterValues): Record<string, string> {
	const query: Record<string, string> = {};
	for (const def of defs) {
		if (!isActive(defs, values, def.id)) continue;
		const value = values[def.id];
		if (def.kind === 'toggle') query[def.param] = '1';
		else if (Array.isArray(value)) query[def.param] = value.join(',');
		else if (def.kind === 'text') query[def.param] = String(value).trim();
		else query[def.param] = String(value);
	}
	return query;
}

/**
 * The inverse of `toQuery`. Every value goes through `setValue`, so a damaged or foreign address falls
 * back to off instead of reaching the list.
 */
export function fromQuery(defs: FilterDef[], get: (param: string) => string | null): FilterValues {
	let values = emptyValues(defs);
	for (const def of defs) {
		const text = get(def.param);
		if (text === null) continue;
		if (def.kind === 'toggle') values = setValue(defs, values, def.id, text === '1');
		else if (def.kind === 'facet' && def.multiple) values = setValue(defs, values, def.id, text.split(','));
		else values = setValue(defs, values, def.id, text);
	}
	return values;
}

/** The parameters these defs own: a page removes exactly these before writing the new ones. */
export function ownParams(defs: FilterDef[]): string[] {
	return defs.map((def) => def.param);
}
