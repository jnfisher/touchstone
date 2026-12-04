import { redirect } from '@sveltejs/kit';
import { listPath } from '$lib/recordurl';
import type { PageLoad } from './$types';

// A chest or a boss has no page of its own: its address opens the list on that row.
export const load: PageLoad = ({ params }) => {
	if (params.section === 'chests' || params.section === 'bosses') redirect(307, listPath(params.section, params.id));
};
