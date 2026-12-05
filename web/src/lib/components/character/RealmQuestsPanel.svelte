<script lang="ts">
	// A realm character's quests: every quest line the game tracks, the stage this character holds in it and
	// what that stage means, each line opening to its full list of stages; then the quests that teach an
	// ability, which the game records only as the ability itself.
	import { Badge } from '$lib/components/ui/badge';
	import { abilityQuestRows, alignmentReward, questRows, type AbilityQuestState, type QuestState } from '$lib/quests';
	import type { RealmDetail } from '$lib/realm';

	let { detail }: { detail: RealmDetail } = $props();

	const rows = $derived(questRows(detail.abilities));
	const learned = $derived(abilityQuestRows(detail.abilities, detail.identity.class, detail.identity.level));
	const reward = $derived(alignmentReward(detail.identity.class));

	const variant = (s: QuestState) => (s === 'done' ? 'positive' : s === 'in progress' ? 'info' : 'outline');
	const learnedVariant = (s: AbilityQuestState) => (s === 'learned' ? 'positive' : s === 'can learn now' ? 'info' : 'outline');
	const sub = 'text-muted-foreground mt-3 mb-1 text-[11px] font-medium tracking-wide uppercase';
</script>

<div data-testid="realm-quests">
	<p class="text-muted-foreground mb-2 text-xs">
		The game keeps each quest's progress as a stage number in a "Quest type" ability. Open a quest for every stage it has; the
		ones this character has reached are ticked.
	</p>
	<div class="divide-y">
		{#each rows as r (r.line.ability)}
			<details class="group py-1" data-testid="quest-{r.line.ability}" data-state={r.state}>
				<summary class="flex cursor-pointer list-none flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
					<span class="text-muted-foreground w-3 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true">›</span>
					<span class="font-medium">{r.line.title}</span>
					<Badge variant={variant(r.state)}>{r.state}{r.stage > 0 ? `, stage ${r.stage}` : ''}</Badge>
					{#if r.rewarded && r.state !== 'done'}<Badge variant="positive">reward earned</Badge>{/if}
					<span class="text-muted-foreground text-xs">{r.line.abilityName}{r.line.box ? ` · Sandbox quest: ${r.line.box}` : ''}</span>
					<span class="text-muted-foreground basis-full pl-5 text-xs" data-testid="quest-{r.line.ability}-current">{r.current}</span>
				</summary>
				<div class="pt-1 pb-2 pl-5 text-sm">
					<p class="text-muted-foreground mb-1 text-xs">
						{r.line.summary}{#if r.line.box === '2nd alignment quest' && reward}{' '}Its reward for this class: {reward}.{/if}
					</p>
					<ol class="space-y-0.5">
						{#each r.line.stages as s (s.stage)}
							{@const reached = r.stage >= s.stage}
							<li class="flex gap-2 {reached ? '' : 'text-muted-foreground'}" data-reached={reached}>
								<span class="w-4 shrink-0 text-center" aria-label={reached ? 'reached' : 'not reached'}>{reached ? '✓' : '·'}</span>
								<span class="num w-6 shrink-0 text-right tabular-nums">{s.stage}</span>
								<span class:font-medium={s.stage === r.stage}>{s.text}</span>
							</li>
						{/each}
					</ol>
				</div>
			</details>
		{/each}
	</div>

	<h4 class={sub}>Ability quests</h4>
	<p class="text-muted-foreground mb-2 text-xs">
		These quests teach an ability and leave no stage behind, so having the ability is the record that the quest was done.
	</p>
	<div class="divide-y" data-testid="ability-quests">
		{#each learned as r (r.quest.ability)}
			<details class="group py-1" data-testid="ability-quest-{r.quest.ability}" data-state={r.state}>
				<summary class="flex cursor-pointer list-none flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
					<span class="text-muted-foreground w-3 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true">›</span>
					<span class="font-medium">{r.quest.title}</span>
					<Badge variant={learnedVariant(r.state)}>{r.state}</Badge>
					<span class="text-muted-foreground basis-full pl-5 text-xs" data-testid="ability-quest-{r.quest.ability}-note">{r.note}</span>
				</summary>
				<p class="text-muted-foreground pt-1 pb-2 pl-5 text-xs">{r.quest.summary}</p>
			</details>
		{/each}
	</div>
</div>
