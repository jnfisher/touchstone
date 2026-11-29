// A promise-returning confirmation, answered by the one ConfirmDialog the layout mounts. It replaces the
// browser's own box, which cannot be themed.
export interface ConfirmRequest {
	title: string;
	text?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	destructive?: boolean;
}

let pending = $state.raw<ConfirmRequest>();
let resolver: ((ok: boolean) => void) | undefined;

export const confirmer = {
	get pending(): ConfirmRequest | undefined {
		return pending;
	},
	ask(req: ConfirmRequest): Promise<boolean> {
		// a newer question replaces the older one, which then counts as declined
		resolver?.(false);
		return new Promise<boolean>((resolve) => {
			resolver = resolve;
			pending = req;
		});
	},
	answer(ok: boolean): void {
		const resolve = resolver;
		resolver = undefined;
		pending = undefined;
		resolve?.(ok);
	}
};
