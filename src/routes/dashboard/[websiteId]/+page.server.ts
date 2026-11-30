import { redirect, error, fail } from '@sveltejs/kit';
import { website, teamMember, searchConsoleConnection, searchConsoleProperty } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import type { Actions, PageServerLoad } from './$types';
import { eq, and, getTableColumns, inArray } from 'drizzle-orm';
import db from '$lib/server/db';
import { isValidUUID } from '$lib/server/utils';
import {
	CALLBACK_PATH,
	getSearchConsoleAccessToken,
	getSearchConsoleConfig,
	getSearchConsoleConnection,
	listSearchConsoleProperties,
	OAUTH_COOKIE,
	OAUTH_TTL,
	requireSearchConsoleAccess,
	SearchConsoleError,
	searchConsolePath,
	startSearchConsoleConnection
} from '$lib/server/search-console';

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) {
		redirect(302, '/auth?redirectTo=/dashboard/' + params.websiteId);
	}

	if (!isValidUUID(params.websiteId)) {
		throw error(400, 'Invalid website ID');
	}

	const result = await db
		.select({
			...getTableColumns(website),
			ownerName: user.name,
			ownerEmail: user.email
		})
		.from(website)
		.leftJoin(user, eq(website.userId, user.id))
		.where(eq(website.id, params.websiteId))
		.limit(1);

	const site = result[0];

	if (!site) {
		throw error(404, 'Website not found');
	}

	const isOwner = site.userId === locals.user.id;

	if (!isOwner) {
		const [membership] = await db
			.select()
			.from(teamMember)
			.where(and(eq(teamMember.websiteId, params.websiteId), eq(teamMember.userId, locals.user.id)))
			.limit(1);

		if (!membership) {
			throw error(403, 'Forbidden');
		}
	}

	const ownedWebsites = await db.select().from(website).where(eq(website.userId, locals.user.id));
	const ownedWebsiteIds = new Set(ownedWebsites.map((w) => w.id));
	const memberships = await db.select({ websiteId: teamMember.websiteId }).from(teamMember).where(eq(teamMember.userId, locals.user.id));
	const sharedWebsiteIds = memberships.map((m) => m.websiteId);

	let sharedWebsites: (typeof website.$inferSelect)[] = [];
	if (sharedWebsiteIds.length > 0) {
		sharedWebsites = await db.select().from(website).where(inArray(website.id, sharedWebsiteIds));
	}

	const allWebsites = [...ownedWebsites.map((w) => ({ ...w, isOwner: true })), ...sharedWebsites.map((w) => ({ ...w, isOwner: false }))];

	return {
		user: locals.user,
		website: {
			...site,
			owner: site.ownerName ? { name: site.ownerName, email: site.ownerEmail } : undefined
		},
		isOwner,
		websites: allWebsites
	};
};

export const actions: Actions = {
	connectGoogle: async (event) => {
		const { user, session, site } = await requireSearchConsoleAccess(event, event.params.websiteId);
		const config = getSearchConsoleConfig();
		if (!config) return fail(503, { message: 'Google Search Console is not configured.' });

		const { cookie, url } = startSearchConsoleConnection(config, session.id, site.id, event.url.searchParams.get('dateRange'));
		event.cookies.set(OAUTH_COOKIE, cookie, {
			path: CALLBACK_PATH,
			httpOnly: true,
			sameSite: 'lax',
			secure: config.redirectUri.startsWith('https:'),
			maxAge: OAUTH_TTL
		});
		redirect(303, url);
	},
	disconnectGoogle: async (event) => {
		const { user, site } = await requireSearchConsoleAccess(event, event.params.websiteId);
		event.cookies.delete(OAUTH_COOKIE, { path: CALLBACK_PATH });
		await db.delete(searchConsoleConnection).where(eq(searchConsoleConnection.userId, user.id));
		redirect(303, searchConsolePath(site.id, event.url.searchParams.get('dateRange')));
	},
	selectGoogleProperty: async (event) => {
		const { user, site } = await requireSearchConsoleAccess(event, event.params.websiteId);
		const config = getSearchConsoleConfig();
		if (!config) return fail(503, { message: 'Google Search Console is not configured.' });
		const data = await event.request.formData();
		const siteUrl = data.get('property');
		if (typeof siteUrl !== 'string' || !siteUrl) return fail(400, { message: 'Choose a Search Console property.' });

		const connection = await getSearchConsoleConnection(user.id);
		if (!connection) return fail(409, { message: 'Connect Google Search Console to choose a property.' });
		try {
			const accessToken = await getSearchConsoleAccessToken(config, connection.encryptedRefreshToken);
			const properties = await listSearchConsoleProperties(accessToken, site.domain);
			if (!properties.includes(siteUrl)) return fail(400, { message: 'This Search Console property is unavailable for this website.' });
		} catch (cause) {
			const reconnect = cause instanceof SearchConsoleError && cause.kind === 'reconnect';
			return fail(502, { message: reconnect ? 'Reconnect Google Search Console and try again.' : 'Could not check Search Console properties. Try again.' });
		}

		const saved = await db.transaction(async (tx) => {
			const [current] = await tx.select().from(searchConsoleConnection).where(eq(searchConsoleConnection.userId, user.id)).for('update');
			if (current?.encryptedRefreshToken !== connection.encryptedRefreshToken) return false;
			await tx
				.insert(searchConsoleProperty)
				.values({ userId: user.id, websiteId: site.id, siteUrl })
				.onConflictDoUpdate({ target: [searchConsoleProperty.userId, searchConsoleProperty.websiteId], set: { siteUrl } });
			return true;
		});
		if (!saved) return fail(409, { message: 'Your Google connection changed. Try again.' });
		redirect(303, searchConsolePath(site.id, event.url.searchParams.get('dateRange')));
	}
};
