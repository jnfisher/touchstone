<script lang="ts" module>
	import type { ToasterProps as SonnerProps } from "svelte-sonner";
	import type { Theme } from "$lib/theme.svelte";

	// Required: the app has one theme store, and a toaster left on svelte-sonner's default would stay light.
	export type ToasterProps = Omit<SonnerProps, "theme"> & { theme: Theme };

	// svelte-sonner paints from these variables; pointing them at the tokens keeps its own greys out.
	const TOKEN_STYLE =
		"--normal-bg: var(--popover); --normal-text: var(--popover-foreground); --normal-border: var(--border); --normal-bg-hover: var(--accent); --normal-border-hover: var(--border);";
</script>

<script lang="ts">
	import { Toaster as Sonner } from "svelte-sonner";

	let {
		theme,
		position = "bottom-right",
		closeButton = true,
		// below 1024 px the bottom bar is on screen; a toast under it would hide the bar's buttons
		offset = { bottom: "var(--toast-bottom)" },
		mobileOffset = { bottom: "var(--toast-bottom)" },
		style,
		...restProps
	}: ToasterProps = $props();
</script>

<Sonner
	data-slot="sonner"
	{theme}
	{position}
	{closeButton}
	{offset}
	{mobileOffset}
	style={style ? `${TOKEN_STYLE} ${style}` : TOKEN_STYLE}
	{...restProps}
/>

<style>
	/* The bar is h-14 plus its 1px edge; the gap above it matches the one above the screen's edge on wide screens. */
	:global(:root) {
		--toast-bottom: 1.5rem;
	}

	@media (max-width: 1023.98px) {
		:global(:root) {
			--toast-bottom: calc(3.5rem + 1px + 1rem);
		}
	}

	/* The variables above only reach the dark close button; svelte-sonner's light one is fixed greys. */
	:global([data-slot="sonner"] [data-sonner-toast][data-styled="true"] [data-close-button]) {
		color: var(--normal-text);
		border-color: var(--normal-border);
	}

	/* The description's grey is fixed in svelte-sonner; a toast's body is the popover's muted text. */
	:global([data-slot="sonner"] [data-sonner-toast] [data-description]) {
		color: var(--muted-foreground);
	}

	:global([data-slot="sonner"] [data-sonner-toast][data-styled="true"]:hover [data-close-button]:hover) {
		background: var(--normal-bg-hover);
		border-color: var(--normal-border-hover);
	}
</style>
