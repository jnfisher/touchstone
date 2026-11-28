<script lang="ts">
	import { Chip } from '$lib/components/ui/chip';

	let {
		pills,
		onremove
	}: {
		pills: { id: string; text: string }[];
		onremove: (id: string) => void;
	} = $props();
</script>

{#each pills as pill (pill.id)}
	<Chip data-testid="filter-pill-{pill.id}" removeLabel="Remove filter: {pill.text}" onremove={() => onremove(pill.id)}>
		{pill.text}
	</Chip>
{/each}
