import { createHash, randomBytes } from 'node:crypto';
import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { CloudflareCrawlerError, connectCloudflareCrawlers } from '$lib/server/cloudflare-crawlers';
import db from '$lib/server/db';
import { cloudflareCrawlerConnection, proxyCrawlerConnection } from '$lib/server/db/schema';
import { encryptSecret } from '$lib/server/revenue/crypto';
import { getEntitlementForUser } from '$lib/server/saas/entitlements';
import { checkWebsiteAccess, isValidUUID } from '$lib/server/utils';
import type { Actions, PageServerLoad } from './$types';

async function requireOwner({ locals, params, url }: RequestEvent) {
	if (!locals.user) redirect(303, `/auth?redirectTo=${encodeURIComponent(url.pathname)}`);
	if (!isValidUUID(params.websiteId)) error(400, 'Invalid website ID');
	const access = await checkWebsiteAccess(locals.user.id, params.websiteId);
	if (!access) error(404, 'Website not found');
	if (!access.isOwner) error(403, 'Only the website owner can manage crawler sources.');
	if ((await getEntitlementForUser(locals.user.id)).dashboardLocked) redirect(303, '/account?tab=billing&reason=dashboard_locked');
	return access.site;
}

export const load: PageServerLoad = async ({ params, parent, setHeaders }) => {
	await parent();
	setHeaders({ 'cache-control': 'private, no-store' });
	const [[cloudflare], [proxy]] = await Promise.all([
		db
			.select({ zoneId: cloudflareCrawlerConnection.zoneId, zoneName: cloudflareCrawlerConnection.zoneName })
			.from(cloudflareCrawlerConnection)
			.where(eq(cloudflareCrawlerConnection.websiteId, params.websiteId)),
		db.select({ websiteId: proxyCrawlerConnection.websiteId }).from(proxyCrawlerConnection).where(eq(proxyCrawlerConnection.websiteId, params.websiteId))
	]);
	return { cloudflare: cloudflare ?? null, proxyEnabled: !!proxy };
};

const credentials = z.object({
	zoneId: z
		.string()
		.trim()
		.regex(/^[a-f0-9]{32}$/i),
	apiToken: z
		.string()
		.trim()
		.regex(/^[A-Za-z0-9_-]{20,256}$/)
});

export const actions = {
	connect: async (event) => {
		const site = await requireOwner(event);
		const parsed = credentials.safeParse(Object.fromEntries(await event.request.formData()));
		if (!parsed.success) return fail(400, { cloudflareError: 'Enter a valid Cloudflare Zone ID and API token.' });
		const { zoneId, apiToken } = parsed.data;
		try {
			const zoneName = await connectCloudflareCrawlers(zoneId, apiToken, site.domain);
			const settings = { zoneId, zoneName, encryptedApiToken: encryptSecret(apiToken) };
			await db
				.insert(cloudflareCrawlerConnection)
				.values({ websiteId: site.id, ...settings })
				.onConflictDoUpdate({ target: cloudflareCrawlerConnection.websiteId, set: settings });
			return { cloudflareSaved: true };
		} catch (cause) {
			return fail(502, { cloudflareError: cause instanceof CloudflareCrawlerError ? cause.message : 'Could not save the Cloudflare connection.' });
		}
	},
	disconnect: async (event) => {
		const site = await requireOwner(event);
		await db.delete(cloudflareCrawlerConnection).where(eq(cloudflareCrawlerConnection.websiteId, site.id));
		redirect(303, event.url.pathname);
	},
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
