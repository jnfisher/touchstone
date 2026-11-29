<script lang="ts">
	import { Hint } from '$lib/components/ui/hint';
	import { ErrorState } from '$lib/components/state';
	import { api, type ExpRow } from '$lib/api';
	import { validMarkup } from '$lib/builder';
	import { Input } from '$lib/components/ui/input';

	let { race, class: cls }: { race: number; class: number } = $props();

	// null while the box is empty
	let markup = $state<number | null>(0);
	let rows = $state.raw<ExpRow[]>([]);
	let error = $state<string>();
	// Answers can arrive out of order while the markup is typed; only the last request counts.
	let ticket = 0;
	// The pair the rows on show were asked for.
	let shown: { race: number; class: number } | undefined;

	$effect(() => {
		const r = race;
		const c = cls;
		const m = markup;
		const mine = ++ticket;
		if (r === 0 || c === 0) {
			rows = [];
			error = undefined;
			return;
		}
		// A box that is empty or half typed keeps the table it had (the server refuses such a markup),
		// unless that table is another pair's.
		if (!validMarkup(m)) {
			if (shown && (shown.race !== r || shown.class !== c)) rows = [];
			return;
		}
		api
			.expTable({ race: r, class: c, from: 1, to: 255, markup: m })
			.then((d) => {
				if (mine !== ticket) return;
				rows = d.rows;
				shown = { race: r, class: c };
				error = undefined;
			})
			.catch((e) => {
				if (mine !== ticket) return;
				error = e instanceof Error ? e.message : String(e);
			});
	});

	const th = 'text-muted-foreground bg-card sticky top-0 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap';
</script>

<div data-testid="exp-table">
	<label class="mb-2 flex items-center gap-2">
		<span>Trainer markup %</span>
		<Hint text="Trainer markup percent for the training cost">
			{#snippet children(props)}
				<Input
					{...props}
					numeric
					type="number"
					min={0}
					max={999}
					bind:value={markup}
					data-testid="exp-markup"
					class="w-20"
				/>
			{/snippet}
		</Hint>
	</label>
	{#if error}
		<ErrorState what="the exp table" {error} pose="none" />
	{:else if rows.length > 0}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must take focus to scroll by keyboard) -->
		<div
			class="max-h-96 overflow-auto rounded-md border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			role="region"
			aria-label="Experience by level"
			tabindex="0"
		>
			<table class="w-max min-w-full">
				<thead>
					<tr>
						<th class="{th} text-right">Level</th>
						<th class="{th} text-right">Exp needed</th>
						<th class="{th} text-right">Cost to train</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as r (r.level)}
						<tr class="border-t">
							<td class="num px-2 py-0.5 text-right">{r.level}</td>
							<td class="num px-2 py-0.5 text-right">{r.exp_text}</td>
							<td class="num px-2 py-0.5 text-right">{r.train_cost}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
