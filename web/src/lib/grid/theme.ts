// The grid's look, kept free of AG Grid and the DOM so Vitest can pin it: row and header heights
// per density, the widths sizing reserves around text, and the theme parameters.
import type { Density } from "../view";

export const ROW_HEIGHT: Record<Density, number> = {
  compact: 28,
  comfortable: 36,
};

export const HEADER_HEIGHT: Record<Density, number> = {
  compact: 30,
  comfortable: 38,
};

/** Horizontal cell padding, each side. */
const CELL_PADDING: Record<Density, number> = { compact: 8, comfortable: 12 };

/**
 * What column sizing adds to measured text: `cell` is both paddings plus 4 px of slack for
 * rounding, `header` adds the sort arrow (the filter button takes no width, it lies over the cell).
 */
export const PADS: Record<Density, { cell: number; header: number }> = {
  compact: { cell: 20, header: 36 },
  comfortable: { cell: 28, header: 44 },
};

/**
 * Parameters for `themeQuartz.withParams`. Every colour is a CSS variable from app.css, so the
 * grid follows the dark/light class on <html> with no per-theme code. Rows are not striped: at
 * these heights a hairline reads better, and `--accent` stays free to mean "selected".
 */
export function gridThemeParams(density: Density) {
  return {
    backgroundColor: "var(--card)",
    foregroundColor: "var(--foreground)",
    headerBackgroundColor: "var(--card)",
    headerTextColor: "var(--muted-foreground)",
    borderColor: "var(--border)",
    oddRowBackgroundColor: "var(--card)",
    rowHoverColor: "var(--muted)",
    selectedRowBackgroundColor: "var(--accent)",
    accentColor: "var(--primary)",
    inputBorder: { color: "var(--input)" },
    browserColorScheme: "inherit",
    fontFamily: "inherit",
    fontSize: 13,
    headerFontSize: 12,
    headerFontWeight: 500,
    rowHeight: ROW_HEIGHT[density],
    headerHeight: HEADER_HEIGHT[density],
    cellHorizontalPadding: CELL_PADDING[density],
    iconSize: 12,
    wrapperBorderRadius: 6,
  } as const;
}
