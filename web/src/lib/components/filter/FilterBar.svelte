<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Popover from '$lib/components/ui/popover';
	import FacetChips from './FacetChips.svelte';
	import FilterFields, { isField } from './FilterFields.svelte';
	import FilterPills from './FilterPills.svelte';
	import {
		activeCount,
		clearAll,
		clearOne,
		pills,
		setValue,
		type FilterDef,
		type FilterValue,
		type FilterValues
	} from './model';

	let {
		title,
		shown,
		total,
		ready = true,
		search = $bindable(''),
		onsearch,
		onclear,
		defs = [],
		values = {},
		counts,
		onchange,
		lead,
		actions,
		children
	}: {
		title: string;
		shown: number;
		total: number;
		/** The count is drawn only when ready: a list that is still loading has no honest "0 of 0". */
		ready?: boolean;
		search?: string;
		/** Every keystroke in the search box. */
		onsearch?: (text: string) => void;
		/** "Clear all" was pressed, after the values were cleared: the list drops what the bar cannot see. */
		onclear?: () => void;
		defs?: FilterDef[];
		values?: FilterValues;
		/** Rows per option, by facet def id. */
		counts?: Record<string, Record<string, number> | undefined>;
		/** The whole next values object. The bar keeps no copy; the list owns the values. */
		onchange?: (next: FilterValues) => void;
		/** After the search box. */
		lead?: Snippet;
		/** At the right-hand end of row one. */
		actions?: Snippet;
		/** Under the facet chips. */
		children?: Snippet;
	} = $props();

	const active = $derived(activeCount(defs, values));
	const shownPills = $derived(pills(defs, values));
	const facets = $derived(defs.filter((def) => def.kind === 'facet' && def.place !== 'custom'));
	const hasFields = $derived(defs.some(isField));

	const set = (id: string, value: FilterValue) => onchange?.(setValue(defs, values, id, value));

	function setSearch(text: string) {
		search = text;
		onsearch?.(text);
	}

	function onSearchKey(e: KeyboardEvent) {
		if (e.key !== 'Escape' || search === '') return;
		// Ours alone while there is text: some browsers clear a search box on Escape themselves (a second
		// input event), and a dialog or sheet around the bar should close on the next press, not this one.
		e.preventDefault();
		e.stopPropagation();
		setSearch('');
	}

	function clearEverything() {
		setSearch('');
		onchange?.(clearAll(defs, values));
		onclear?.();
	}
</script>

<div data-testid="filter-bar" data-active={active > 0} class="flex flex-col gap-1.5">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<h2 data-testid="title" class="text-base font-semibold">{title}</h2>
		<!-- No whitespace inside: scripts read this text as it is. -->
		<span data-testid="count" aria-live="polite" class="num text-sm text-muted-foreground"
			>{ready ? `${shown.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}` : ''}</span
		>
		<!-- `data-list-filter` is what the shell's `/` shortcut focuses, so the bar listens on no window. -->
		<Input
			type="search"
			placeholder="Search..."
			aria-label="Search {title}"
			data-testid="list-search"
			data-list-filter
			class="w-full sm:w-56"
			value={search}
			oninput={(e) => setSearch(e.currentTarget.value)}
			onkeydown={onSearchKey}
		/>
		{@render lead?.()}
		{#if hasFields}
			<Popover.Root>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" size="sm" data-testid="filter-add">+ Filter</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content data-testid="filter-popover" align="start" class="w-80">
					<FilterFields {defs} {values} onchange={set} />
				</Popover.Content>
			</Popover.Root>
		{/if}
		{#if shownPills.length > 0}
			<!-- One row that scrolls sideways on a phone; from sm the pills lay out in the bar itself. A scrolling
				box clips what is drawn outside it, so the padding (taken back by the margin) is the room the
				pills' focus rings need. Not drawn while empty: an empty box would still take a gap in the row. -->
			<div class="-m-1 flex max-w-full min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto p-1 sm:contents">
				<FilterPills pills={shownPills} onremove={(id) => onchange?.(clearOne(defs, values, id))} />
			</div>
		{/if}
		{#if active > 0 || search !== ''}
			<Button variant="ghost" size="sm" data-testid="filter-clear" onclick={clearEverything}>Clear all</Button>
		{/if}
		<div class="ml-auto flex items-center gap-2">{@render actions?.()}</div>
	</div>
	{#if facets.length > 0}
		<!-- the padding and margin below sm: room for the chips' focus rings inside the scrolling row -->
		<div class="-m-1 flex min-w-0 flex-nowrap items-center gap-x-4 overflow-x-auto p-1 sm:m-0 sm:flex-wrap sm:gap-y-1.5 sm:overflow-visible sm:p-0">
			{#each facets as def (def.id)}
				<FacetChips
					{def}
					value={values[def.id] ?? null}
					counts={counts?.[def.id]}
					onchange={(value) => set(def.id, value)}
				/>
			{/each}
		</div>
	{/if}
	{@render children?.()}
</div>
