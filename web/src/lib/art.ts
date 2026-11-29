// Which picture an item gets: the generated image when the server lists one, else a glyph by what the item
// is. Pure, so the choice is testable without a component.
import type { ItemFacts } from "./detail";

export interface ArtKind {
  item_type: number;
  weapon_type: number;
  worn: number;
}

/** Names of icons in `@lucide/svelte`; ItemArt imports one for each. */
export const GLYPHS = [
  "hammer",
  "gavel",
  "sword",
  "swords",
  "shield",
  "sparkles",
  "crown",
  "hand",
  "gem",
  "footprints",
  "biceps-flexed",
  "backpack",
  "ribbon",
  "columns-2",
  "link",
  "shirt",
  "watch",
  "ear",
  "glasses",
  "venetian-mask",
  "target",
  "signpost",
  "apple",
  "flask-round",
  "flame",
  "key-round",
  "package",
  "scroll",
  "box",
] as const;
export type Glyph = (typeof GLYPHS)[number];

const WEAPON: Record<number, Glyph> = {
  0: "hammer",
  1: "gavel",
  2: "sword",
  3: "swords",
};
const WORN: Record<number, Glyph> = {
  1: "sparkles",
  2: "crown",
  3: "hand",
  4: "gem",
  5: "footprints",
  6: "biceps-flexed",
  7: "backpack",
  8: "ribbon",
  9: "columns-2",
  10: "link",
  11: "shirt",
  12: "shield",
  13: "gem",
  14: "watch",
  15: "ear",
  16: "sparkles",
  17: "watch",
  18: "glasses",
  19: "venetian-mask",
};
const OTHER: Record<number, Glyph> = {
  2: "target",
  3: "signpost",
  4: "apple",
  5: "flask-round",
  6: "flame",
  7: "key-round",
  8: "package",
  9: "scroll",
  10: "sparkles",
};

export function glyphFor(kind: ArtKind | undefined): Glyph {
  if (!kind) return "box";
  if (kind.item_type === 1) return WEAPON[kind.weapon_type] ?? "sword";
  if (kind.item_type === 0) return WORN[kind.worn] ?? "shield";
  return OTHER[kind.item_type] ?? "box";
}

/** What is worn in each of the 20 `EQUIP_SLOTS`, as the worn code of armour (slot 16 is the weapon). */
const SLOT_WORN = [
  2, 15, 8, 7, 11, 6, 14, 14, 3, 4, 4, 10, 9, 5, 16, 12, 0, 18, 19, 1,
];

export function slotKind(slot: number): ArtKind | undefined {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_WORN.length)
    return undefined;
  if (slot === 16) return { item_type: 1, weapon_type: -1, worn: 0 };
  return { item_type: 0, weapon_type: -1, worn: SLOT_WORN[slot] };
}

export function kindOfFacts(item: ItemFacts | undefined): ArtKind | undefined {
  if (!item) return undefined;
  return {
    item_type: item.type.code,
    weapon_type: item.weapon?.type.code ?? -1,
    worn: item.slot?.code ?? 0,
  };
}

/** Item number to image version; anything malformed is skipped so an odd answer never breaks a page. */
export function parseArtIndex(json: unknown): Map<number, number> {
  const out = new Map<number, number>();
  const items = (json as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return out;
  for (const pair of items) {
    if (!Array.isArray(pair) || pair.length < 2) continue;
    const [n, v] = pair;
    if (
      typeof n === "number" &&
      typeof v === "number" &&
      Number.isInteger(n) &&
      n > 0
    )
      out.set(n, v);
  }
  return out;
}

/** The only place an image path is built; the version busts the browser cache when a file is replaced. */
export function artUrl(
  index: ReadonlyMap<number, number>,
  n: number,
): string | undefined {
  const version = index.get(n);
  return version === undefined ? undefined : `/api/art/items/${n}?v=${version}`;
}

/** A picture that would not load: its address and the index that listed it. */
export interface ArtFailure {
  url: string;
  index: ReadonlyMap<number, number>;
}

/**
 * The address to draw, or none for the glyph. A failure stands only under the index that listed the file: an index
 * read since may list it again (the file was put back, or made for the first time), so the picture is tried again.
 */
export function artToShow(
  index: ReadonlyMap<number, number>,
  n: number,
  failed: ArtFailure | undefined,
): string | undefined {
  const url = artUrl(index, n);
  return failed && failed.url === url && failed.index === index ? undefined : url;
}

/** CSS pixels. */
export const ART_SIZES = { sm: 36, md: 64, lg: 96, xl: 160 } as const;
export type ArtSize = keyof typeof ART_SIZES;
