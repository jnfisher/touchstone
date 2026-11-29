<script lang="ts" generics="T extends object">
	import {
		AllCommunityModule,
		ModuleRegistry,
		createGrid,
		themeQuartz,
		type ColDef,
		type ColGroupDef,
		type GridApi
	} from 'ag-grid-community';
	import { onMount, untrack, type Snippet } from 'svelte';
	import { filterReset } from '$lib/explorer-state.svelte';
	import { isPhone } from '$lib/layout';
	import { sortsOf, type SortSpec } from '$lib/urlstate';
	import { getViewStore } from '$lib/view.svelte';
	import { copyHeader } from '$lib/wording';
	import { clampWidth, findNext, fitWidth, isRightAligned, isUserSelection, keyOpensRow, loadWidths, saveWidths, toTsv, type Measure, type Widths } from './helpers';
	import { PADS, gridThemeParams } from './theme';

	ModuleRegistry.registerModules([AllCommunityModule]);

	// The density comes from the shared view options rather than a prop, so every list follows the
	// one switch without the places that mount a grid passing anything. The store is fetched outside
	// the derived: state first created inside a derived is not tracked by it, and the first grid on
	// a page may be what creates the store.
	const view = getViewStore();
	const density = $derived(view.options.density);
	// The density the grid's theme and widths were last built for.
	let applied: typeof density | undefined;

	let {
		rows,
		columnDefs,
		getRowId,
		selectedId,
		quickFilter = '',
		storageKey = 'default',
		rowState,
		onSelect,
		onCount,
		onWidth,
		multiSelect = false,
		selectedIds,
		onSelectionIds,
		onRowContext,
		onRowDoubleClick,
		onRowClick,
		onSort,
		empty
	}: {
		rows: T[];
		columnDefs: (ColDef<T> | ColGroupDef<T>)[];
		getRowId?: (row: T) => string;
		/**
		 * Row id to show as selected; applied without echoing back through onSelect, and again whenever the rows
		 * change, so an id that arrives before its row still takes. Undefined leaves the selection to the user.
		 */
		selectedId?: string;
		quickFilter?: string;
		/** Names this grid's saved column widths; one per section. */
		storageKey?: string;
		/** Row colouring hook (MME colours rows by state, e.g. not in game); themed tokens only. */
		rowState?: (row: T) => 'muted' | 'danger' | undefined;
		onSelect?: (row: T) => void;
		/** Rows left after filtering. */
		onCount?: (n: number) => void;
		/** Total width of the columns plus scrollbar, once sized; the list pane's natural width. */
		onWidth?: (w: number) => void;
		/** Ctrl/Shift-click select several rows (the Item Manager); selection is then `selectedIds`. */
		multiSelect?: boolean;
		/** Row ids shown as selected in multi-select mode; changes are applied without echoing back. */
		selectedIds?: string[];
		/** The user's selection changed (multi-select mode), as row ids. */
		onSelectionIds?: (ids: string[]) => void;
		/** A right-click on a row (the context menu's row); the row is selected first, as MME's lists do. */
		onRowContext?: (row: T, ids: string[]) => void;
		/** A double-click on a row (the Spell Book opens the spell in its tab). */
		onRowDoubleClick?: (row: T) => void;
		/** A click or tap on a row, unlike a selection change not fired by the arrow keys (the Chests tab's link rows); on a phone also Enter or Space on the focused row. */
		onRowClick?: (row: T) => void;
		/** The user sorted by a header (not a sort the column definitions applied), as the sorted columns in order. */
		onSort?: (sorts: SortSpec[]) => void;
		/**
		 * Drawn over the body in place of AG Grid's "No Rows To Show" while no row is shown. `filtered` says the
		 * grid's own quick search or a header filter hides rows; `clear` drops the header filters.
		 */
		empty?: Snippet<[{ filtered: boolean; clear: () => void }]>;
	} = $props();

	let host: HTMLDivElement;
	// Rows on screen after filtering; undefined until the grid has drawn its data once.
	let displayed = $state<number>();
	let gridFiltered = $state(false);
	// Where the header ends, from the top of the grid's box: the empty state starts there.
	let headerEnd = $state(0);
	// The last key or pointer press, for a short while after it. The grid names no source event for a cell it
	// focuses on an arrow key, so a cell focused with no press just before it is taken for the grid's own doing
	// (focus put back after new rows), which does not move the selection.
	let input: Event | undefined;
	let inputTimer: ReturnType<typeof setTimeout> | undefined;
	const INPUT_MS = 100;
	function inputStarts(e: Event) {
		input = e;
		clearTimeout(inputTimer);
		inputTimer = setTimeout(() => (input = undefined), INPUT_MS);
	}
	let winW = $state(1600);
	// Derived, so the name is pinned again when the width crosses the phone breakpoint, not at every pixel of a resize.
	const phone = $derived(isPhone(winW));
	let api: GridApi<T> | undefined;
	// The columns the last sizing covered (ids joined with `|`); unset until the first sizing.
	let sizedIds: string | undefined;

	const displayedIds = () =>
		(api?.getAllDisplayedColumns() ?? []).map((c) => c.getColId()).join('|');

	const stored = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

	/**
	 * Saved width if the user resized the column, else a width that fits header and every value.
	 * Text is measured in the face it is drawn in: numbers are mono and headers are smaller, and at
	 * these paddings measuring them in the cell's face would cut values off.
	 */
	function sizeColumns(refit = true) {
		if (!api) return;
		const ctx = document.createElement('canvas').getContext('2d');
		const fonts: string[] = [];
		const measureIn = (font: string): Measure => {
			fonts.push(font);
			if (!ctx) return (t) => t.length * 8;
			return (t) => {
				ctx.font = font;
				return ctx.measureText(t).width;
			};
		};
		// A face is put together from its parts: the computed `font` shorthand is empty on an element
		// with `font-variant-numeric` set, which every number cell has. With no row on screen the
		// grid's own element still carries the theme's size, which the host does not.
		const face = (cs: CSSStyleDeclaration, family = cs.fontFamily) =>
			`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${family}`;
		const root = host.querySelector('.ag-root-wrapper') ?? host;
		const cs = getComputedStyle(host.querySelector('.ag-cell:not(.ag-right-aligned-cell)') ?? root);
		const text = measureIn(face(cs));
		// Number cells differ from text cells in the family alone. It is read from the token and not
		// from a cell, because the first number column may be scrolled out of view and not drawn.
		const family = getComputedStyle(host).getPropertyValue('--font-mono').trim();
		const mono = family ? measureIn(face(cs, family)) : text;
		const head = measureIn(face(getComputedStyle(host.querySelector('.ag-header-cell-text') ?? root)));
		const saved = loadWidths(stored(), storageKey);
		const nodes: NonNullable<ReturnType<GridApi<T>['getRowNode']>>[] = [];
		api.forEachNode((n) => nodes.push(n));
		const widths = api.getAllDisplayedColumns().map((col) => {
			const key = col.getColId();
			// one width outside a column's limits and the grid applies none of them
			const within = (w: number) => clampWidth(w, col.getMinWidth(), col.getMaxWidth());
			if (saved[key]) return { key, newWidth: within(saved[key]) };
			const def = col.getColDef();
			const header = def.headerName ?? key;
			const values = nodes.map((n) => String(api!.getCellValue({ rowNode: n, colKey: key, useFormatter: true }) ?? ''));
			const measure = isRightAligned(def.type) ? mono : text;
			return { key, newWidth: within(fitWidth(header, values, measure, PADS[density], head)) };
		});
		api.setColumnWidths(widths, true, 'api');
		sizedIds = widths.map((w) => w.key).join('|');
		onWidth?.(widths.reduce((a, w) => a + w.newWidth, 0) + 20);
		// A face that has not loaded yet was measured as its fallback; fit once more when it is in.
		// `check` throws on a font it cannot parse; such a face counts as loaded, the widths above stand.
		const pending = (f: string) => {
			try {
				return !document.fonts.check(f);
			} catch {
				return false;
			}
		};
		const late = refit && document.fonts ? fonts.filter(pending) : [];
		if (late.length) {
			void Promise.all(late.map((f) => document.fonts.load(f)))
				.then(() => {
					if (api && !api.isDestroyed()) sizeColumns(false);
				})
				.catch(() => {});
		}
	}

	function currentWidths(): Widths {
		const w: Widths = {};
		for (const c of api?.getAllDisplayedColumns() ?? []) w[c.getColId()] = c.getActualWidth();
		return w;
	}

	function copySelected() {
		if (!api) return false;
		const cols = api.getAllDisplayedColumns();
		const rows = api.getSelectedNodes().map((n) =>
			cols.map((c) => String(api!.getCellValue({ rowNode: n, colKey: c.getColId(), useFormatter: true }) ?? ''))
		);
		if (!rows.length) return false;
		const text = toTsv(cols.map((c) => copyHeader(c.getColDef()) || c.getColId()), rows);
		void navigator.clipboard?.writeText(text).catch(() => {});
		return true;
	}

	// Find-as-you-type on the name column: typing jumps to the first name starting with the text,
	// Right arrow to the next match (MME's find box).
	let find = '';
	let findTimer: ReturnType<typeof setTimeout> | undefined;

	function jump(from: number) {
		if (!api) return;
		const col = api.getColumn('name') ?? api.getAllDisplayedColumns()[0];
		if (!col) return;
		const names: string[] = [];
		api.forEachNodeAfterFilterAndSort((n) => names.push(String(api!.getCellValue({ rowNode: n, colKey: col.getColId() }) ?? '')));
		const i = findNext(names, find, from);
		if (i < 0) return;
		const node = api.getDisplayedRowAtIndex(i);
		api.ensureIndexVisible(i);
		api.setFocusedCell(i, col);
		node?.setSelected(true, true, 'rowClicked');
	}

	function onKeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
			if (!window.getSelection()?.toString() && copySelected()) e.preventDefault();
			return;
		}
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const target = e.target as HTMLElement;
		if (target.closest('input, textarea, select, .ag-popup')) return;
		const cur = api?.getFocusedCell()?.rowIndex ?? 0;
		// Only where a row click does something: in a grid without one, Enter and Space stay the grid's own.
		if (onRowClick && keyOpensRow(e.key, phone) && target.closest('.ag-row')) {
			const focused = api?.getFocusedCell();
			// a pinned row has its own index, which would name some other row of the list
			const node = focused && !focused.rowPinned ? api?.getDisplayedRowAtIndex(focused.rowIndex) : undefined;
			if (node?.data) {
				onRowClick(node.data);
				e.preventDefault();
				e.stopPropagation();
			}
			return;
		}
		if (e.key.length === 1 && e.key !== ' ') {
			find += e.key;
			clearTimeout(findTimer);
			findTimer = setTimeout(() => (find = ''), 1500);
			// Start at the current row so adding a letter keeps the match when it still fits.
			jump(cur);
			e.preventDefault();
			e.stopPropagation();
		} else if (e.key === 'ArrowRight' && find) {
			clearTimeout(findTimer);
			findTimer = setTimeout(() => (find = ''), 6000);
			jump(cur + 1);
			e.preventDefault();
			e.stopPropagation();
		} else if (e.key === 'Escape' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			find = '';
		}
	}

	// On a phone the name column stays in view while the other columns scroll sideways. A grid with
	// no `name` column is left alone (applyColumnState skips ids it does not know).
	function pinName() {
		if (!api?.getColumn('name')) return;
		api.applyColumnState({ state: [{ colId: 'name', pinned: phone ? 'left' : null }] });
	}

	function selectMany(ids: string[] | undefined) {
		if (!api || !multiSelect || !ids) return;
		const want = new Set(ids);
		const have = api.getSelectedNodes().map((n) => n.id ?? '');
		if (have.length === want.size && have.every((i) => want.has(i))) return;
		const current = api.getSelectedNodes();
		if (current.length) api.setNodesSelected({ nodes: current, newValue: false, source: 'api' });
		const nodes = ids.map((i) => api!.getRowNode(i)).filter((n) => n !== undefined);
		if (nodes.length) api.setNodesSelected({ nodes, newValue: true, source: 'api' });
	}

	/**
	 * Shows the page's selection. A row the grid does not hold clears the old highlight; the id is applied again
	 * when rows arrive. `reveal` scrolls the row into view even when it was selected already (a new id); a
	 * refresh of the rows scrolls only when the selection had to move.
	 */
	function select(id: string | undefined, reveal = true) {
		if (!api || id === undefined || multiSelect) return;
		const node = api.getRowNode(id);
		if (!node) {
			const current = api.getSelectedNodes();
			if (current.length) api.setNodesSelected({ nodes: current, newValue: false, source: 'api' });
			return;
		}
		const moved = !node.isSelected();
		if (moved) node.setSelected(true, true, 'api');
		if ((reveal || moved) && node.rowIndex !== null) api.ensureIndexVisible(node.rowIndex);
	}

	function clearHeaderFilters() {
		api?.setFilterModel(null);
	}

	onMount(() => {
		applied = density;
		api = createGrid<T>(host, {
			theme: themeQuartz.withParams(gridThemeParams(density)),
			columnDefs,
			rowData: rows,
			getRowId: getRowId ? (p) => getRowId(p.data) : undefined,
			// the floor of fitWidth (MIN_WIDTH in helpers.ts); a higher one here would widen a fitted column
			defaultColDef: { sortable: true, filter: true, resizable: true, minWidth: 40 },
			tooltipShowDelay: 400,
			getRowClass: (p) => {
				const st = p.data && rowState?.(p.data);
				return st ? `ts-row-${st}` : undefined;
			},
			onColumnResized: (e) => {
				if (e.finished && e.source === 'uiColumnResized') saveWidths(stored(), storageKey, currentWidths());
			},
			multiSortKey: 'ctrl',
			enableCellTextSelection: true,
			rowSelection: multiSelect
				? { mode: 'multiRow', checkboxes: false, headerCheckbox: false, enableClickSelection: true }
				: { mode: 'singleRow', checkboxes: false, enableClickSelection: true },
			quickFilterText: quickFilter,
			// the page's own empty state is drawn instead (`empty`)
			suppressOverlays: empty !== undefined ? ['noRows', 'noMatchingRows'] : [],
			onSelectionChanged: (e) => {
				if (multiSelect) {
					if (e.source !== 'api') onSelectionIds?.(e.api.getSelectedNodes().map((n) => n.id ?? ''));
					return;
				}
				// what new rows did to the selection is not the user's choice; the page's is put back instead
				if (!isUserSelection(e.source)) return;
				const row = e.api.getSelectedRows()[0];
				if (row) onSelect?.(row);
			},
			// Arrow keys move the focused cell; the selection (and detail pane) follows it.
			onCellFocused: (e) => {
				if (multiSelect || !(e.sourceEvent ?? input)) return;
				if (e.rowIndex === null || e.rowPinned) return;
				const node = e.api.getDisplayedRowAtIndex(e.rowIndex);
				if (node && !node.isSelected()) node.setSelected(true, true, 'rowClicked');
			},
			onRowClicked: (e) => {
				if (e.data && !e.node.rowPinned) onRowClick?.(e.data);
			},
			onRowDoubleClicked: (e) => {
				if (e.data && !e.node.rowPinned) onRowDoubleClick?.(e.data);
			},
			onCellContextMenu: (e) => {
				if (!e.data || e.node.rowPinned) return;
				// MME's lists keep a multi-selection when the clicked row is in it
				if (!e.node.isSelected()) e.node.setSelected(true, !multiSelect, 'rowClicked');
				onRowContext?.(e.data, e.api.getSelectedNodes().map((n) => n.id ?? ''));
			},
			onModelUpdated: (e) => {
				const n = e.api.getDisplayedRowCount();
				onCount?.(n);
				displayed = n;
				gridFiltered = e.api.isAnyFilterPresent();
			},
			onSortChanged: (e) => {
				if (e.source === 'uiColumnSorted') onSort?.(sortsOf(e.api.getColumnState()));
			},
			onFirstDataRendered: () => {
				pinName();
				sizeColumns();
				select(selectedId);
				selectMany(selectedIds);
			}
		});
		host.addEventListener('keydown', onKeydown, true);
		host.addEventListener('keydown', inputStarts, true);
		host.addEventListener('pointerdown', inputStarts, true);
		return () => {
			host.removeEventListener('keydown', onKeydown, true);
			host.removeEventListener('keydown', inputStarts, true);
			host.removeEventListener('pointerdown', inputStarts, true);
			clearTimeout(findTimer);
			clearTimeout(inputTimer);
			api?.destroy();
		};
	});

	$effect(() => {
		// Read before the early return so the effect depends on it whatever the grid's state.
		const next = density;
		// Not on the first run: the grid is created with this density, and sized when its data arrives.
		if (!api || next === applied) return;
		applied = next;
		api.setGridOption('theme', themeQuartz.withParams(gridThemeParams(next)));
		// Before the first sizing there is nothing to fit again; the data's arrival does it.
		if (sizedIds !== undefined) untrack(() => sizeColumns());
	});
	$effect(() => {
		void phone;
		pinName();
	});
	// While the empty state is up it follows the header, whose height changes with the density and with grouped columns.
	$effect(() => {
		if (!empty || displayed !== 0) return;
		const header = host.querySelector<HTMLElement>('.ag-header');
		if (!header) return;
		const measure = () => (headerEnd = Math.round(header.getBoundingClientRect().bottom - host.getBoundingClientRect().top));
		measure();
		const seen = new ResizeObserver(measure);
		seen.observe(header);
		return () => seen.disconnect();
	});
	$effect(() => {
		void filterReset.epoch;
		api?.setFilterModel(null);
	});
	$effect(() => {
		api?.setGridOption('quickFilterText', quickFilter);
	});
	$effect(() => {
		select(selectedId);
	});

	$effect(() => {
		const next = rows;
		if (!api) return;
		api.setGridOption('rowData', next);
		// New rows can drop the selected row or bring the one the page asked for: put the page's selection back.
		untrack(() => {
			selectMany(selectedIds);
			select(selectedId, false);
		});
	});
	$effect(() => {
		selectMany(selectedIds);
	});
	$effect(() => {
		api?.setGridOption('columnDefs', columnDefs);
		untrack(pinName);
		// Columns that arrive after the first sizing would keep AG Grid's default width. Untracked,
		// so what sizing reads (the density, the props) does not make this effect set the columns again.
		if (sizedIds !== undefined && sizedIds !== displayedIds()) untrack(() => sizeColumns());
	});
