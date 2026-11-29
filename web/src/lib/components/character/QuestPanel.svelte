<script lang="ts">
	import { questOptionLabels, QUESTS } from '$lib/character';
	import type { CharacterStore } from '$lib/character.svelte';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { SimpleSelect } from '$lib/components/ui/select';

	let { store }: { store: CharacterStore } = $props();
	const doc = $derived(store.doc);
	// The server runs the stock engine, which ignores the later quests.
	const stock = QUESTS.filter((q) => q.stock);
</script>

<div>
	<div class="flex flex-col gap-1.5 text-sm">
		{#each stock as q (q.index)}
			<div class="flex flex-wrap items-center gap-2">
				<label class="flex min-w-48 items-center gap-1.5">
					<Checkbox
						checked={doc.quests[q.index]}
						onCheckedChange={(on) =>
							store.edit((d) => {
								d.quests[q.index] = on;
								// MME clears a quest's choice when the box is unticked.
								if (!on && q.option !== undefined) d.quest_options[q.option] = 0;
							})}
						data-testid="char-quest-{q.index}"
					/>
					{q.label}
				</label>
				{#if q.option !== undefined && doc.quests[q.index]}
					<SimpleSelect
						class="w-auto"
						options={questOptionLabels(q.option).map((label, i) => ({ value: String(i), label }))}
						bind:value={() => String(doc.quest_options[q.option!]), (v) => store.edit((d) => (d.quest_options[q.option!] = Number(v)))}
						data-testid="char-quest-opt-{q.option}"
					/>
				{/if}
			</div>
		{/each}
	</div>
</div>
