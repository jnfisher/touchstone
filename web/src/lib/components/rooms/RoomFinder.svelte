<script lang="ts">
	// The three ways to a room: its numbers, a piece of its name, or the exits it has. The page owns what they do.
	import { Button } from '$lib/components/ui/button';
	import { Chip } from '$lib/components/ui/chip';
	import { Input } from '$lib/components/ui/input';
	import * as Popover from '$lib/components/ui/popover';
	import { Switch } from '$lib/components/ui/switch';
	import { EXIT_DIRS, type ExitDir } from '$lib/rooms';

	let {
		mapText = $bindable(''),
		roomText = $bindable(''),
		busy,
		hasRoom,
		onGo,
		onBack,
		onRoute,
		onFindName,
		onFindExits
	}: {
		mapText: string;
		roomText: string;
		busy: boolean;
		hasRoom: boolean;
		onGo: () => void;
		onBack: () => void;
		onRoute: () => void;
		onFindName: (q: string) => void;
		onFindExits: (name: string, exact: boolean, dirs: ExitDir[]) => void;
	} = $props();

	let nameQuery = $state('');
	let exitName = $state('');
	let exact = $state(false);
	let dirs = $state<ExitDir[]>([]);
	let exitsOpen = $state(false);

	function searchExits() {
		exitsOpen = false;
		onFindExits(exitName, exact, dirs);
	}
	const toggleDir = (d: ExitDir) => (dirs = dirs.includes(d) ? dirs.filter((x) => x !== d) : [...dirs, d]);
	const label = 'text-muted-foreground text-[11px] font-medium tracking-wide uppercase';
	const enter = (e: KeyboardEvent, run: () => void) => {
		if (e.key !== 'Enter') return;
		e.preventDefault();
		run();
	};
</script>

<div class="bg-card flex flex-col gap-3 rounded-md border p-3" data-testid="room-finder">
	<div class="flex flex-col gap-1.5">
		<span class={label}>Go to</span>
		<div class="flex flex-wrap items-center gap-2">
			<Input numeric class="w-24" placeholder="Map" aria-label="Map number" data-testid="go-map" inputmode="numeric" bind:value={mapText} onkeydown={(e) => enter(e, onGo)} />
			<Input numeric class="w-24" placeholder="Room" aria-label="Room number" data-testid="go-room" inputmode="numeric" bind:value={roomText} onkeydown={(e) => enter(e, onGo)} />
			<Button type="button" size="sm" disabled={busy} onclick={onGo} data-testid="go-submit">Go</Button>
			<Button type="button" variant="outline" size="sm" onclick={onBack} data-testid="back">Go back</Button>
			<Button type="button" variant="outline" size="sm" disabled={!hasRoom} onclick={onRoute} data-testid="route-to-room">Route to this room</Button>
		</div>
	</div>

	<div class="flex flex-col gap-1.5">
		<span class={label}>Find by name</span>
		<div class="flex items-center gap-2">
			<Input class="min-w-0 flex-1" aria-label="Room name text" data-testid="find-name" bind:value={nameQuery} onkeydown={(e) => enter(e, () => onFindName(nameQuery))} />
			<Button type="button" variant="outline" size="sm" disabled={busy} onclick={() => onFindName(nameQuery)} data-testid="find-name-submit">Find</Button>
		</div>
	</div>

	<div>
		<Popover.Root bind:open={exitsOpen}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props} type="button" variant="outline" size="sm" data-testid="find-exits-open">Find by exits</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content align="start" class="w-80">
				<div class="flex flex-col gap-3 text-sm">
					<label class="flex flex-col gap-1">
						<span class={label}>Room name</span>
						<Input aria-label="Room name for the exits search" data-testid="find-exits-name" bind:value={exitName} onkeydown={(e) => enter(e, searchExits)} />
					</label>
					<label class="flex items-center justify-between gap-3">
						<span>Exact name</span>
						<Switch bind:checked={exact} data-testid="find-exact" />
					</label>
					<div class="flex flex-wrap gap-1" role="group" aria-label="Exits">
						{#each EXIT_DIRS as d (d)}
							<Chip pressed={dirs.includes(d)} onclick={() => toggleDir(d)} data-testid="find-exit-{d}">{d}</Chip>
						{/each}
					</div>
					<div>
						<Button
							type="button"
							size="sm"
							disabled={busy}
							data-testid="find-exits-submit"
							onclick={searchExits}>Search</Button>
					</div>
				</div>
			</Popover.Content>
		</Popover.Root>
	</div>
</div>
