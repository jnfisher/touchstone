// Pure helpers for DataGrid, kept free of AG Grid and the DOM so Vitest can cover them.

import { PADS } from "./theme";

export type Measure = (text: string) => number;

/** The narrowest a column is sized or dragged to. */
export const MIN_WIDTH = 40;
const MAX_WIDTH = 420;
/** Rows measured per column; rooms has tens of thousands and sizing must stay instant. */
const SAMPLE = 3000;

/**
 * Width that fits the header and the widest value (not only the rows currently rendered). The
 * header leaves room for the sort arrow only: the filter button lies over the cell and takes no
 * width. `measureHeader` is for a header set in another face than the cells.
 */
/**
 * A width inside a column's own limits. The grid refuses a whole batch of widths when one of them is
 * under a column's minimum or over its maximum, which would leave every column at the default width.
 */
export function clampWidth(
  width: number,
  min: number | null | undefined,
  max: number | null | undefined,
): number {
  const low = Math.max(width, min ?? 0);
  return max == null ? low : Math.min(low, Math.max(max, min ?? 0));
}

export function fitWidth(
  header: string,
  values: readonly string[],
  measure: Measure,
  pad: { cell: number; header: number } = PADS.compact,
  measureHeader: Measure = measure,
): number {
  let w = measureHeader(header) + pad.header;
  const step = Math.max(1, Math.ceil(values.length / SAMPLE));
  for (let i = 0; i < values.length; i += step)
    w = Math.max(w, measure(values[i]) + pad.cell);
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(w)));
}

/** Whether a column's `type` (one name or a list of them) makes it right-aligned. */
export function isRightAligned(
  type: string | readonly string[] | undefined,
): boolean {
  return typeof type === "string"
    ? type === "rightAligned"
    : (type?.includes("rightAligned") ?? false);
}

export type Widths = Record<string, number>;

export function widthsKey(section: string): string {
  return `touchstone.grid.widths.${section}`;
}

export function loadWidths(
  storage: Pick<Storage, "getItem"> | undefined,
  section: string,
): Widths {
  try {
    const raw = storage?.getItem(widthsKey(section));
    const v: unknown = raw ? JSON.parse(raw) : {};
    if (!v || typeof v !== "object") return {};
    return Object.fromEntries(
      Object.entries(v).filter(
        ([, w]) => typeof w === "number" && Number.isFinite(w) && w > 0,
      ),
    ) as Widths;
  } catch {
    return {};
  }
}

export function saveWidths(
  storage: Pick<Storage, "setItem"> | undefined,
  section: string,
  w: Widths,
) {
  try {
    storage?.setItem(widthsKey(section), JSON.stringify(w));
  } catch {
    // Storage can be full or blocked; widths are a convenience.
  }
}

/** Tab-separated text with a header line, as MME's copy-to-clipboard produces. */
export function toTsv(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, " ");
  return [headers, ...rows].map((r) => r.map(clean).join("\t")).join("\r\n");
}

/**
 * Index of the next name starting with `query` (case-insensitive), searching from `from`
 * (inclusive) and wrapping round; -1 when nothing matches.
 */
export function findNext(
  names: readonly string[],
  query: string,
  from: number,
): number {
  const q = query.toLowerCase();
  if (!q || names.length === 0) return -1;
  for (let k = 0; k < names.length; k++) {
    const i = (Math.max(0, from) + k) % names.length;
    if (names[i].toLowerCase().startsWith(q)) return i;
  }
  return -1;
}

/**
 * Whether a key on a focused row stands in for a tap on it. On a phone the detail opens in a sheet only when a
 * row is tapped, so Enter and Space do the same there; at wider widths the detail follows the focused row and
 * Enter keeps the grid's own meaning.
 */
export function keyOpensRow(key: string, phone: boolean): boolean {
  return phone && (key === "Enter" || key === " ");
}

const USER_SOURCES: ReadonlySet<string> = new Set([
  "rowClicked",
  "spaceKey",
  "checkboxSelected",
  "uiSelectAll",
  "uiSelectAllFiltered",
  "uiSelectAllCurrentPage",
]);

/**
 * Whether a selection change came from the user (a click, a key, a checkbox) rather than from the grid itself:
 * new rows that drop the selected one, or the page's own `api` selection.
 */
export function isUserSelection(source: string): boolean {
  return USER_SOURCES.has(source);
}
