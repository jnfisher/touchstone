<script lang="ts">
	// An item's picture: the generated image when the server's index lists it, else a glyph for what the item
	// is, so a list or header does not shift when art arrives.
	import Hammer from '@lucide/svelte/icons/hammer';
	import Gavel from '@lucide/svelte/icons/gavel';
	import Sword from '@lucide/svelte/icons/sword';
	import Swords from '@lucide/svelte/icons/swords';
	import Shield from '@lucide/svelte/icons/shield';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Crown from '@lucide/svelte/icons/crown';
	import Hand from '@lucide/svelte/icons/hand';
	import Gem from '@lucide/svelte/icons/gem';
	import Footprints from '@lucide/svelte/icons/footprints';
	import BicepsFlexed from '@lucide/svelte/icons/biceps-flexed';
	import Backpack from '@lucide/svelte/icons/backpack';
	import Ribbon from '@lucide/svelte/icons/ribbon';
	import Columns2 from '@lucide/svelte/icons/columns-2';
	import Link from '@lucide/svelte/icons/link';
	import Shirt from '@lucide/svelte/icons/shirt';
	import Watch from '@lucide/svelte/icons/watch';
	import Ear from '@lucide/svelte/icons/ear';
	import Glasses from '@lucide/svelte/icons/glasses';
	import VenetianMask from '@lucide/svelte/icons/venetian-mask';
	import Target from '@lucide/svelte/icons/target';
	import Signpost from '@lucide/svelte/icons/signpost';
	import Apple from '@lucide/svelte/icons/apple';
	import FlaskRound from '@lucide/svelte/icons/flask-round';
	import Flame from '@lucide/svelte/icons/flame';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Package from '@lucide/svelte/icons/package';
	import Scroll from '@lucide/svelte/icons/scroll';
	import Box from '@lucide/svelte/icons/box';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { ART_SIZES, artToShow, glyphFor, type ArtFailure, type ArtKind, type ArtSize, type Glyph } from '$lib/art';
	import { getArtStore } from '$lib/art.svelte';

	let {
		number,
		kind,
		size = 'md',
		zoom = false,
		name,
		class: className = ''
	}: {
		number: number;
		kind?: ArtKind;
		size?: ArtSize;
		/** Click (or Enter) to see the picture large over the page. Off where the art sits inside another control. */
		zoom?: boolean;
		/** The item's name, for the enlarged picture's label. */
		name?: string;
		class?: string;
	} = $props();

	let zoomed = $state(false);

	const ICONS: Record<Glyph, typeof Box> = {
		'hammer': Hammer,
		'gavel': Gavel,
		'sword': Sword,
		'swords': Swords,
		'shield': Shield,
		'sparkles': Sparkles,
		'crown': Crown,
		'hand': Hand,
		'gem': Gem,
		'footprints': Footprints,
		'biceps-flexed': BicepsFlexed,
		'backpack': Backpack,
		'ribbon': Ribbon,
		'columns-2': Columns2,
		'link': Link,
		'shirt': Shirt,
		'watch': Watch,
		'ear': Ear,
		'glasses': Glasses,
		'venetian-mask': VenetianMask,
		'target': Target,
		'signpost': Signpost,
		'apple': Apple,
		'flask-round': FlaskRound,
		'flame': Flame,
		'key-round': KeyRound,
		'package': Package,
		'scroll': Scroll,
		'box': Box
	};
	const SIZE_CLASS = { sm: 'size-9', md: 'size-16', lg: 'size-24', xl: 'size-40' } as const;

	const store = getArtStore();
	$effect(() => {
		void store.ensure();
	});

	// A file removed after the index was read: show the glyph instead of a broken image. The failure says the index
	// is out of date, so it is read again, and what it then lists is tried afresh.
	let failed = $state.raw<ArtFailure>();
	function broken(url: string) {
		failed = { url, index: store.index };
		void store.stale(url);
	}
	const url = $derived(artToShow(store.index, number, failed));
	const glyph = $derived(glyphFor(kind));
	const px = $derived(ART_SIZES[size]);
	const sizeClass = $derived(SIZE_CLASS[size]);
</script>

{#if url}
	<!-- A new element for each picture: a reused <img> keeps showing the last item's picture until the next arrives. -->
	{#key url}
		{#snippet picture()}
			<img
				src={url}
				alt=""
				width={px}
				height={px}
				loading="lazy"
				decoding="async"
				data-testid="item-art"
				data-art="image"
				class="bg-muted shrink-0 rounded-md object-cover {sizeClass} {zoom ? '' : className}"
				onerror={() => broken(url)}
			/>
		{/snippet}
		{#if zoom}
			<Button
				variant="ghost"
				data-testid="item-art-zoom"
				aria-label={name ? `Enlarge the picture of ${name}` : 'Enlarge the picture'}
				class="h-auto cursor-zoom-in border-0 p-0 hover:bg-transparent {className}"
				onclick={() => (zoomed = true)}
			>
				{@render picture()}
			</Button>
			<Dialog.Root bind:open={zoomed}>
				<Dialog.Content
					data-testid="item-art-zoomed"
					aria-describedby={undefined}
					class="w-[min(90vw,85dvh,768px)] max-w-none gap-0 bg-transparent p-0 shadow-none ring-0"
				>
					<Dialog.Title class="sr-only">{name ?? 'Item picture'}</Dialog.Title>
					<!-- The X, Esc and a click on the dimmed page close it. -->
					<img
						src={url}
						alt={name ?? ''}
						class="bg-muted aspect-square w-full rounded-xl object-cover shadow-2xl"
					/>
					<Button
						variant="outline"
						size="icon-lg"
						data-testid="item-art-close"
						aria-label="Close"
						class="bg-background/80 absolute top-2 right-2 rounded-full shadow-md backdrop-blur"
						onclick={() => (zoomed = false)}
					>
						<XIcon class="size-5" />
					</Button>
				</Dialog.Content>
			</Dialog.Root>
		{:else}
			{@render picture()}
		{/if}
	{/key}
{:else}
	{@const Icon = ICONS[glyph]}
	<span
		data-testid="item-art"
		data-art="glyph"
		data-glyph={glyph}
		aria-hidden="true"
		class="bg-muted text-muted-foreground inline-grid shrink-0 place-items-center rounded-md {sizeClass} {className}"
	>
		<Icon class="size-1/2" strokeWidth={1.5} />
	</span>
{/if}
