import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { KeywordReport } from '$lib/search-keywords';
import db from '$lib/server/db';
import { searchConsoleProperty } from '$lib/server/db/schema';
import {
	getSearchConsoleAccessToken,
	getSearchConsoleConfig,
	getSearchConsoleConnection,
	getSearchConsoleKeywords,
	listSearchConsoleProperties,
	requireSearchConsoleAccess,
	SearchConsoleError
} from '$lib/server/search-console';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const { user, site } = await requireSearchConsoleAccess(event, event.params.id);
	const { searchParams } = event.url;
	const report: KeywordReport = { status: 'disabled', properties: [], property: null, keywords: [] };
	const respond = () => json(report, { headers: { 'cache-control': 'private, no-store' } });

	const config = getSearchConsoleConfig();
	if (!config) return respond();
	const connection = await getSearchConsoleConnection(user.id);
	if (!connection) {
		report.status = 'disconnected';
		return respond();
	}

	try {
		const accessToken = await getSearchConsoleAccessToken(config, connection.encryptedRefreshToken);
		const [properties, [saved]] = await Promise.all([
			listSearchConsoleProperties(accessToken, site.domain),
			db
				.select({ siteUrl: searchConsoleProperty.siteUrl })
				.from(searchConsoleProperty)
				.where(and(eq(searchConsoleProperty.userId, user.id), eq(searchConsoleProperty.websiteId, site.id)))
		]);
		report.properties = properties;
		report.property = saved && properties.includes(saved.siteUrl) ? saved.siteUrl : (properties[0] ?? null);
		if (report.property) {
			report.keywords = await getSearchConsoleKeywords(accessToken, report.property, searchParams.get('start'), searchParams.get('end'));
		}
		report.status = 'ready';
	} catch (cause) {
		report.status = cause instanceof SearchConsoleError ? cause.kind : 'unavailable';
	}
	return respond();
};
