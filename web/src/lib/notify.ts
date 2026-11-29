// Floating notices go through a sink the layout sets, so stores that notify stay testable in Node: this
// module must not import the toast library.
export interface Notifier {
	info(text: string): void;
	success(text: string): void;
	error(text: string): void;
}

const drop: Notifier = { info() {}, success() {}, error() {} };
let sink: Notifier = drop;

export const notify: Notifier = {
	info: (text) => sink.info(text),
	success: (text) => sink.success(text),
	error: (text) => sink.error(text)
};

/** Returns a function that puts the previous sink back. */
export function setNotifier(n: Notifier): () => void {
	const previous = sink;
	sink = n;
	return () => {
		sink = previous;
	};
}
