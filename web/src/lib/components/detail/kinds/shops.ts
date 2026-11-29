// The shop kind: the stock and its prices are the view's own (they follow a Charm).
import { shopTiles } from '$lib/shopdetail';
import type { KindLogic } from '../view';

const logic: KindLogic = {
	tiles: (pane) => (pane.shop ? shopTiles(pane.shop) : []),
	sourcesHeading: 'Where it is'
};

export default logic;
