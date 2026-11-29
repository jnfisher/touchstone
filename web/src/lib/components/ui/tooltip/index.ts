import Content from "./tooltip-content.svelte";
import Portal from "./tooltip-portal.svelte";
import Provider, { HINT_DELAY_MS } from "./tooltip-provider.svelte";
import Trigger from "./tooltip-trigger.svelte";
import Root from "./tooltip.svelte";

export {
	Root,
	Trigger,
	Content,
	Provider,
	Portal,
	HINT_DELAY_MS,
	//
	Root as Tooltip,
	Content as TooltipContent,
	Trigger as TooltipTrigger,
	Provider as TooltipProvider,
	Portal as TooltipPortal,
};
