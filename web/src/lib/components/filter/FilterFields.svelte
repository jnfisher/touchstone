<script lang="ts" module>
	import type { FilterDef } from './model';

	/** Whether the popover draws this def. The bar asks too, to know if "+ Filter" has anything to open. */
	export function isField(def: FilterDef): boolean {
		return def.kind !== 'facet' && def.place !== 'custom';
	}
</script>

<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { Switch } from '$lib/components/ui/switch';
	import { isActive, type FilterValue, type FilterValues } from './model';

	let {
		defs,
		values,
		onchange
	}: {
		/** Every def of the list, not only the drawn ones: a field may need a facet or a custom def. */
		defs: FilterDef[];
		values: FilterValues;
		/** What was typed or chosen, as it is; the owner normalises it. */
		onchange: (id: string, value: FilterValue) => void;
	} = $props();

	const sections = $derived.by(() => {
		const out: { heading: string | undefined; defs: FilterDef[] }[] = [{ heading: undefined, defs: [] }];
		for (const def of defs.filter(isField)) {
			let section = out.find((s) => s.heading === def.group);
			if (!section) out.push((section = { heading: def.group, defs: [] }));
			section.defs.push(def);
		}
		return out.filter((s) => s.defs.length > 0);
	});

	const blocked = (def: FilterDef) => def.needs !== undefined && !isActive(defs, values, def.needs);

	function text(def: FilterDef): string {
		const value = values[def.id];
		if (typeof value === 'number') return String(value);
		return typeof value === 'string' ? value : '';
	}

	const choices = (def: FilterDef) => [{ value: '', label: 'Any' }, ...(def.options ?? [])];
</script>

<!-- A scrolling box clips what its children draw outside themselves, and the controls fill its width, so
	the padding (taken back by the margin) is the room their 3px focus rings need. -->
<div class="-m-1 max-h-[70dvh] overflow-y-auto p-1">
	<div class="grid gap-2">
		{#each sections as section (section.heading)}
			{#if section.heading !== undefined}
				<div class="text-xs font-medium text-muted-foreground">{section.heading}</div>
			{/if}
			{#each section.defs as def (def.id)}
				<label data-testid="filter-field-{def.id}" class="grid gap-1 text-sm">
					{#if def.kind === 'toggle'}
						<span class="flex items-center justify-between gap-3">
							{def.label}
							<Switch
								checked={values[def.id] === true}
								disabled={blocked(def)}
								onCheckedChange={(checked) => onchange(def.id, checked)}
							/>
						</span>
					{:else}
						<span>{def.label}</span>
						{#if def.kind === 'number'}
							<!--
								`oninput` sends blank as null, "no limit". `onchange` (the box is left, or Enter) puts the
								stored number back: text that changed nothing, "5.5" over a 5, would otherwise stay on show.
							-->
							<Input
								numeric
								inputmode="numeric"
								placeholder={def.placeholder ?? 'no limit'}
								value={text(def)}
								disabled={blocked(def)}
								oninput={(e) => onchange(def.id, e.currentTarget.value.trim() === '' ? null : e.currentTarget.value)}
								onchange={(e) => (e.currentTarget.value = text(def))}
							/>
						{:else if def.kind === 'select'}
							<SimpleSelect
								placeholder="Any"
								options={choices(def)}
								value={text(def)}
								disabled={blocked(def)}
								onValueChange={(value) => onchange(def.id, value)}
							/>
						{:else}
							<Input
								placeholder={def.placeholder}
								value={text(def)}
								disabled={blocked(def)}
								oninput={(e) => onchange(def.id, e.currentTarget.value)}
							/>
						{/if}
					{/if}
					{#if def.hint}
						<span class="text-xs text-muted-foreground">{def.hint}</span>
					{/if}
				</label>
			{/each}
		{/each}
	</div>
</div>
