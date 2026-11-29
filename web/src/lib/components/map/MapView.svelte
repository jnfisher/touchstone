<script lang="ts">
	// MME's graphical map (frmMain's map frame and the external frmMap window, here the large map page) as one component. The host owns the
	// start room; this asks `/api/map` for it, draws it, and reports every move through `onNavigate`.
	import { Hint } from '$lib/components/ui/hint';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import * as Popover from '$lib/components/ui/popover';
	import { RadioGroup, RadioGroupItem } from '$lib/components/ui/radio-group';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { Switch } from '$lib/components/ui/switch';
	import { recordPath, roomPath } from '$lib/recordurl';
	import {
		ALSO_MARK,
		COMPASS,
		OPTION_BOXES,
		SEGMENT_DIRS,
		SIZES,
		WINDOW_SIZES,
		directionForKey,
		keepsWalkKeys,
		loadPrefs,
		mapPageUrl,
		mapClient,
		presetPage,
		savePrefs,
		tooltipRoomOptions,
		withPreset,
		type Direction,
		type LeadRow,
		type LeadsHere,
		type LegendEntry,
		type MapCell,
		type MapClient,
		type MapOptionsState,
		type MapResponse,
		type MapSize,
		type Preset,
		type PresetDraft,
		type RoomRef
	} from '$lib/map';
	import { illuminationOf, roomsClient } from '$lib/rooms';
	import { getCharacterStore } from '$lib/character.svelte';
	import { getSettingsStore } from '$lib/settings.svelte';
	import LeadsHereDialog from './LeadsHereDialog.svelte';
	import MapGrid from './MapGrid.svelte';
	import MapLegend from './MapLegend.svelte';
	import PresetEditDialog from './PresetEditDialog.svelte';

	let {
		start,
		variant,
		initial,
		client = mapClient,
		onNavigate,
		onChange
	}: {
		start: RoomRef | undefined;
		/** `tab` is frmMain's fixed grid, `window` frmMap's. */
		variant: 'tab' | 'window';
		/** Size and options the large map page was opened with; they win over what the browser remembers. */
		initial?: { size?: MapSize; options?: MapOptionsState };
		client?: MapClient;
		/** A new room to chart. */
		onNavigate: (at: RoomRef) => void;
		onChange?: (size: MapSize, options: MapOptionsState) => void;
	} = $props();

	const settings = getSettingsStore();
	const remembered = untrack(() => loadPrefs(variant));
	let size = $state<MapSize>(untrack(() => initial?.size) ?? remembered.size);
	let options = $state<MapOptionsState>({ ...(untrack(() => initial?.options) ?? remembered.options) });
	let grid = $state.raw<MapResponse>();
	let error = $state<string>();
	let notice = $state<string>();
	let busy = $state(false);
	let legendOpen = $state(false);
	let legend = $state.raw<LegendEntry[]>();
	let leads = $state.raw<{ result: LeadsHere | null } | undefined>();
	let presets = $state.raw<Preset[]>([]);
	let page = $state(0);
	let editing = $state(false);
	let editPreset = $state.raw<Preset>();
	let confirmReset = $state(false);
	let centerFor = $state<{ key: string; cell: number }>();
	let upDownAsk = $state<MapCell>();

	const sizes = $derived(variant === 'tab' ? SIZES : WINDOW_SIZES);
	const startKey = $derived(start ? `${start.map}/${start.room}/${size}` : '');
	const center = $derived(centerFor && centerFor.key === startKey ? centerFor.cell : undefined);
	const here = $derived(grid ? grid.start : start);
	const hereName = $derived(grid?.title.replace(/^Rooms -- /, '').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() ?? '');

	$effect(() => {
		savePrefs(variant, { size, options: { ...options } });
		onChange?.(size, options);
	});

	// Draw: any change of room, size, option or centre asks the server again; a late answer is dropped.
	let ticket = 0;
	$effect(() => {
		const at = start;
		const o = { ...options };
		const sz = size;
		const c = center;
		if (!at) return;
		const mine = ++ticket;
		const ctl = new AbortController();
		busy = true;
		client
			.map(at, sz, o, c, ctl.signal)
			.then((g) => {
				if (mine !== ticket) return;
				grid = g;
				error = undefined;
			})
			.catch((e: unknown) => {
				if (mine !== ticket || ctl.signal.aborted) return;
				error = e instanceof Error ? e.message : String(e);
			})
			.finally(() => {
				if (mine === ticket) busy = false;
			});
		return () => ctl.abort();
	});

	async function loadPresets() {
		try {
			presets = (await client.presets()).presets;
		} catch {
			presets = [];
		}
	}
	$effect(() => {
		void settings.load();
		// saved edits come back through the settings store: ask the endpoint for the merged list again
		void settings.current.map_presets;
		untrack(() => void loadPresets());
	});

	// ---- walking ----
	async function walk(dir: Direction, from: RoomRef | undefined = here) {
		if (!from) return;
		try {
			const w = await client.go(from, dir, variant === 'window');
			notice = undefined;
			if (w === 'Stay') return;
			if ('Go' in w) onNavigate(w.Go);
			else notice = w.Message;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	function onKey(e: KeyboardEvent) {
		if (keepsWalkKeys(e.target as HTMLElement | null)) return;
		const d = directionForKey(e);
		if (!d) return;
		e.preventDefault();
		void walk(d);
	}

	// ---- the grid's mouse ----
	let tip = $state<{ cell: MapCell; x: number; y: number; name?: string; text?: string }>();
	let tipTimer: ReturnType<typeof setTimeout> | undefined;
	const tipCache = new Map<string, { name: string; text: string }>();
	const character = getCharacterStore();
	const illu = $derived(illuminationOf(character.evaluated?.stats));

	function hover(cell: MapCell | undefined, at: { x: number; y: number }) {
		clearTimeout(tipTimer);
		if (!cell || options.noTips) {
			tip = undefined;
			return;
		}
		if (tip && tip.cell.cell === cell.cell) {
			tip = { ...tip, x: at.x, y: at.y };
			return;
		}
		const o = tooltipRoomOptions(options, illu);
		const ck = `${cell.key}|${o.hideNpc}|${o.hideLairs}|${o.hideCmds}|${o.illu}`;
		const cached = tipCache.get(ck);
		tip = { cell, x: at.x, y: at.y, ...cached };
		if (cached) return;
		tipTimer = setTimeout(async () => {
			try {
				const r = await roomsClient.room(cell.map, cell.room, o);
				const v = { name: r.name, text: r.tooltip ?? '' };
				tipCache.set(ck, v);
				if (tip && tip.cell.cell === cell.cell) tip = { ...tip, ...v };
			} catch {
				// the hover just stays with the room number
			}
		}, 120);
	}

	function pick(c: MapCell) {
		tip = undefined;
		onNavigate({ map: c.map, room: c.room });
	}

	/** lblRoomCell_MouseDown, right button: shift re-centres, an up or down cell follows it, a cell with both asks. */
	function context(cell: MapCell | undefined, number: number, e: MouseEvent) {
		upDownAsk = undefined;
		if (e.shiftKey) {
			if (number > 0 && start) centerFor = { key: startKey, cell: number };
			return;
		}
		if (!cell) return;
		if (cell.color === 'Up') void walk('U', cell);
		else if (cell.color === 'Down') void walk('D', cell);
		else if (cell.color === 'UpDown') upDownAsk = cell;
		else onNavigate({ map: cell.map, room: cell.room });
	}

	// ---- leads here, legend, presets ----
	async function showLeads() {
		if (!here) return;
		try {
			leads = { result: await client.leadsHere(here) };
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}

	function openLead(r: LeadRow) {
		leads = undefined;
		if (r.kind === 'Room') {
			const [m, rm] = r.tag.split('/').map(Number);
			if (m > 0 && rm > 0) onNavigate({ map: m, room: rm });
			return;
		}
		void goto(recordPath(r.kind === 'Spell' ? 'spells' : 'monsters', Number(r.tag)));
	}

	// The entries are read the first time the popover opens and kept.
	async function legendChanged(open: boolean) {
		if (!open || legend) return;
		try {
			legend = await client.legend();
		} catch (e) {
			legendOpen = false;
			error = e instanceof Error ? e.message : String(e);
		}
	}

	async function savePreset(d: PresetDraft) {
		const p = editPreset;
		editPreset = undefined;
		if (!p) return;
		if (!(await settings.setMapPresets(withPreset(settings.current.map_presets, p.index, d)))) error = settings.error;
	}

	async function resetPresets() {
		confirmReset = false;
		if (!(await settings.setMapPresets([]))) error = settings.error;
	}

	const unplaced = $derived(
		grid
			? grid.unplaced.map((u) => ({
					...u,
					text: `${u.map}/${u.room}`,
					how: `${SEGMENT_DIRS[u.dir]} of ${grid!.cells.find((c) => c.cell === u.from_cell)?.key ?? '?'}`,
					why: u.reason === 'OffGrid' ? 'off the grid' : 'already shown'
				}))
			: []
	);
	const sizeOptions = $derived(sizes.map((x) => ({ value: x.value, label: x.label })));
	// the outline button has no look of its own for a pressed toggle, and its dark background is set under `dark:`
	const pressedCls = 'aria-pressed:bg-accent dark:aria-pressed:bg-accent';
</script>

<!-- the map is a keyboard target: arrows and the number pad walk, as frmMap's Form_KeyPress does -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the map is one keyboard target: arrows and the number pad walk it) -->
<div
	class="flex min-h-0 flex-col gap-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
	role="group"
	aria-label="Map"
	tabindex="0"
	onkeydown={onKey}
	data-testid="map-view"
	data-variant={variant}
>
	<div class="flex flex-wrap items-center gap-2">
		<SimpleSelect
			bind:value={size}
			options={sizeOptions}
			size="sm"
			class="w-52"
			aria-label="Map size"
			data-testid="map-size"
		/>
		<Button type="button" variant="outline" size="sm" disabled={!here} onclick={() => void showLeads()} data-testid="map-leads">What leads here?</Button>
		<Popover.Root bind:open={legendOpen} onOpenChange={(o) => void legendChanged(o)}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props} type="button" variant="outline" size="sm" data-testid="map-legend-button">Legend</Button>
				{/snippet}
			</Popover.Trigger>
			<!-- the legend draws its own card (border, padding, shadow): the popover adds none around it -->
			<Popover.Content align="start" class="w-auto border-0 p-0 shadow-none">
				{#if legend}<MapLegend entries={legend} onclose={() => (legendOpen = false)} />{/if}
			</Popover.Content>
		</Popover.Root>
		<Popover.Root>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props} type="button" variant="outline" size="sm" data-testid="map-options-button">Options</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content align="start" class="w-72" data-testid="map-options">
				<div class="flex flex-col gap-2 text-sm">
					{#each OPTION_BOXES as b (b.key)}
						<label class="flex items-center justify-between gap-3">
							<span>{b.label}</span>
							<Switch bind:checked={options[b.key]} />
						</label>
					{/each}
					<div class="flex flex-col gap-1.5 pt-1">
						<span class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">Also mark</span>
						<RadioGroup bind:value={options.alsoMark} class="flex flex-wrap gap-x-4 gap-y-1" aria-label="Also mark">
							{#each ALSO_MARK as a (a.value)}
								<label class="flex items-center gap-1.5"><RadioGroupItem value={a.value} /> {a.label}</label>
							{/each}
						</RadioGroup>
					</div>
				</div>
			</Popover.Content>
		</Popover.Root>
		{#if here}
			{#if variant === 'tab'}
				<Button variant="link" href={mapPageUrl(here, size, options)} data-testid="map-large">Large map</Button>
			{:else}
				<Button variant="link" href={roomPath(here.map, here.room)} data-testid="map-to-room">Room details</Button>
			{/if}
		{/if}
		{#if busy}<LoadingState shape="inline" verb="Drawing" label="the map" class="text-xs" testid="map-drawing" />{/if}
	</div>

	{#if error}<ErrorState inline {error} testid="map-error" />{/if}
	{#if notice}<p class="text-sm" data-testid="map-notice">{notice}</p>{/if}

	<div class="flex min-h-0 flex-wrap gap-3">
		<div class="relative min-h-0 min-w-[280px] flex-1" data-testid="map-grid-box">
			{#if grid}
				<MapGrid {grid} {size} maxHeight={variant === 'window' ? 'calc(100dvh - 14rem)' : '60dvh'} onHover={hover} onPick={pick} onContext={context} />
				{#if upDownAsk}
					<div class="bg-popover absolute top-2 left-2 z-20 flex items-center gap-1 rounded-md border p-2 text-xs shadow" role="menu" data-testid="map-updown">
						<span>Room {upDownAsk.key}:</span>
						<Button type="button" variant="outline" size="sm" role="menuitem" onclick={() => { const c = upDownAsk!; upDownAsk = undefined; void walk('U', c); }}>Up</Button>
						<Button type="button" variant="outline" size="sm" role="menuitem" onclick={() => { const c = upDownAsk!; upDownAsk = undefined; void walk('D', c); }}>Down</Button>
					</div>
				{/if}
			{:else if !start}
				<EmptyState size="sm" pose="none" testid="map-empty" title="Show a room to draw its map." />
			{/if}
		</div>

		<div class="flex w-52 flex-col gap-3 text-xs">
			<div class="grid w-fit grid-cols-3 gap-1" role="group" aria-label="Walk">
				{#each COMPASS as d, i (i)}
					{#if d}
						<Button type="button" variant="outline" size="sm" disabled={!here} onclick={() => void walk(d)} data-testid="go-{d}" aria-label="Go {d}">{d}</Button>
					{:else}
						<span></span>
					{/if}
				{/each}
				<Button type="button" variant="outline" size="sm" disabled={!here} onclick={() => void walk('U')} data-testid="go-U" aria-label="Go U">U</Button>
				<span></span>
				<Button type="button" variant="outline" size="sm" disabled={!here} onclick={() => void walk('D')} data-testid="go-D" aria-label="Go D">D</Button>
			</div>
		</div>
	</div>

	{#if unplaced.length}
		<details class="text-xs" data-testid="map-unplaced">
			<summary class="text-muted-foreground cursor-pointer">Rooms not shown ({unplaced.length})</summary>
			<ul class="mt-1 max-h-32 overflow-auto">
				{#each unplaced as u, i (i)}
					<li>
						<Button type="button" variant="link" size="sm" class="h-auto p-0" onclick={() => onNavigate({ map: u.map, room: u.room })}>{u.text}</Button>
						<span class="text-muted-foreground">{u.how}, {u.why}</span>
					</li>
				{/each}
			</ul>
		</details>
	{/if}

	<section class="flex flex-col gap-1" data-testid="map-presets">
		<div class="flex flex-wrap items-center gap-1">
			<span class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">Presets</span>
			{#each [0, 1, 2, 3, 4] as pg (pg)}
				<Button type="button" variant="outline" size="sm" class={pressedCls} aria-pressed={pg === page} onclick={() => (page = pg)} data-testid="preset-page-{pg}">{pg * 10 + 1}-{pg * 10 + 10}</Button>
			{/each}
			<Button type="button" variant="outline" size="sm" class={pressedCls} aria-pressed={editing} onclick={() => (editing = !editing)} data-testid="preset-edit-toggle">{editing ? 'Done editing' : 'Edit'}</Button>
			{#if editing}
				{#if confirmReset}
					<span>Reset the presets to the default set?</span>
					<Button type="button" variant="outline" size="sm" onclick={() => void resetPresets()} data-testid="preset-reset-yes">Yes</Button>
					<Button type="button" variant="outline" size="sm" onclick={() => (confirmReset = false)}>No</Button>
				{:else}
					<Button type="button" variant="outline" size="sm" onclick={() => (confirmReset = true)} data-testid="preset-reset">Reset</Button>
				{/if}
			{/if}
		</div>
		<div class="flex flex-wrap gap-1">
			{#each presetPage(presets, page) as p (p.index)}
				<Hint text="{p.name} ({p.map}/{p.room})">
					{#snippet children(props)}
						<Button
							{...props}
							type="button"
							variant="outline"
							size="sm"
							class={'max-w-40' + (editing ? ' border-dashed' : '')}
							onclick={() => (editing ? (editPreset = p) : onNavigate({ map: p.map, room: p.room }))}
							data-testid="preset-{p.index}"
						>
							<!-- the button is a flex box, which cuts a long name at both ends: the name truncates in a box of its own -->
							<span class="min-w-0 truncate">{p.name}</span>
						</Button>
					{/snippet}
				</Hint>
			{/each}
		</div>
	</section>

	{#if tip}
		<div
			class="bg-popover text-popover-foreground pointer-events-none fixed z-50 max-w-xs rounded-md border px-2 py-1 text-xs shadow-md"
			style="left: {Math.min(tip.x + 14, (typeof window === 'undefined' ? 9999 : window.innerWidth) - 300)}px; top: {tip.y + 14}px"
			data-testid="map-tip"
		>
			<!-- the server's tooltip text opens with the room's name and number; until it arrives the key stands in -->
			{#if tip.text}<pre class="font-sans whitespace-pre-wrap">{tip.text}</pre>{:else}<div class="font-medium">{tip.name ?? ''} ({tip.cell.key})</div>{/if}
		</div>
	{/if}
</div>

{#if leads}
	<LeadsHereDialog result={leads.result} onpick={openLead} onclose={() => (leads = undefined)} />
{/if}
{#if editPreset}
	<PresetEditDialog
		preset={editPreset}
		current={here ? { map: here.map, room: here.room, name: hereName } : undefined}
		onsave={(d) => void savePreset(d)}
		oncancel={() => (editPreset = undefined)}
	/>
{/if}
