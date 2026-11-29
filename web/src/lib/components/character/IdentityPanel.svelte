<script lang="ts">
	import type { ClassRec, Race } from '$lib/api';
	import { ALIGNMENTS, boxNumber } from '$lib/character';
	import type { CharacterStore } from '$lib/character.svelte';
	import { Input } from '$lib/components/ui/input';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { labelCls } from '../calc/styles';

	let { store, classes, races }: { store: CharacterStore; classes: ClassRec[]; races: Race[] } = $props();
	const doc = $derived(store.doc);
	const classOptions = $derived([{ value: '', label: 'Pick a class' }, ...classes.map((c) => ({ value: String(c.number), label: c.name }))]);
	const raceOptions = $derived([{ value: '', label: 'Pick a race' }, ...races.map((r) => ({ value: String(r.number), label: r.name }))]);
	const alignmentOptions = ALIGNMENTS.map((a) => ({ value: String(a.value), label: a.label }));
	const orNull = (v: string) => (v === '' ? null : Number(v));
</script>

<div>
	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
		<label class="flex sm:col-span-2 flex-col gap-1">
			<span class={labelCls}>Name</span>
			<Input
				type="text"
				autocomplete="off"
				maxlength={64}
				value={doc.name}
				oninput={(e) => store.edit((d) => (d.name = e.currentTarget.value))}
				data-testid="char-name"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class={labelCls}>Class</span>
			<SimpleSelect
				options={classOptions}
				bind:value={() => String(doc.class ?? ''), (v) => store.edit((d) => (d.class = orNull(v)))}
				data-testid="char-class"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class={labelCls}>Race</span>
			<SimpleSelect
				options={raceOptions}
				bind:value={() => String(doc.race ?? ''), (v) => store.edit((d) => (d.race = orNull(v)))}
				data-testid="char-race"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class={labelCls}>Level</span>
			<Input
				type="text"
				numeric
				inputmode="numeric"
				value={doc.level}
				oninput={(e) => store.edit((d) => (d.level = boxNumber(e.currentTarget.value)))}
				data-testid="char-level"
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class={labelCls}>Alignment</span>
			<SimpleSelect
				options={alignmentOptions}
				bind:value={() => String(doc.alignment), (v) => store.edit((d) => (d.alignment = Number(v)))}
				data-testid="char-alignment"
			/>
		</label>
	</div>
</div>
