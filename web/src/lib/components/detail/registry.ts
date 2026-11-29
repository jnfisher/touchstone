// The one place that loads the kinds. It is kept apart from view.ts because a kind's file imports
// its logic module, which imports helpers from view.ts; loading the kinds from there would run a
// kind before the constants it reads exist.
import type { PaneKind } from '$lib/detail';
import type { KindLogic } from './view';

const LOGIC = import.meta.glob<KindLogic>(['./kinds/*.ts', '!./kinds/*.test.ts'], {
	eager: true,
	import: 'default'
});

/** A kind registers by dropping `kinds/<kind>.ts`; a kind without one gets the generic view. */
export function kindLogic(kind: PaneKind): KindLogic {
	return LOGIC[`./kinds/${kind}.ts`] ?? {};
}
