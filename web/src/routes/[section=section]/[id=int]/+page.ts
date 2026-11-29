import { redirect } from '@sveltejs/kit';
import { listPath } from '$lib/recordurl';
import type { PageLoad } from './$types';

// A chest has no page of its own: its address opens the list on that row.
export const load: PageLoad = ({ params }) => {
	if (params.section === 'chests') redirect(307, listPath('chests', params.id));
};