</script>

<svelte:window bind:innerWidth={winW} />

<div class="relative h-full w-full">
	<div bind:this={host} class="h-full w-full"></div>
	{#if empty && displayed === 0}
		<!-- below the header, so a header filter that hid every row can still be reached and changed -->
		<div class="bg-card absolute inset-x-px bottom-px overflow-auto" style:top="{headerEnd}px" data-testid="grid-empty">
			{@render empty({ filtered: gridFiltered, clear: clearHeaderFilters })}
		</div>
	{/if}
</div>

<style>
	/* Numbers: one face with fixed-width figures, so digits line up down a column. */
	:global(.ag-right-aligned-cell) {
		font-family: var(--font-mono);
		font-variant-numeric: tabular-nums;
	}
	/*
	 * The header's filter button lies over the cell instead of taking width, so a short header is as
	 * narrow as its values; it shows only while the header is hovered, focused or filtering.
	 */
	:global(.ag-header-cell .ag-header-cell-filter-button) {
		position: absolute;
		right: 4px;
		top: 50%;
		transform: translateY(-50%);
		opacity: 0;
		background: var(--card);
	}
	:global(.ag-header-cell.ag-right-aligned-header .ag-header-cell-filter-button) {
		right: auto;
		left: 4px;
	}
	:global(.ag-header-cell:hover .ag-header-cell-filter-button),
	:global(.ag-header-cell:focus-within .ag-header-cell-filter-button),
	:global(.ag-header-cell-filtered .ag-header-cell-filter-button) {
		opacity: 1;
	}
	:global(.ag-header-cell-filtered .ag-header-cell-filter-button) {
		color: var(--primary);
	}
	/* The selected row carries the streak on its leading edge. */
	:global(.ag-row-selected .ag-cell.ag-column-first) {
		box-shadow: inset 2px 0 0 var(--primary);
	}
	/* Cell tones for columns to use; listed before MME's own cell colours so those win. */
	:global(.ag-cell.ts-cell-muted) {
		color: var(--muted-foreground);
	}
	:global(.ag-cell.ts-cell-positive) {
		color: var(--positive);
	}
	:global(.ag-cell.ts-cell-negative) {
		color: var(--destructive);
	}
	:global(.ag-cell .ts-badge) {
		display: inline-flex;
		align-items: center;
		height: 18px;
		padding: 0 6px;
		border-radius: 9999px;
		background: var(--muted);
		color: var(--muted-foreground);
		font-size: 11px;
	}
	/* Row states use theme tokens only, so they follow dark and light. */
	:global(.ag-row.ts-row-muted .ag-cell) {
		color: var(--muted-foreground);
	}
	:global(.ag-row.ts-row-danger .ag-cell) {
		color: var(--destructive);
	}
	/* MME colours race stat ranges well below / above the average red / green. */
	:global(.ag-cell.ts-cell-below) {
		color: var(--destructive);
	}
	:global(.ag-cell.ts-cell-above) {
		color: var(--positive);
	}
	/* Monsters: calculated against this character or party, and rows that fail the filter. */
	:global(.ag-cell.ts-cell-calc) {
		color: var(--violet);
	}
	:global(.ag-cell.ts-cell-nomatch) {
		color: var(--muted-foreground);
	}
</style>
