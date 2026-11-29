<script lang="ts">
	// MME's Build view as tables: the record paired with a class or race picked here, the exp chart,
	// HP roll and swings at four level steps (numbers the server keeps beside the text), and the
	// exp by level of the same pair.
	import { EmptyState, ErrorState } from '$lib/components/state';
	import { untrack } from 'svelte';
	import { api, type ClassRaceBuild } from '$lib/api';
	import { buildView, otherOptions, pairFor } from '$lib/builder';
	import { SimpleSelect } from '$lib/components/ui/select';
	import DetailSection from '../DetailSection.svelte';
	import FactTable from '../FactTable.svelte';
	import ExpLevels from './ExpLevels.svelte';

	let { kind, number }: { kind: 'class' | 'race'; number: number } = $props();

	let options = $state.raw<{ value: string; label: string }[]>([]);
	let picked = $state<string>();
	let build = $state.raw<ClassRaceBuild>();
	let error = $state<string>();
	let ticket = 0;

	const pair = $derived(pairFor(kind, number, picked === undefined ? undefined : Number(picked)));
	// The pair is a new object whenever anything it reads is set again (the host's context is one);
	// the requests follow the two numbers.
	const cls = $derived(pair.class);
	const race = $derived(pair.race);
	const view = $derived(build ? buildView(build) : undefined);
	const head = $derived(
		view
			? [
					{ label: 'Exp table', value: view.expChart },
					{ label: 'HP roll per level', value: view.hpRoll }
				].filter((r) => r.value !== '')
			: []
	);

	$effect(() => {
		let live = true;
		void api
			.table(kind === 'class' ? 'races' : 'classes')
			.then((t) => {
				if (!live) return;
				const opts = otherOptions(t);
				options = opts;
				const cur = untrack(() => picked);
				if (cur === undefined || !opts.some((o) => o.value === cur)) picked = opts[0]?.value;
			})
			.catch((e) => {
				if (live) error = e instanceof Error ? e.message : String(e);
			});
		return () => (live = false);
	});

	$effect(() => {
		const c = cls;
		const r = race;
		if (picked === undefined) return;
		const mine = ++ticket;
		api
			.classRaceBuild(c, r)
			.then((b) => {
				if (mine !== ticket) return;
				build = b;
				error = b.error ?? undefined;
			})
			.catch((e) => {
				if (mine !== ticket) return;
				// the numbers on show are those of another pair than the picker now names
				build = undefined;
				error = e instanceof Error ? e.message : String(e);
			});
	});

	const th = 'text-muted-foreground px-2 py-0.5 text-right text-xs font-medium whitespace-nowrap';
</script>

<div data-testid="class-race-builder">
	<DetailSection title={kind === 'class' ? 'With a race' : 'With a class'}>
		<label class="mb-2 flex items-center gap-2">
			<span>{kind === 'class' ? 'Race' : 'Class'}</span>
			<SimpleSelect
				{options}
				value={picked ?? ''}
				onValueChange={(v) => (picked = v)}
				data-testid="builder-other"
				aria-label={kind === 'class' ? 'Race' : 'Class'}
				class="w-48"
			/>
		</label>
		{#if error}
			<ErrorState inline error={build?.error ?? error ?? ''} title={build?.error ? undefined : 'The build failed'} />
		{/if}
		{#if view}
			{#if head.length > 0}
				<div class="mb-2"><FactTable rows={head.map((r) => ({ ...r, numeric: true }))} /></div>
			{/if}
			{#if view.show.exp || view.show.hp || view.show.speed}
				<div class="scroll-x">
					<table class="w-full" data-testid="builder-table">
						<thead>
							<tr>
								<th class={th}>Level</th>
								{#if view.show.exp}<th class={th}>Exp needed</th>{/if}
								{#if view.show.hp}
									<th class={th}>Health</th>
									<th class={th}>Hit points</th>
								{/if}
								{#if view.show.speed}
									<th class={th}>Weapon (speed/damage)</th>
									<th class={th}>Agility</th>
									<th class={th}>Swings</th>
									<th class={th}>Damage / round</th>
								{/if}
							</tr>
						</thead>
						<tbody>
							<!-- By position: two steps can be the same level (a world whose average level is low). -->
							{#each view.rows as r, i (i)}
								<tr class="border-t">
									<td class="num px-2 py-0.5 text-right">{r.level}</td>
									{#if view.show.exp}<td class="num px-2 py-0.5 text-right">{r.exp}</td>{/if}
									{#if view.show.hp}
										<td class="num px-2 py-0.5 text-right">{r.health}</td>
										<td class="num px-2 py-0.5 text-right">{r.hp}</td>
									{/if}
									{#if view.show.speed}
										<td class="num px-2 py-0.5 text-right">{r.weapon}</td>
										<td class="num px-2 py-0.5 text-right">{r.agility}</td>
										<td class="num px-2 py-0.5 text-right">{r.swings}</td>
										<td class="num px-2 py-0.5 text-right">{r.damage}</td>
									{/if}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else if !build?.error}
				<EmptyState size="sm" pose="none" testid="build-empty" title="Nothing to work out for this pair." />
			{/if}
		{/if}
	</DetailSection>
	<DetailSection title="Exp by level">
		<ExpLevels {race} class={cls} />
	</DetailSection>
</div>
