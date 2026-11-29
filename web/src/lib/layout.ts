// The three widths the app lays out for. They mirror Tailwind's `md` and `lg` and the split's own
// breakpoint, so a class written with `md:` or `lg:` and a decision made here agree.
export const PHONE_BELOW = 768;
export const RAIL_FROM = 1024;
export const SIDE_BY_SIDE_FROM = 1100;

export type SplitMode = 'side' | 'stacked' | 'sheet';

/** How a list and its detail are laid out at a window width. */
export function splitMode(
	width: number,
	stackBelow = SIDE_BY_SIDE_FROM,
	sheetBelow = PHONE_BELOW
): SplitMode {
	if (width < sheetBelow) return 'sheet';
	if (width < stackBelow) return 'stacked';
	return 'side';
}

export function isPhone(width: number): boolean {
	return width < PHONE_BELOW;
}
