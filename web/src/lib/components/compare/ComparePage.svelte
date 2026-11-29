<script lang="ts">
	// The Compare page (F11): the pinned records of one kind side by side. Each cell is the list's own cell
	// for that record (`options.numbers` on the list's request), so it equals the list's for this character.
	import { onMount, untrack } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { buildFailed } from '$lib/states';
	import { confirmer } from '$lib/confirm.svelte';
	import { COMPARE_KINDS, COMPARE_LABEL, type CompareKind } from '$lib/compare';
	import { getCompareStore } from '$lib/compare.svelte';
	import { getCharacterStore, openLastCharacter } from '$lib/character.svelte';
	import { evaluateBody, evaluateClient, type EvalTable } from '$lib/evaluate';
	import { getGlobalFilterStore } from '$lib/globalfilter.svelte';
	import { vsMobOptions } from '$lib/handoff.svelte';
	import { getMonsterFilterStore } from '$lib/monsters.svelte';
	import { getDamageStore } from '$lib/monsterdamage.svelte';
	import { getSettingsStore } from '$lib/settings.svelte';
	import { kindFromQuery, sideBySide } from '$lib/sidebyside';
	import { query } from '$lib/urlstate.svelte';
	import SideBySide from './SideBySide.svelte';

	const cmp = getCompareStore();
	const store = getCharacterStore();
	const settings = getSettingsStore();
	const bar = getGlobalFilterStore();
	const monsterBoxes = getMonsterFilterStore();
	const damage = getDamageStore();

	onMount(() => {
		void settings.load();
		void openLastCharacter(store);
	});

	const kind = $derived(kindFromQuery(query.params.get('kind'), cmp.lists));
	const pins = $derived(cmp.lists[kind]);
	let diffOnly = $state(false);

	// Both carry their kind: the page outlives a change of kind, and an answer or a failure of the kind
	// left behind says nothing about the one now shown.
	let evaluated = $state.raw<{ kind: CompareKind; table: EvalTable }>();
	let failed = $state.raw<{ kind: CompareKind; message: string }>();

	$effect(() => {
		const k = kind;
		const numbers = $state.snapshot(pins);
		void settings.current.hide_record_numbers;
		if (k === 'monsters') void damage.version;
		if (numbers.length === 0) {
			evaluated = undefined;
			failed = undefined;
			return;
		}
		const body = evaluateBody(
			$state.snapshot(store.doc),
			$state.snapshot(bar.filter),
			{
				numbers,
				...(k === 'monsters' ? { monsters: $state.snapshot(monsterBoxes.controls) } : {}),
				...vsMobOptions(k)
			},
			k === 'monsters'
		);
		const ctl = new AbortController();
		const timer = setTimeout(
			async () => {
				try {
					const t = await evaluateClient.evaluate(k, body, ctl.signal);
					// a newer request has taken this one's place
					if (ctl.signal.aborted) return;
					failed = undefined;
					evaluated = { kind: k, table: t };
				} catch (e) {
					if (!ctl.signal.aborted) failed = { kind: k, message: e instanceof Error ? e.message : String(e) };
				}
			},
			// a kind's first answer is asked for at once, later ones wait for the changes to pause
			untrack(() => evaluated)?.kind === k ? 300 : 0
		);
		return () => {
			clearTimeout(timer);
			ctl.abort();
		};
	});

	// An answer for another kind would flash while the new one loads.
	const table = $derived(evaluated && evaluated.kind === kind ? evaluated.table : undefined);
	const side = $derived(table ? sideBySide(kind, pins, table) : undefined);
	const error = $derived(failed && failed.kind === kind ? failed.message : undefined);

	async function unpinThese() {
		// the address can change the kind while the question is open; the answer is about the kind it named
		const asked = kind;
		const ok = await confirmer.ask({
			title: `Unpin all ${pins.length} ${COMPARE_LABEL[asked].toLowerCase()}?`,
			confirmLabel: 'Unpin',
			destructive: true
		});
		if (ok) cmp.clear(asked);
	}
	async function unpinAll() {
		const ok = await confirmer.ask({
			title: 'Unpin everything, all four kinds?',
			confirmLabel: 'Unpin all',
			destructive: true
		});
		if (ok) cmp.clearAll();
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-3 overflow-y-auto" data-testid="compare-page">
	<h1 class="text-lg font-semibold">Compare</h1>

	<div class="flex flex-wrap items-center gap-2">
		<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Kind">
			{#each COMPARE_KINDS as k (k)}
				<Button
					size="sm"
					variant={kind === k ? 'default' : 'outline'}
					aria-pressed={kind === k}
					data-testid="compare-nav-{k}"
					onclick={() => query.set({ kind: k })}
				>
					{COMPARE_LABEL[k]}
					<span class="num">{cmp.count(k)}</span>
				</Button>
			{/each}
		</div>
		<label class="ml-auto flex items-center gap-2 text-sm">
			<Switch bind:checked={diffOnly} data-testid="compare-diff-only" />
			Differences only
		</label>
		<Button variant="outline" size="sm" disabled={pins.length === 0} data-testid="compare-clear" onclick={unpinThese}>
			Unpin these
		</Button>
		<Button variant="outline" size="sm" disabled={cmp.total === 0} data-testid="compare-clear-all" onclick={unpinAll}>
			Unpin everything
		</Button>
	</div>

	{#if pins.length === 0}
		<EmptyState
			testid="compare-empty"
			title="Nothing pinned here"
			text={'Use "Pin to compare" on a weapon, a piece of armour, a spell or a monster.'}
		/>
	{:else if side}
		<!-- a refresh that failed leaves the last table up; the line says it is not current -->
		{#if error}<ErrorState inline title="The comparison could not be refreshed" {error} />{/if}
		<SideBySide
			{kind}
			table={side}
			{diffOnly}
			onunpin={(n) => cmp.remove(kind, n)}
			onbaseline={(n) => cmp.makeFirst(kind, n)}
		/>
		<p class="text-muted-foreground text-xs">
			Gold marks the best value of a row. Differences are against the first column.
		</p>
	{:else if error}
		<ErrorState title={buildFailed('the comparison')} {error} />
	{:else}
		<LoadingState label="the comparison" />
	{/if}
</div>
