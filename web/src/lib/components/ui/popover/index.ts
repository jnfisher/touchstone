import { Popover as PopoverPrimitive } from "bits-ui";
import Content from "./popover-content.svelte";
import Trigger from "./popover-trigger.svelte";

const Root = PopoverPrimitive.Root;
const Close = PopoverPrimitive.Close;

export {
	Root,
	Trigger,
	Content,
	Close,
	//
	Root as Popover,
	Trigger as PopoverTrigger,
	Content as PopoverContent,
	Close as PopoverClose,
};
