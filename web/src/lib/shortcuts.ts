// The app's keyboard shortcuts, decided apart from the DOM so they can be tested without one. There are no F-key
// bindings: F5 and F11 belong to the browser.

export type Shortcut = 'search' | 'filter';

export interface KeyLike {
	key: string;
	ctrlKey: boolean;
	metaKey: boolean;
	altKey: boolean;
}

/** Whether typing in `t` writes text, so a plain key pressed there is not a shortcut. */
export function isEditable(t: { tagName?: string; isContentEditable?: boolean } | null | undefined): boolean {
	if (!t) return false;
	return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable === true;
}

export function shortcutFor(e: KeyLike, editable: boolean): Shortcut | undefined {
	// Shift is not looked at: on many keyboards `/` is a shifted key
	if (e.altKey) return undefined;
	// Ctrl on Windows and Linux, Command on a Mac; both at once is some other chord. It also works inside a text field.
	if ((e.key === 'k' || e.key === 'K') && e.ctrlKey !== e.metaKey) return 'search';
	if (e.key === '/' && !e.ctrlKey && !e.metaKey && !editable) return 'filter';
	return undefined;
}

/** What `/` focuses: the list's quick-search box carries this attribute. */
export const LIST_FILTER_ATTR = 'data-list-filter';

/**
 * The box `/` focuses on this page, if any. None while a modal dialog is open: the list is behind the dialog then,
 * and focus must not leave it for a box nobody can see.
 */
export function listFilterIn(root: Pick<ParentNode, 'querySelector'>): HTMLElement | undefined {
	if (modalOpen(root)) return undefined;
	return root.querySelector<HTMLElement>(`[${LIST_FILTER_ATTR}]`) ?? undefined;
}

/**
 * Whether a modal dialog is open. Ctrl K then opens no palette: a second modal over the first would leave the first
 * one's focus trap fighting the palette's.
 */
export function modalOpen(root: Pick<ParentNode, 'querySelector'>): boolean {
	return root.querySelector('[aria-modal="true"]') !== null;
}
