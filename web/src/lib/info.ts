// The data-version box (MME's `LoadInfo` fills `lblDatVer` and the "Database Version (Created ...)" frame
// from the info table). Shown in the top bar's status control.
import type { Info } from './api';

export interface InfoLine {
	label: string;
	value: string;
}

/** `lblDatVer`: the dat file version ("v1.11l" is shown as "v1.11L"), led by the custom label of a custom database. */
export function versionLabel(v: Info['version']): string {
	const base = v.dat_file_version.toLowerCase() === 'v1.11l' ? 'v1.11L' : v.dat_file_version;
	// a stock database leaves Custom empty (MME stores Chr(0))
	const custom = v.custom.replace(/\0/g, '').trim();
	return custom ? `${custom} - ${base}` : base;
}

export function infoLines(info: Info): InfoLine[] {
	const lines: InfoLine[] = [
		{ label: 'Database version', value: versionLabel(info.version) },
		{ label: 'Created', value: [info.version.date, info.version.time].filter(Boolean).join(' ') },
		{ label: 'NMR version', value: info.version.nmr_version },
		{ label: 'Source', value: info.source.path ? `${info.source.kind}: ${info.source.path}` : info.source.kind }
	];
	for (const [name, n] of Object.entries(info.counts).sort(([a], [b]) => a.localeCompare(b))) {
		lines.push({ label: name, value: n.toLocaleString('en-US') });
	}
	return lines.filter((l) => l.value !== '');
}

// ---------- the rules profile (stock or Quicksilver) ----------

/** The server left the profile out (an older build) or says stock: nothing Quicksilver to show. */
export function isQuicksilver(info: Info | undefined): boolean {
	return info?.profile?.name === 'quicksilver';
}

/** The status control's text, kept short for the top bar: "QS 1.20.0", or "Stock" with the content version when there is one. */
export function profileBadge(info: Info): string {
	const p = info.profile;
	const name = p?.name === 'quicksilver' ? 'QS' : 'Stock';
	return p?.content_version ? `${name} ${p.content_version}` : name;
}

/** The line under it in the control's popover: what the short text means, and the balance overrides from `touchstone.toml` if any. */
export function profileBadgeTitle(info: Info): string {
	const p = info.profile;
	if (p?.name !== 'quicksilver') return 'Stock MajorMUD rules';
	const name = p.content_version ? `Quicksilver ${p.content_version}` : 'Quicksilver';
	const o = p.balance_overrides;
	return o.length
		? `${name} rules. Balance overrides from touchstone.toml: ${o.join(', ')}`
		: `${name} rules, balance as shipped`;
}

/** The popover's "Rules profile" rows. */
export function profileLines(info: Info): InfoLine[] {
	const p = info.profile;
	if (!p) return [];
	return [
		{ label: 'Profile', value: p.name === 'quicksilver' ? 'Quicksilver' : 'Stock' },
		{ label: 'Setting', value: p.setting },
		{ label: 'Content version', value: p.content_version ?? 'none' },
		{ label: 'Balance overrides', value: p.balance_overrides.length ? p.balance_overrides.join(', ') : 'none' }
	];
}

// ---------- the top bar's status control ----------

export type StatusState = 'loading' | 'ok' | 'reloading' | 'error';

/** What the status control's dot says. A failed poll does not count while the last good read is still shown. */
export function statusState(s: {
	info: Info | undefined;
	error: string | undefined;
	reloading: boolean;
	reloadError: string | undefined;
}): StatusState {
	if (s.reloading) return 'reloading';
	if (!s.info) return s.error ? 'error' : 'loading';
	return s.reloadError ? 'error' : 'ok';
}

/** The control's text: the rules profile once the server has answered. */
export function statusLabel(info: Info | undefined, state: StatusState): string {
	if (info) return profileBadge(info);
	return state === 'error' ? 'No data' : 'Connecting...';
}

/** Where the data comes from, in words: a running game's database or a file. */
export function sourceLabel(info: Info): string {
	return info.source.kind === 'silvermere' ? 'Live realm' : 'Database file';
}
