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
		style,
		...restProps
	}: ToasterProps = $props();
</script>

<Sonner
	data-slot="sonner"
	{theme}
	{position}
	{closeButton}
	style={style ? `${TOKEN_STYLE} ${style}` : TOKEN_STYLE}
	{...restProps}
/>

<style>
	/* The variables above only reach the dark close button; svelte-sonner's light one is fixed greys. */
	:global([data-slot="sonner"] [data-sonner-toast][data-styled="true"] [data-close-button]) {
		color: var(--normal-text);
		border-color: var(--normal-border);
	}

	:global([data-slot="sonner"] [data-sonner-toast][data-styled="true"]:hover [data-close-button]:hover) {
		background: var(--normal-bg-hover);
		border-color: var(--normal-border-hover);
	}
</style>
