<script lang="ts">
	import { Chip } from '$lib/components/ui/chip';
	import { offValue, toggleFacet, type FilterDef, type FilterValue } from './model';

	let {
		def,
		value,
		counts,
		onchange
	}: {
		def: FilterDef;
		value: FilterValue;
		/** Rows per option value. Given, an option with no rows is hidden; left out, every option is drawn. */
		counts?: Record<string, number>;
		onchange: (value: FilterValue) => void;
	} = $props();

	const chosen = $derived(Array.isArray(value) ? value : typeof value === 'string' && value !== '' ? [value] : []);
	// A chosen option stays even at no rows: it is the only way to see, and undo, the choice.
	const shown = $derived(
		(def.options ?? []).filter(
			(option) => counts === undefined || (counts[option.value] ?? 0) > 0 || chosen.includes(option.value)
		)
	);
</script>

<div role="group" aria-label={def.label} data-testid="facet-{def.id}" class="flex shrink-0 flex-nowrap items-center gap-1.5 sm:shrink sm:flex-wrap">
	<Chip data-testid="facet-{def.id}-all" pressed={chosen.length === 0} onclick={() => onchange(offValue(def))}>
		All
	</Chip>
	<!-- Unkeyed: options may come from the server, and a repeated value must not stop the list drawing. -->
	{#each shown as option}
		<Chip
			data-testid="facet-{def.id}-{option.value}"
			pressed={chosen.includes(option.value)}
			count={counts?.[option.value]}
			onclick={() => onchange(toggleFacet(def, value, option.value))}
		>
			{option.label}
		</Chip>
	{/each}
</div>
