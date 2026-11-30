import { pgTable, integer, text, timestamp, jsonb, index, uuid, boolean, primaryKey } from 'drizzle-orm/pg-core';
import { user } from './auth.schema';
import type { CrawlerCategory, CrawlerProvider } from '$lib/crawler-analytics';

export const website = pgTable(
	'website',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		domain: text('domain').notNull().unique(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		timezone: text('timezone').notNull().default('UTC'),
		currency: text('currency').notNull().default('USD'),
		excludedIps: jsonb('excluded_ips').$type<string[]>().default([]).notNull(),
		excludedPaths: jsonb('excluded_paths').$type<string[]>().default([]).notNull(),
		excludedCountries: jsonb('excluded_countries').$type<string[]>().default([]).notNull(),
		/** Additional domains (besides the primary `domain`) that send traffic to this website. */
		extraDomains: jsonb('extra_domains').$type<string[]>().default([]).notNull(),
		notifications: jsonb('notifications')
			.$type<{
				trafficSpike: { enabled: boolean; threshold: number; windowSeconds: number };
				weeklySummary: { enabled: boolean };
			}>()
			.default({
				trafficSpike: { enabled: false, threshold: 100, windowSeconds: 60 },
				weeklySummary: { enabled: false }
			})
			.notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('website_userId_idx').on(table.userId), index('website_domain_idx').on(table.domain)]
);

/** AI-generated insights for websites. */
export const insights = pgTable(
	'insights',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		startDate: text('start_date').notNull(),
		endDate: text('end_date').notNull(),
		data: jsonb('data').notNull(),
		expiresAt: timestamp('expires_at').notNull(),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('insights_websiteId_idx').on(table.websiteId), index('insights_lookup_idx').on(table.websiteId, table.startDate, table.endDate)]
);

export const teamMember = pgTable(
	'team_member',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('teamMember_websiteId_idx').on(table.websiteId), index('teamMember_userId_idx').on(table.userId), index('teamMember_website_user_idx').on(table.websiteId, table.userId)]
);

export const searchConsoleConnection = pgTable('search_console_connection', {
	userId: text('user_id')
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	encryptedRefreshToken: text('encrypted_refresh_token').notNull()
});

export const searchConsoleProperty = pgTable(
	'search_console_property',
	{
		userId: text('user_id')
			.notNull()
			.references(() => searchConsoleConnection.userId, { onDelete: 'cascade' }),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		siteUrl: text('site_url').notNull()
	},
	(table) => [primaryKey({ columns: [table.userId, table.websiteId] }), index('search_console_property_website_idx').on(table.websiteId)]
);

export const cloudflareCrawlerConnection = pgTable('cloudflare_crawler_connection', {
	websiteId: uuid('website_id')
		.primaryKey()
		.references(() => website.id, { onDelete: 'cascade' }),
	zoneId: text('zone_id').notNull(),
	zoneName: text('zone_name').notNull(),
	encryptedApiToken: text('encrypted_api_token').notNull()
});

export const proxyCrawlerConnection = pgTable('proxy_crawler_connection', {
	websiteId: uuid('website_id')
		.primaryKey()
		.references(() => website.id, { onDelete: 'cascade' }),
	tokenHash: text('token_hash').notNull()
});

export const proxyCrawlerHour = pgTable(
	'proxy_crawler_hour',
	{
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		hour: timestamp('hour', { withTimezone: true }).notNull(),
		provider: text('provider').$type<CrawlerProvider>().notNull(),
		category: text('category').$type<CrawlerCategory>().notNull(),
		requests: integer('requests').notNull()
	},
	(table) => [primaryKey({ columns: [table.websiteId, table.hour, table.provider, table.category] })]
);

export const visitor = pgTable(
	'visitor',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		name: text('name'),
		avatar: text('avatar'),
		isCustomer: boolean('is_customer').default(false).notNull(),
		firstSeen: timestamp('first_seen').defaultNow().notNull(),
		lastSeen: timestamp('last_seen').defaultNow().notNull()
	},
	(table) => [index('visitor_websiteId_idx').on(table.websiteId), index('visitor_website_lastSeen_idx').on(table.websiteId, table.lastSeen)]
);

export const analyticsSession = pgTable(
	'analytics_session',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		visitorId: uuid('visitor_id')
			.notNull()
			.references(() => visitor.id, { onDelete: 'cascade' }),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		startedAt: timestamp('started_at').defaultNow().notNull(),
		expiresAt: timestamp('expires_at').notNull(),
		lastActivityAt: timestamp('last_activity_at').defaultNow().notNull(),
		referrer: text('referrer'),
		utmSource: text('utm_source'),
		utmMedium: text('utm_medium'),
		utmCampaign: text('utm_campaign'),
		screenWidth: integer('screen_width'),
		screenHeight: integer('screen_height'),
		language: text('language'),
		timezone: text('timezone'),
		browser: text('browser'),
		browserVersion: text('browser_version'),
		os: text('os'),
		osVersion: text('os_version'),
		deviceType: text('device_type'),
		isPwa: boolean('is_pwa').default(false),
		country: text('country'),
		region: text('region'),
		city: text('city')
	},
	(table) => [
		index('analyticsSession_websiteId_idx').on(table.websiteId),
		index('analyticsSession_visitorId_idx').on(table.visitorId),
		index('analyticsSession_expiresAt_idx').on(table.expiresAt),
		index('analyticsSession_lastActivityAt_idx').on(table.lastActivityAt),
		index('analyticsSession_browser_idx').on(table.browser),
		index('analyticsSession_os_idx').on(table.os),
		index('analyticsSession_deviceType_idx').on(table.deviceType),
		index('analyticsSession_country_idx').on(table.country),
		index('analyticsSession_region_idx').on(table.region),
		index('analyticsSession_city_idx').on(table.city),
		index('analyticsSession_website_started_idx').on(table.websiteId, table.startedAt),
		index('analyticsSession_website_activity_idx').on(table.websiteId, table.lastActivityAt)
	]
);

