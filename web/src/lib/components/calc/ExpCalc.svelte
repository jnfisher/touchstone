<script lang="ts">
	import { Hint } from '$lib/components/ui/hint';
	// frmExpCalc: the exp table number for a class and race, and the exp needed at each level.
	import { ErrorState, LoadingState } from '$lib/components/state';
	import { api, type ClassRec, type Race } from '$lib/api';
	import { calcClient, EXP_DEFAULTS, expRequest, type ExpForm } from '$lib/calc';
	import ToolFrame from './ToolFrame.svelte';
	import Field from './Field.svelte';
	import { live } from './live.svelte';
	import { Input } from '$lib/components/ui/input';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { headingCls, labelCls } from './styles';

	let classes = $state.raw<ClassRec[]>([]);
	let races = $state.raw<Race[]>([]);
	let form = $state<ExpForm>({ ...EXP_DEFAULTS });
	let loadError = $state<string>();

	$effect(() => {
		let alive = true;
		Promise.all([api.table('classes'), api.table('races')])
			.then(([c, r]) => {
				if (!alive) return;
				classes = c.filter((x) => x.name !== '');
				races = r.filter((x) => x.name !== '');
			})
			.catch((e: unknown) => (loadError = e instanceof Error ? e.message : String(e)));
		return () => (alive = false);
	});

	const calc = live(() => expRequest(form), calcClient.exp);
	const result = $derived(calc.result);

	// The table box shows what class and race give until it is typed over; picking a class or race
	// hands it back (cmbClass_Click / cmbRace_Click rewrite it).
	const tableText = $derived(form.table ?? (result?.table === null ? '' : String(result?.table ?? '')));
	const classOptions = $derived([{ value: '0', label: 'custom' }, ...classes.map((c) => ({ value: String(c.number), label: c.name }))]);
	const raceOptions = $derived([{ value: '0', label: 'custom' }, ...races.map((r) => ({ value: String(r.number), label: r.name }))]);
	const th = 'text-muted-foreground bg-card sticky top-0 px-3 py-1 text-[11px] font-medium';
</script>

<ToolFrame slug="exp" testid="calc-exp">
	{#snippet inputs()}
		<div class="flex flex-col gap-3">
			<label class="flex flex-col gap-1">
				<span class={labelCls}>Class</span>
				<SimpleSelect
					data-testid="exp-class"
					options={classOptions}
					bind:value={() => String(form.classNumber), (v) => (form.classNumber = Number(v))}
					onValueChange={() => (form.table = null)}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class={labelCls}>Race</span>
				<SimpleSelect
					data-testid="exp-race"
					options={raceOptions}
					bind:value={() => String(form.raceNumber), (v) => (form.raceNumber = Number(v))}
					onValueChange={() => (form.table = null)}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class={labelCls}>Exp Table %</span>
				<Hint text="Class table + 100 + race table; type over it for a custom table">
					{#snippet children(props)}
						<Input
							{...props}
							type="text"
							numeric
							inputmode="numeric"
							autocomplete="off"
							value={tableText}
							oninput={(e) => (form.table = e.currentTarget.value)}
							data-testid="exp-table-number"
						/>
					{/snippet}
				</Hint>
			</label>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<Field label="Level range: from" bind:value={form.from} testid="exp-from" />
				<Field label="to" bind:value={form.to} testid="exp-to" />
			</div>
			{#if loadError}<ErrorState inline error={loadError} />{/if}
		</div>
	{/snippet}
	{#snippet results()}
		<h3 class={headingCls}>Experience by level</h3>
		{#if calc.error}
			<ErrorState inline error={calc.error} />
		{:else if result}
			{#if result.error_text}
				<ErrorState inline error={result.error_text} class="mb-2" />
			{/if}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must take focus to scroll by keyboard) -->
			<div
				class="max-h-[34rem] overflow-auto rounded-md border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				role="region"
				aria-label="Experience by level"
				tabindex="0"
			>
				<table class="w-full" data-testid="exp-rows">
					<thead>
						<tr>
							<th class="{th} text-right">Level</th>
							<th class="{th} text-right">Experience</th>
							<th class="{th} text-right">Needed</th>
						</tr>
					</thead>
					<tbody>
						{#each result.rows as r (r.level)}
							<tr class="border-t">
								<td class="px-3 py-0.5 num">{r.level}</td>
								<td class="px-3 py-0.5 num">{r.exp_text}</td>
								<td class="text-muted-foreground px-3 py-0.5 num">{r.needed_text}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<LoadingState shape="inline" verb="Calculating" label="the table" testid="exp-working" />
		{/if}
	{/snippet}
</ToolFrame>
