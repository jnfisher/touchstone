<script lang="ts" module>
	import { hasContext, setContext } from "svelte";

	const PROVIDED = Symbol("tooltip-provider");

	/** True inside a Provider: a hint rendered on its own (a test, a detached view) brings its own. */
	export function hasTooltipProvider(): boolean {
		return hasContext(PROVIDED);
	}

	// A pointer crossing a row of controls should not flash a bubble on each; bits-ui opens on keyboard focus at
	// once whatever the delay, so this only slows hover.
	export const HINT_DELAY_MS = 400;
</script>

<script lang="ts">
	import { Tooltip as TooltipPrimitive } from "bits-ui";

	let { delayDuration = HINT_DELAY_MS, ...restProps }: TooltipPrimitive.ProviderProps = $props();
	setContext(PROVIDED, true);
</script>

<TooltipPrimitive.Provider {delayDuration} {...restProps} />
