import { error, json } from '@sveltejs/kit';
import { and, eq, gte, lt } from 'drizzle-orm';
import { z } from 'zod';
import db from '$lib/server/db';
import { proxyCrawlerConnection, proxyCrawlerHour } from '$lib/server/db/schema';
import { buildCrawlerReport, DAY, HOUR } from '$lib/server/crawler-report';
import { getEntitlementForUser } from '$lib/server/saas/entitlements';
import { checkWebsiteAccess, isValidUUID } from '$lib/server/utils';
import type { RequestHandler } from './$types';

const querySchema = z.object({
	start: z.iso.datetime().optional(),
	end: z.iso.datetime().optional()
});

export const GET: RequestHandler = async ({ locals, params, url }) => {
	if (!locals.user) error(401, 'Unauthorized');
	if (!isValidUUID(params.id)) error(400, 'Invalid website ID');
	const access = await checkWebsiteAccess(locals.user.id, params.id);
	if (!access) error(404, 'Website not found');
	if ((await getEntitlementForUser(locals.user.id)).dashboardLocked) error(403, 'Dashboard access is restricted');

	const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
	if (!parsed.success) error(400, 'Invalid crawler report range');
	const now = Date.now();
	const end = Math.min(now, parsed.data.end ? Date.parse(parsed.data.end) : now);
	const requestedStart = parsed.data.start ? Date.parse(parsed.data.start) : end - 7 * DAY;
	if (requestedStart >= end) error(400, 'The report start must be before its end');
	const start = Math.max(requestedStart, end - 31 * DAY);
	const headers = { 'cache-control': 'private, no-store' };

	const [proxy] = await db.select({ websiteId: proxyCrawlerConnection.websiteId }).from(proxyCrawlerConnection).where(eq(proxyCrawlerConnection.websiteId, params.id));
	if (!proxy) return json({ sources: [], report: null, issue: null }, { headers });
	const sources = ['proxy'];

	try {
		const bucketStart = Math.floor(start / HOUR) * HOUR;
		const rows = await db
			.select()
			.from(proxyCrawlerHour)
			.where(and(eq(proxyCrawlerHour.websiteId, params.id), gte(proxyCrawlerHour.hour, new Date(bucketStart)), lt(proxyCrawlerHour.hour, new Date(end))));
		const report = buildCrawlerReport(
			{ start: bucketStart, end, limited: start > requestedStart },
			rows.map((row) => ({
				provider: row.provider,
				category: row.category,
				time: row.hour.getTime(),
				count: row.requests
			}))
		);
		return json({ sources, report, issue: null }, { headers });
	} catch {
		return json({ sources, report: null, issue: 'Crawler analytics could not be loaded. Try again.' }, { headers });
	}
};
