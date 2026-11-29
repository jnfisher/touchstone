import { Select as SelectPrimitive } from "bits-ui";
import Content from "./select-content.svelte";
import GroupHeading from "./select-group-heading.svelte";
import Group from "./select-group.svelte";
import Item from "./select-item.svelte";
import Separator from "./select-separator.svelte";
import Trigger, { type SelectTriggerProps, type SelectTriggerSize } from "./select-trigger.svelte";
import SimpleSelect, {
	type SimpleSelectOption,
	type SimpleSelectProps,
} from "./simple-select.svelte";

const Root = SelectPrimitive.Root;

export {
	Root,
	Trigger,
	Content,
	Item,
	Group,
	GroupHeading,
	Separator,
	SimpleSelect,
	//
	Root as Select,
	Trigger as SelectTrigger,
	Content as SelectContent,
	Item as SelectItem,
	Group as SelectGroup,
	GroupHeading as SelectGroupHeading,
	Separator as SelectSeparator,
	type SelectTriggerProps,
	type SelectTriggerSize,
	type SimpleSelectOption,
	type SimpleSelectProps,
};
