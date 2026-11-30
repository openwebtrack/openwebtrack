import { env } from '$env/dynamic/private';
import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import db from '$lib/server/db';
import { searchConsoleConnection } from '$lib/server/db/schema';
import { decryptSecret, encryptSecret } from '$lib/server/revenue/crypto';
import { checkWebsiteAccess, getDayKey, isValidUUID } from '$lib/server/utils';
import { getEntitlementForUser } from '$lib/server/saas/entitlements';
import { MAX_DATE_RANGE_DAYS } from '$lib/utils/constants';
import type { SearchKeyword } from '$lib/search-keywords';

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const GOOGLE_API = 'https://www.googleapis.com/webmasters/v3';
export const CALLBACK_PATH = '/api/integrations/search-console/callback';
export const OAUTH_COOKIE = 'owt_search_console_oauth';
export const OAUTH_TTL = 600;

const pendingConnection = z.object({
	state: z.string(),
	verifier: z.string(),
	sessionId: z.string(),
	websiteId: z.string(),
	dateRange: z.string().max(40).optional(),
	expiresAt: z.number()
});

export class SearchConsoleError extends Error {
	constructor(public readonly kind: 'reconnect' | 'unavailable') {
		super(kind);
	}
}

export function getSearchConsoleConfig() {
	const integrationId = env.SEARCH_CONSOLE_GOOGLE_CLIENT_ID?.trim();
	const integrationSecret = env.SEARCH_CONSOLE_GOOGLE_CLIENT_SECRET?.trim();
	const clientId = integrationId || integrationSecret ? integrationId : env.AUTH_GOOGLE_CLIENT_ID?.trim();
	const clientSecret = integrationId || integrationSecret ? integrationSecret : env.AUTH_GOOGLE_CLIENT_SECRET?.trim();
	if (!clientId || !clientSecret || !env.ORIGIN) return null;
	return { clientId, clientSecret, redirectUri: new URL(CALLBACK_PATH, env.ORIGIN).href };
}

type GoogleConfig = NonNullable<ReturnType<typeof getSearchConsoleConfig>>;

export function searchConsolePath(websiteId: string, dateRange?: string | null) {
	const params = new URLSearchParams({ traffic: 'keywords' });
	if (dateRange && dateRange.length <= 40) params.set('dateRange', dateRange);
	return `/dashboard/${websiteId}?${params}`;
}

export async function requireSearchConsoleAccess({ locals }: RequestEvent, websiteId: string) {
	if (!isValidUUID(websiteId)) error(400, 'Invalid website ID');
	const { user, session } = locals;
	if (!user || !session) {
		redirect(303, `/auth?redirectTo=${encodeURIComponent(searchConsolePath(websiteId))}`);
	}
	if ((await getEntitlementForUser(user.id)).dashboardLocked) {
		redirect(303, '/account?tab=billing&reason=dashboard_locked');
	}
	const access = await checkWebsiteAccess(user.id, websiteId);
	if (!access) error(404, 'Website not found');
	return { user, session, site: access.site };
}

export function startSearchConsoleConnection(config: GoogleConfig, sessionId: string, websiteId: string, dateRange: string | null) {
	const state = randomBytes(32).toString('base64url');
	const verifier = randomBytes(32).toString('base64url');
	const challenge = createHash('sha256').update(verifier).digest('base64url');
	const cookie = encryptSecret(JSON.stringify({ state, verifier, sessionId, websiteId, dateRange: dateRange?.slice(0, 40), expiresAt: Date.now() + OAUTH_TTL * 1000 }));
	const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
	url.search = new URLSearchParams({
		client_id: config.clientId,
		redirect_uri: config.redirectUri,
		response_type: 'code',
		scope: SCOPE,
		access_type: 'offline',
		prompt: 'consent select_account',
		state,
		code_challenge: challenge,
		code_challenge_method: 'S256'
	}).toString();
	return { cookie, url };
}

export function readSearchConsoleConnection(cookie: string | undefined, state: string | null, sessionId: string | undefined) {
	if (!cookie || !state || !sessionId) return null;
	try {
		const pending = pendingConnection.parse(JSON.parse(decryptSecret(cookie)));
		return pending.state === state && pending.sessionId === sessionId && pending.expiresAt > Date.now() ? pending : null;
	} catch {
		return null;
	}
}

async function requestToken(config: GoogleConfig, grant: Record<string, string>) {
	const response = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		body: new URLSearchParams({ ...grant, client_id: config.clientId, client_secret: config.clientSecret }),
		redirect: 'error',
		signal: AbortSignal.timeout(10_000)
	});
	const token = (await response.json()) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
	if (!response.ok || !token.access_token) {
		throw new SearchConsoleError(token.error === 'invalid_grant' ? 'reconnect' : 'unavailable');
	}
	return { ...token, access_token: token.access_token };
}

export async function saveSearchConsoleConnection(config: GoogleConfig, userId: string, code: string, verifier: string) {
	const token = await requestToken(config, {
		grant_type: 'authorization_code',
		code,
		code_verifier: verifier,
		redirect_uri: config.redirectUri
	});
	if (!token.scope?.split(' ').includes(SCOPE) || !token.refresh_token) return false;

	const encryptedRefreshToken = encryptSecret(token.refresh_token);
	await db.insert(searchConsoleConnection).values({ userId, encryptedRefreshToken }).onConflictDoUpdate({ target: searchConsoleConnection.userId, set: { encryptedRefreshToken } });
	return true;
}

