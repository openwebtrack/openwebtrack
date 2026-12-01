import { createHash, randomBytes } from 'node:crypto';
import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import db from '$lib/server/db';
import { proxyCrawlerConnection } from '$lib/server/db/schema';
import { getEntitlementForUser } from '$lib/server/saas/entitlements';
import { checkWebsiteAccess, isValidUUID } from '$lib/server/utils';
import type { Actions, PageServerLoad } from './$types';

async function requireOwner({ locals, params, url }: RequestEvent) {
	if (!locals.user) redirect(303, `/auth?redirectTo=${encodeURIComponent(url.pathname)}`);
	if (!isValidUUID(params.websiteId)) error(400, 'Invalid website ID');
	const access = await checkWebsiteAccess(locals.user.id, params.websiteId);
	if (!access) error(404, 'Website not found');
	if (!access.isOwner) error(403, 'Only the website owner can manage crawler tracking.');
	if ((await getEntitlementForUser(locals.user.id)).dashboardLocked) redirect(303, '/account?tab=billing&reason=dashboard_locked');
	return access.site;
}

export const load: PageServerLoad = async ({ params, parent, setHeaders }) => {
	await parent();
	setHeaders({ 'cache-control': 'private, no-store' });
	const [proxy] = await db.select({ websiteId: proxyCrawlerConnection.websiteId }).from(proxyCrawlerConnection).where(eq(proxyCrawlerConnection.websiteId, params.websiteId));
	return { proxyEnabled: !!proxy };
};

export const actions = {
	createToken: async (event) => {
		const site = await requireOwner(event);
		const proxyToken = 'owt_crawler_' + randomBytes(32).toString('hex');
		const tokenHash = createHash('sha256').update(proxyToken).digest('hex');
		await db.insert(proxyCrawlerConnection).values({ websiteId: site.id, tokenHash }).onConflictDoUpdate({ target: proxyCrawlerConnection.websiteId, set: { tokenHash } });
		return { proxyToken };
	},
	revokeToken: async (event) => {
		const site = await requireOwner(event);
		await db.delete(proxyCrawlerConnection).where(eq(proxyCrawlerConnection.websiteId, site.id));
		redirect(303, event.url.pathname);
	}
} satisfies Actions;