export const pageview = pgTable(
	'pageview',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		sessionId: uuid('session_id')
			.notNull()
			.references(() => analyticsSession.id, { onDelete: 'cascade' }),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		url: text('url').notNull(),
		pathname: text('pathname').notNull(),
		referrer: text('referrer'),
		title: text('title'),
		viewportWidth: integer('viewport_width'),
		viewportHeight: integer('viewport_height'),
		timestamp: timestamp('timestamp').defaultNow().notNull()
	},
	(table) => [
		index('pageview_websiteId_idx').on(table.websiteId),
		index('pageview_sessionId_idx').on(table.sessionId),
		index('pageview_timestamp_idx').on(table.timestamp),
		index('pageview_title_idx').on(table.title),
		index('pageview_website_timestamp_idx').on(table.websiteId, table.timestamp),
		index('pageview_website_referrer_idx').on(table.websiteId, table.referrer)
	]
);

export const analyticsEvent = pgTable(
	'analytics_event',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		sessionId: uuid('session_id')
			.notNull()
			.references(() => analyticsSession.id, { onDelete: 'cascade' }),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		type: text('type').notNull(),
		name: text('name'),
		data: jsonb('data').$type<Record<string, unknown>>(),
		timestamp: timestamp('timestamp').defaultNow().notNull()
	},
	(table) => [
		index('analyticsEvent_websiteId_idx').on(table.websiteId),
		index('analyticsEvent_sessionId_idx').on(table.sessionId),
		index('analyticsEvent_type_idx').on(table.type),
		index('analyticsEvent_timestamp_idx').on(table.timestamp),
		index('analyticsEvent_website_timestamp_idx').on(table.websiteId, table.timestamp),
		index('analyticsEvent_website_type_name_idx').on(table.websiteId, table.type, table.name)
	]
);

export const payment = pgTable(
	'payment',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		visitorId: uuid('visitor_id')
			.notNull()
			.references(() => visitor.id, { onDelete: 'cascade' }),
		sessionId: uuid('session_id')
			.notNull()
			.references(() => analyticsSession.id, { onDelete: 'cascade' }),
		amount: integer('amount').notNull(),
		currency: text('currency').notNull().default('USD'),
		transactionId: text('transaction_id'),
		timestamp: timestamp('timestamp').defaultNow().notNull()
	},
	(table) => [
		index('payment_websiteId_idx').on(table.websiteId),
		index('payment_visitorId_idx').on(table.visitorId),
		index('payment_sessionId_idx').on(table.sessionId),
		index('payment_timestamp_idx').on(table.timestamp),
		index('payment_website_timestamp_idx').on(table.websiteId, table.timestamp)
	]
);

export type FunnelStepDef = {
	name: string;
	type: 'page_visit' | 'goal';
	value: string;
};

export const funnel = pgTable(
	'funnel',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		steps: jsonb('steps').$type<FunnelStepDef[]>().notNull().default([]),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('funnel_websiteId_idx').on(table.websiteId)]
);

export const apiKey = pgTable(
	'api_key',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.references(() => website.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		keyHash: text('key_hash').notNull().unique(),
		lastUsedAt: timestamp('last_used_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('apiKey_websiteId_idx').on(table.websiteId), index('apiKey_keyHash_idx').on(table.keyHash)]
);

/** Per-website Stripe revenue integration (DataFast-style attribution). */
export const stripeIntegration = pgTable(
	'stripe_integration',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		websiteId: uuid('website_id')
			.notNull()
			.unique()
			.references(() => website.id, { onDelete: 'cascade' }),
		encryptedSecretKey: text('encrypted_secret_key').notNull(),
		secretKeyLast4: text('secret_key_last4').notNull().default('****'),
		encryptedWebhookSecret: text('encrypted_webhook_secret'),
		providerWebhookId: text('provider_webhook_id'),
		status: text('status').notNull().default('active'),
		stripeAccountId: text('stripe_account_id'),
		lastVerifiedAt: timestamp('last_verified_at'),
		lastSyncedAt: timestamp('last_synced_at'),
		lastWebhookAt: timestamp('last_webhook_at'),
		lastError: text('last_error'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [index('stripeIntegration_websiteId_idx').on(table.websiteId)]
);

/** Dedicated credentials for AI assistants using the MCP endpoint. */
export const mcpKey = pgTable(
	'mcp_key',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		keyHash: text('key_hash').notNull().unique(),
		lastUsedAt: timestamp('last_used_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('mcpKey_userId_idx').on(table.userId), index('mcpKey_keyHash_idx').on(table.keyHash)]
);

export * from './auth.schema';
