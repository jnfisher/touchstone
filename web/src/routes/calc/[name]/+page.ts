import { redirect } from '@sveltejs/kit';
import { legacyCalcPath } from '$lib/tools';
import type { PageLoad } from './$types';

// An old /calc/<name> link keeps whatever query it carried.
export const load: PageLoad = ({ params, url }) => {
	redirect(307, legacyCalcPath(params.name) + url.search);
};
