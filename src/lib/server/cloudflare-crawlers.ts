import { z } from 'zod';
import { classifyCrawler, crawlerAgents, crawlerSources } from '$lib/crawler-analytics';
import { buildCrawlerReport, DAY, websiteHostname, websiteHostnames } from './crawler-report';

const API = 'https://api.cloudflare.com/client/v4';
const analyticsAccessError = 'Cloudflare denied access to Analytics. Under Specified Domains, grant Analytics Read as well as Zone Read for this domain.';
const cloudflareErrors = z.object({ errors: z.array(z.object({ message: z.string() })).nullish() });
const limitsSchema = z.object({
	enabled: z.boolean(),
	maxDuration: z.number().int().positive(),
	notOlderThan: z.number().int().positive(),
	maxPageSize: z.number().int().positive()
});

export class CloudflareCrawlerError extends Error {}

type Connection = { zoneId: string; zoneName: string; apiToken: string };

async function requestCloudflare(apiToken: string, path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
	let response: Response;
	try {
		const timeout = AbortSignal.timeout(8_000);
		response = await fetch(API + path, {
			method: body ? 'POST' : 'GET',
			headers: { Authorization: `Bearer ${apiToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
			body: body ? JSON.stringify(body) : undefined,
			redirect: 'error',
			signal: signal ? AbortSignal.any([signal, timeout]) : timeout
		});
	} catch {
		throw new CloudflareCrawlerError('Cloudflare did not respond. Try again.');
	}
	if (response.status === 429) throw new CloudflareCrawlerError('Cloudflare rate limited the request. Try again in a few minutes.');
	const payload: unknown = await response.json().catch(() => null);
	if (path === '/graphql') {
		const messages = cloudflareErrors.safeParse(payload).data?.errors?.map(({ message }) => message) ?? [];
		if (messages.some((message) => /does not have access to the (path|field)/i.test(message))) {
			throw new CloudflareCrawlerError('Cloudflare does not expose the HTTP request analytics needed for this zone.');
		}
		if (response.status === 401 || response.status === 403 || messages.some((message) => /not authorized|unauthorized|permission denied|forbidden/i.test(message))) {
			throw new CloudflareCrawlerError(analyticsAccessError);
		}
		if (messages.length) {
			const ray = response.headers.get('cf-ray');
			const reference = ray && /^[a-z0-9-]{1,48}$/i.test(ray) ? ` Cloudflare reference: ${ray}.` : '';
			throw new CloudflareCrawlerError(`Cloudflare rejected the Analytics query.${reference} Try again or use ${crawlerSources.proxy}.`);
		}
	}
	if (response.status === 401 || response.status === 403) throw new CloudflareCrawlerError('Cloudflare denied access. Check the zone ID and token permissions.');
	if (!response.ok) throw new CloudflareCrawlerError('Cloudflare could not complete the request.');
	return payload;
}

async function queryZone(connection: Pick<Connection, 'apiToken' | 'zoneId'>, query: string, variables: Record<string, unknown> = {}, signal?: AbortSignal) {
	const raw = await requestCloudflare(connection.apiToken, '/graphql', { query, variables: { zoneTag: connection.zoneId, ...variables } }, signal);
	const result = z
		.object({
			data: z
				.object({ viewer: z.object({ zones: z.array(z.unknown()).nullable() }).nullable() })
				.nullable()
				.optional()
		})
		.safeParse(raw);
	if (!result.success || !result.data.data?.viewer) {
		throw new CloudflareCrawlerError('Cloudflare returned an invalid Analytics response. Try again.');
	}
	if (!result.data.data.viewer.zones?.[0]) {
		throw new CloudflareCrawlerError(analyticsAccessError);
	}
	return result.data.data.viewer.zones[0];
}

async function getLimits(connection: Pick<Connection, 'apiToken' | 'zoneId'>, signal?: AbortSignal) {
	const zone = await queryZone(
		connection,
		`query CrawlerLimits($zoneTag: string!) {
		viewer { zones(filter: { zoneTag: $zoneTag }) {
			settings { httpRequestsAdaptiveGroups { enabled maxDuration notOlderThan maxPageSize } }
		} }
	}`,
		{},
		signal
	);
	const parsed = z.object({ settings: z.object({ httpRequestsAdaptiveGroups: limitsSchema }) }).safeParse(zone);
	if (!parsed.success || !parsed.data.settings.httpRequestsAdaptiveGroups.enabled) {
		throw new CloudflareCrawlerError('HTTP request analytics is unavailable for this Cloudflare zone.');
	}
	return parsed.data.settings.httpRequestsAdaptiveGroups;
}

export async function connectCloudflareCrawlers(zoneId: string, apiToken: string, domain: string) {
	const raw = await requestCloudflare(apiToken, `/zones/${encodeURIComponent(zoneId)}`);
	const zone = z.object({ success: z.literal(true), result: z.object({ name: z.string().min(1) }) }).safeParse(raw);
	if (!zone.success) throw new CloudflareCrawlerError('Cloudflare could not verify the zone. Check the zone ID and token permissions.');
	const zoneName = zone.data.result.name.toLowerCase();
	cloudflareHostnames(domain, zoneName);
	const connection = { zoneId, zoneName, apiToken };
	await getCloudflareCrawlerReport(connection, domain, Date.now() - 3_600_000, Date.now());
	return zoneName;
}

function cloudflareHostnames(domain: string, zoneName: string) {
	const hostname = websiteHostname(domain);
	if (hostname === zoneName || hostname === `www.${zoneName}`) return websiteHostnames(zoneName);
	if (hostname.endsWith(`.${zoneName}`)) return [hostname];
	throw new CloudflareCrawlerError('This Cloudflare zone does not contain the website domain.');
}

const agentFilters = [...crawlerAgents.map(({ agent }) => agent), 'Bingbot'].map((agent) => `{ userAgent_like: ${JSON.stringify(`%${agent}%`)} }`).join(', ');

const rowsSchema = z.object({
	requests: z.array(
		z.object({
			count: z.number().nonnegative(),
			avg: z.object({ sampleInterval: z.number() }),
			dimensions: z.object({ datetimeHour: z.string(), userAgent: z.string() })
		})
	)
});

export async function getCloudflareCrawlerReport(connection: Connection, domain: string, requestedStart: number, requestedEnd: number, signal?: AbortSignal) {
	const hostFilters = cloudflareHostnames(domain, connection.zoneName)
		.map((host) => `{ clientRequestHTTPHost: ${JSON.stringify(host)} }`)
		.join(', ');
	const timeout = AbortSignal.timeout(20_000);
	const reportSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
	const limits = await getLimits(connection, reportSignal);
	// Leave room for network latency at Cloudflare's moving retention boundary.
	const end = Math.min(requestedEnd, Date.now());
	const step = Math.min(limits.maxDuration * 1_000, 7 * DAY);
	const start = Math.max(requestedStart, Date.now() - limits.notOlderThan * 1_000 + 60_000, end - 32 * step);
	const limit = Math.min(limits.maxPageSize, 5_000);
	const query = `query CrawlerRequests($zoneTag: string!, $start: Time!, $end: Time!) {
		viewer { zones(filter: { zoneTag: $zoneTag }) {
			requests: httpRequestsAdaptiveGroups(limit: ${limit}, orderBy: [count_DESC], filter: {
				datetime_geq: $start, datetime_lt: $end, requestSource: "eyeball",
				AND: [{ OR: [${hostFilters}] }, { OR: [${agentFilters}] }]
			}) {
				count
				avg { sampleInterval }
				dimensions { datetimeHour userAgent }
			}
		} }
	}`;
	let limited = start > requestedStart;
	const windows: { start: string; end: string }[] = [];
	for (let cursor = start; cursor < end; cursor += step) {
		windows.push({ start: new Date(cursor).toISOString(), end: new Date(Math.min(end, cursor + step)).toISOString() });
	}
	const rows: z.infer<typeof rowsSchema>['requests'] = [];
	for (let index = 0; index < windows.length; index += 4) {
		const results = await Promise.all(
			windows.slice(index, index + 4).map(async (window) => {
				const result = rowsSchema.safeParse(await queryZone(connection, query, window, reportSignal));
				if (!result.success) throw new CloudflareCrawlerError('Cloudflare returned incomplete HTTP request analytics.');
				return result.data.requests;
			})
		);
		for (const result of results) {
			if (result.length === limit) limited = true;
			rows.push(...result);
		}
	}
	const observations = rows.flatMap(({ count, dimensions }) => {
		const crawler = classifyCrawler(dimensions.userAgent);
		return crawler ? [{ ...crawler, time: Date.parse(dimensions.datetimeHour), count }] : [];
	});
	return buildCrawlerReport('cloudflare', { start: Math.min(start, end), end, limited, estimated: rows.some(({ avg }) => avg.sampleInterval > 1) }, observations);
}
