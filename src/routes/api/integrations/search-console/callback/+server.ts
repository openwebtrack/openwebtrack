import { error, redirect } from '@sveltejs/kit';
import {
	CALLBACK_PATH,
	getSearchConsoleConfig,
	OAUTH_COOKIE,
	readSearchConsoleConnection,
	requireSearchConsoleAccess,
	saveSearchConsoleConnection,
	searchConsolePath
} from '$lib/server/search-console';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const { cookies, locals, setHeaders, url } = event;
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
	const pending = readSearchConsoleConnection(cookies.get(OAUTH_COOKIE), url.searchParams.get('state'), locals.session?.id);
	if (!pending) error(400, 'This connection request expired or is invalid. Open the Keywords tab and try again.');
	cookies.delete(OAUTH_COOKIE, { path: CALLBACK_PATH });

	const { user } = await requireSearchConsoleAccess(event, pending.websiteId);
	const returnPath = searchConsolePath(pending.websiteId, pending.dateRange);
	const config = getSearchConsoleConfig();
	const code = url.searchParams.get('code');
	const oauthError = url.searchParams.get('error');
	if (oauthError === 'access_denied') redirect(303, `${returnPath}&connection=cancelled`);
	if (!config || !code || oauthError) redirect(303, `${returnPath}&connection=failed`);

	let connected: boolean;
	try {
		connected = await saveSearchConsoleConnection(config, user.id, code, pending.verifier);
	} catch {
		redirect(303, `${returnPath}&connection=failed`);
	}
	redirect(303, connected ? returnPath : `${returnPath}&connection=permission`);
};
