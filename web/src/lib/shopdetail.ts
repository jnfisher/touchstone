// The shop view's words for the typed fields of a shop pane (`pane.shop`) and for the prices the
// server answers at a Charm (`GET /api/shops/{n}/prices`). Every number and text is a field of a
// response, only arranged.
import type { ShopFacts } from '$lib/detail';
import type { ShopPrices } from '$lib/api';
import type { Tile } from '$lib/components/detail/view';

/** MME's Charm box takes three digits. */
export function clampCharm(n: number): number {
	return Number.isFinite(n) ? Math.min(999, Math.max(0, Math.trunc(n))) : 0;
}

export function characterCharm(evaluated: { stat_values: number[] } | undefined): number {
	if (!evaluated) return 0;
	return clampCharm(Math.round(evaluated.stat_values[5]));
}

/** A typed Charm wins, even 0; otherwise the active character's. */
export function effectiveCharm(typed: number | undefined, mine: number): number {
	return typed ?? mine;
}

export function shopTiles(s: ShopFacts): Tile[] {
	const tiles: Tile[] = [
		{ id: 'levels', label: 'Levels', value: `${s.min_level}-${s.max_level}` },
		{ id: 'markup', label: 'Markup', value: String(s.markup_pct), unit: '%' }
	];
	if (s.training.length === 0) tiles.push({ id: 'stock', label: 'Items', value: String(s.stock.length) });
	else tiles.push({ id: 'training', label: 'Levels trained', value: String(s.training.length) });
	if (s.class) tiles.push({ id: 'class', label: 'Class', value: s.class.name });
	return tiles;
}

export interface StockRow {
	item: number;
	name: string;
	max: string;
	regen: string;
	buy: string;
	buyFull: string;
	sell: string;
	sellFull: string;
}

export function stockRows(p: ShopPrices): StockRow[] {
	return p.items.map((r) => ({
		item: r.item,
		name: r.name,
		max: String(r.max),
		regen: r.regen,
		buy: r.buy_short,
		buyFull: r.buy !== r.buy_short ? r.buy : '',
		sell: r.sell_short,
		sellFull: r.sell !== r.sell_short ? r.sell : ''
	}));
}

export function trainingRows(p: ShopPrices): { level: string; cost: string }[] {
	return p.levels.map((l) => ({ level: String(l.level), cost: l.cost }));
}
