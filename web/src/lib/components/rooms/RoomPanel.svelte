<script lang="ts">
	// A room as structured parts: name, actions, tiles, exits, and what is in it grouped by kind. The summary text
	// the server builds is not printed; "Copy details" puts it on the clipboard.
	import { onDestroy } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { EmptyState } from '$lib/components/state';
	import { DetailSection, INLINE_LINK_CLASS, RecordLink, StatTiles, type Tile } from '$lib/components/detail';
	import type { RefTarget } from '$lib/detail';
	import { writeClipboard } from '$lib/clipboard';
	import { REF_GROUP_TITLE, groupRefs, parseRoomKey, type RoomInfo } from '$lib/rooms';

	let {
		info,
		options = $bindable(),
		onOpen,
		onFollow
	}: {
		info: RoomInfo;
		options: { hideNpc: boolean; hideLairs: boolean; hideCmds: boolean };
		onOpen: (map: number, room: number) => void;
		/** `row` is the reference row's text, which a list of rooms takes for its caption. */
		onFollow: (t: RefTarget, row: string) => void;
	} = $props();

	let copied = $state<string>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	async function copy() {
		copied = (await writeClipboard(info.tooltip ?? '')) ? 'Copied' : 'Could not copy';
		clearTimeout(timer);
		timer = setTimeout(() => (copied = undefined), 4000);
	}
	onDestroy(() => clearTimeout(timer));

	const tiles = $derived<Tile[]>([
		{ id: 'light', label: 'Light', value: String(info.light) },
		{ id: 'exits', label: 'Exits', value: String(info.exits.length) }
	]);
	const groups = $derived(groupRefs(info.refs));
	/** The one room a row's target opens; a list of rooms has no single room. */
	const roomOf = (t: RefTarget | null) => (t?.table === 'rooms' ? parseRoomKey(t.key ?? '') : undefined);
	const exitType = (e: RoomInfo['exits'][number]) =>
		e.kind === 'action' ? 'action' : e.kind !== 'normal' ? e.exit_type || e.kind : '';
</script>

<div class="bg-card flex flex-col gap-3 rounded-md border p-3" data-testid="room">
	<div class="flex items-baseline gap-2">
		<h2 class="font-display truncate text-base font-semibold" data-testid="room-title">{info.name || '(no name)'}</h2>
		<span class="text-muted-foreground num text-xs" data-testid="room-number">{info.map}/{info.room}</span>
	</div>

	<div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" data-testid="room-actions">
		<Button type="button" variant="outline" size="sm" onclick={() => void copy()} data-testid="room-copy">Copy details</Button>
		{#if copied}<span class="text-muted-foreground text-xs" role="status" data-testid="room-copy-status">{copied}</span>{/if}
		<label class="flex items-center gap-2"><Switch bind:checked={options.hideNpc} data-testid="room-hide-npc" /> Hide NPCs</label>
		<label class="flex items-center gap-2"><Switch bind:checked={options.hideLairs} data-testid="room-hide-lairs" /> Hide lairs</label>
		<label class="flex items-center gap-2"><Switch bind:checked={options.hideCmds} data-testid="room-hide-cmds" /> Hide commands</label>
	</div>

	<StatTiles {tiles} />

	<div>
		<DetailSection title="Exits" count={info.exits.length}>
			{#if info.exits.length}
				<div class="scroll-x">
				<table class="w-full text-left text-sm" data-testid="exits">
					<tbody>
						{#each info.exits as e (e.dir)}
							<tr class="border-b last:border-0">
								<th class="w-10 py-0.5 pr-2 font-medium">{e.dir}</th>
								<td class="py-0.5 pr-2">
									{#if e.kind !== 'action' && e.room > 0}
										<Button type="button" variant="link" class={INLINE_LINK_CLASS} onclick={() => onOpen(e.map, e.room)}>{e.name} ({e.map}/{e.room})</Button>
									{:else}{e.text}{/if}
								</td>
								<td class="text-muted-foreground py-0.5">{exitType(e)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				</div>
			{:else}
				<EmptyState size="sm" pose="none" testid="exits" title="No exits." />
			{/if}
		</DetailSection>

		<div data-testid="refs">
			{#each groups as g (g.group)}
				<DetailSection title={REF_GROUP_TITLE[g.group]} count={g.rows.length} testid="room-refs-{g.group}">
					<ul class="text-sm">
						{#each g.rows as r, i (i)}
							{@const one = roomOf(r.target)}
							<li class="border-b py-0.5 last:border-0">
								{#if one}
									<Button type="button" variant="link" class={INLINE_LINK_CLASS} onclick={() => onOpen(one.map, one.room)}>{r.label ?? r.text}</Button>
								{:else if r.target}
									<RecordLink target={r.target} onLink={(t) => onFollow(t, r.text)}>{r.label ?? r.text}</RecordLink>
								{:else}
									<span>{r.label ?? r.text}</span>
								{/if}
							</li>
						{/each}
					</ul>
				</DetailSection>
			{:else}
				<EmptyState size="sm" pose="none" testid="refs-empty" title="Nothing is listed for this room." />
			{/each}
		</div>
	</div>
</div>
