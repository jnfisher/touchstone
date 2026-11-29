<script lang="ts">
	// Damage, heal, duration and effect text of a spell at a caster level (GetSpellMinDamage,
	// GetSpellMaxDamage, GetSpellDuration, PullSpellEQ).
	import { ErrorState } from '$lib/components/state';
	import { untrack } from 'svelte';
	import { api, type SpellEffect } from '$lib/api';
	import { Input } from '$lib/components/ui/input';
	import { durationText, rangeText, validLevel } from '$lib/spelldetail';

	let { number, start }: { number: number; start: number } = $props();

	let level = $state<number | null>(untrack(() => start));
	let data = $state.raw<SpellEffect>();
	let error = $state<string>();
	// Answers can arrive out of order while the level is being typed; only the last request counts.
	let ticket = 0;

	$effect(() => {
		const n = number;
		const l = level;
		if (!validLevel(l)) return;
		const mine = ++ticket;
		api
			.spellEffect(n, l as number)
			.then((d) => {
				if (mine !== ticket) return;
				data = d;
				error = undefined;
			})
			.catch((e) => {
				if (mine !== ticket) return;
				error = e instanceof Error ? e.message : String(e);
			});
	});
</script>

<div data-testid="spell-effect">
	<label class="mb-2 flex items-center gap-2">
		<span>Level</span>
		<Input
			numeric
			type="number"
			min={0}
			max={32767}
			bind:value={level}
			data-testid="spell-level"
			class="w-20"
		/>
	</label>
	{#if error}
		<ErrorState what="the spell numbers" {error} pose="none" />
	{:else if data}
		<dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5" data-testid="spell-numbers">
			{#if data.used_level !== data.level}
				<dt class="text-muted-foreground whitespace-nowrap">Level used</dt>
				<dd class="num text-left">{data.used_level} (required {data.req_level}{data.cap ? `, cap ${data.cap}` : ''})</dd>
			{/if}
			{#if data.damage}
				<dt class="text-muted-foreground whitespace-nowrap">Damage / round</dt>
				<dd class="num text-left" data-testid="spell-damage">{rangeText(data.damage)}</dd>
			{/if}
			{#if data.heal}
				<dt class="text-muted-foreground whitespace-nowrap">Heal / round</dt>
				<dd class="num text-left">{rangeText(data.heal)}</dd>
			{/if}
			<dt class="text-muted-foreground whitespace-nowrap">Duration</dt>
			<dd class="num text-left" data-testid="spell-duration">{durationText(data.duration)}</dd>
			{#if data.effect}
				<dt class="text-muted-foreground whitespace-nowrap">Effect</dt>
				<dd class="break-words whitespace-pre-wrap" data-testid="spell-eq">{data.effect}</dd>
			{/if}
		</dl>
	{/if}
</div>
