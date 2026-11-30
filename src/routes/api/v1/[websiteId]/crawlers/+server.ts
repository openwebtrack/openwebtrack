import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { classifyCrawler } from '$lib/crawler-analytics';
import { HOUR, websiteHostnames } from '$lib/server/crawler-report';
import db from '$lib/server/db';
import { proxyCrawlerConnection, proxyCrawlerHour, website } from '$lib/server/db/schema';
import { isValidUUID } from '$lib/server/utils';
import type { RequestHandler } from './$types';

const eventSchema = z.object({
	url: z.url({ protocol: /^https?$/ }).max(2_048),
	userAgent: z.string().min(1).max(1_024)
});

export const POST: RequestHandler = async ({ params, request }) => {
	if (!isValidUUID(params.websiteId)) error(400, 'Invalid website ID');
	const token = request.headers.get('authorization')?.match(/^Bearer (owt_crawler_[a-f0-9]{64})$/i)?.[1];
	if (!token) error(401, 'Missing crawler token');
	const tokenHash = createHash('sha256').update(token).digest('hex');
	const event = eventSchema.safeParse(await request.json().catch(() => null));
	if (!event.success) error(400, 'Send a valid public URL and User-Agent');
	const hostname = new URL(event.data.url).hostname.toLowerCase().replace(/\.$/, '');
	const crawler = classifyCrawler(event.data.userAgent);

	await db.transaction(async (tx) => {
		const [connection] = await tx
			.select({ domain: website.domain })
			.from(proxyCrawlerConnection)
			.innerJoin(website, eq(website.id, proxyCrawlerConnection.websiteId))
			.where(and(eq(proxyCrawlerConnection.websiteId, params.websiteId), eq(proxyCrawlerConnection.tokenHash, tokenHash)))
			.for('share', { of: proxyCrawlerConnection });
		if (!connection) error(401, 'Invalid crawler token');
		if (!websiteHostnames(connection.domain).includes(hostname)) error(400, 'The request URL must belong to this website');
		if (!crawler) return;

		const now = new Date();
		const hour = new Date(Math.floor(now.getTime() / HOUR) * HOUR);
		await tx
			.insert(proxyCrawlerHour)
			.values({
				websiteId: params.websiteId,
				hour,
				provider: crawler.provider,
				category: crawler.category,
				requests: 1
			})
			.onConflictDoUpdate({
				target: [proxyCrawlerHour.websiteId, proxyCrawlerHour.hour, proxyCrawlerHour.provider, proxyCrawlerHour.category],
				set: { requests: sql`${proxyCrawlerHour.requests} + 1` }
			});
	});

	return new Response(null, { status: 204 });
};