export async function getSearchConsoleAccessToken(config: GoogleConfig, encryptedRefreshToken: string) {
	let refreshToken: string;
	try {
		refreshToken = decryptSecret(encryptedRefreshToken);
	} catch {
		throw new SearchConsoleError('reconnect');
	}
	const token = await requestToken(config, { grant_type: 'refresh_token', refresh_token: refreshToken });
	return token.access_token;
}

async function googleRequest<T>(accessToken: string, path: string, body?: object): Promise<T> {
	const response = await fetch(GOOGLE_API + path, {
		method: body ? 'POST' : 'GET',
		headers: { Authorization: `Bearer ${accessToken}`, ...(body && { 'Content-Type': 'application/json' }) },
		body: body ? JSON.stringify(body) : undefined,
		redirect: 'error',
		signal: AbortSignal.timeout(10_000)
	});
	if (!response.ok) throw new SearchConsoleError(response.status === 401 ? 'reconnect' : 'unavailable');
	return response.json();
}

function propertyPriority(siteUrl: string, hostname: string): number {
	if (siteUrl.startsWith('sc-domain:')) {
		const domain = siteUrl.slice('sc-domain:'.length).toLowerCase();
		if (domain === hostname) return 0;
		if (domain.replace(/^www\./, '') === hostname.replace(/^www\./, '')) return 1;
		return hostname.endsWith(`.${domain}`) ? 6 : Infinity;
	}

	try {
		const prefix = new URL(siteUrl);
		if (!['http:', 'https:'].includes(prefix.protocol)) return Infinity;
		if (prefix.hostname.replace(/^www\./, '') !== hostname.replace(/^www\./, '')) return Infinity;
		const priority = prefix.pathname === '/' ? 2 : 4;
		return prefix.protocol === 'https:' ? priority : priority + 1;
	} catch {
		return Infinity;
	}
}

export async function listSearchConsoleProperties(accessToken: string, domain: string) {
	const hostname = new URL(`https://${domain}`).hostname;
	const { siteEntry = [] } = await googleRequest<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(accessToken, '/sites');
	return siteEntry
		.filter(({ permissionLevel }) => ['siteOwner', 'siteFullUser', 'siteRestrictedUser'].includes(permissionLevel))
		.map(({ siteUrl }) => ({ siteUrl, priority: propertyPriority(siteUrl, hostname) }))
		.filter(({ priority }) => Number.isFinite(priority))
		.sort((a, b) => a.priority - b.priority || a.siteUrl.localeCompare(b.siteUrl))
		.map(({ siteUrl }) => siteUrl);
}

const DAY_MS = 86_400_000;

function parseCalendarDay(value: string | null) {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
	const time = Date.parse(`${value}T00:00:00Z`);
	return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : null;
}

export async function getSearchConsoleKeywords(accessToken: string, property: string, startDate: string | null, endDate: string | null): Promise<SearchKeyword[]> {
	const today = Date.parse(getDayKey(new Date(), 'America/Los_Angeles'));
	const end = Math.min(parseCalendarDay(endDate) ?? today, today);
	const start = Math.max(parseCalendarDay(startDate) ?? end - 6 * DAY_MS, end - (MAX_DATE_RANGE_DAYS - 1) * DAY_MS);
	if (start > end) return [];

	type SearchRow = Omit<SearchKeyword, 'query' | 'previousClicks'> & { keys: [string] };
	const path = `/sites/${encodeURIComponent(property)}/searchAnalytics/query`;
	const getRows = async (from: number, to: number, expression?: string) => {
		const response = await googleRequest<{ rows?: SearchRow[] }>(accessToken, path, {
			startDate: new Date(from).toISOString().slice(0, 10),
			endDate: new Date(to).toISOString().slice(0, 10),
			type: 'web',
			dataState: 'final',
			dimensions: ['query'],
			rowLimit: 10,
			...(expression && { dimensionFilterGroups: [{ filters: [{ dimension: 'query', operator: 'includingRegex', expression }] }] })
		});
		return response.rows ?? [];
	};

	const rows = await getRows(start, end);
	if (!rows.length) return [];
	const terms = rows.map(({ keys }) => keys[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
	const expression = `^(?:${terms.join('|')})$`;
	const previous = new Map<string, number>();
	if (expression.length <= 4096) {
		const previousRows = await getRows(start - (end - start + DAY_MS), start - DAY_MS, expression).catch(() => []);
		for (const { keys, clicks } of previousRows) previous.set(keys[0], clicks);
	}
	return rows.map(({ keys, ...metrics }) => ({ ...metrics, query: keys[0], previousClicks: previous.get(keys[0]) ?? null }));
}

export async function getSearchConsoleConnection(userId: string) {
	const [connection] = await db.select().from(searchConsoleConnection).where(eq(searchConsoleConnection.userId, userId));
	return connection;
}
