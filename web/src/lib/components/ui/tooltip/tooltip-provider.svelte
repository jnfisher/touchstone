<script lang="ts" module>
	import { hasContext, setContext } from "svelte";

	const PROVIDED = Symbol("tooltip-provider");

	/** True inside a Provider: a hint rendered on its own (a test, a detached view) brings its own. */
	export function hasTooltipProvider(): boolean {
		return hasContext(PROVIDED);
	}
</script>

<script lang="ts">
	import { Tooltip as TooltipPrimitive } from "bits-ui";

	let { delayDuration = 0, ...restProps }: TooltipPrimitive.ProviderProps = $props();
	setContext(PROVIDED, true);
</script>

<TooltipPrimitive.Provider {delayDuration} {...restProps} />
