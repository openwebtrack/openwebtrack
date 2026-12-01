import { classifyCrawler } from './agents.js';

const cloudOrigin = 'https://cloud.openwebtrack.one/';
const websiteIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ignoredPrefixes = ['/api', '/_next', '/_app', '/assets', '/static', '/.well-known'];
const assetFile = /\.(?:avif|bmp|css|csv|eot|gif|gz|ico|jpe?g|js|json|map|mjs|mp[34]|ogg|otf|pdf|png|svg|ttf|webm|webp|woff2?|xml|zip)$/i;
const assetDestinations = new Set(['audio', 'font', 'image', 'manifest', 'script', 'style', 'track', 'video', 'worker']);
const discoveryFile = /(?:^\/(?:robots\.txt|llms(?:-full)?\.txt)$|\/[^/]*sitemap[^/]*\.xml(?:\.gz)?$)/i;

/** @param {string | undefined} value */
function httpUrl(value) {
	try {
		const url = new URL(value ?? '');
		if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url;
	} catch {
		return undefined;
	}
}

/** @param {import('./index.js').CrawlerOptions} options */
export function createCrawlerTracker(options) {
	const { endpoint, websiteId, token, publicOrigin, categories, timeoutMs = 3_000, fetch: send = globalThis.fetch } = options;
	const collector = endpoint === undefined && websiteId && websiteIdPattern.test(websiteId) ? new URL(`/api/v1/${websiteId}/crawlers`, cloudOrigin).href : httpUrl(endpoint)?.href;
	const origin = httpUrl(publicOrigin);
	const ready = Boolean(token && collector && (publicOrigin === undefined || origin) && Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 2_147_483_647);
	const enabledCategories = categories && new Set(categories);
	const excludedPaths = [...ignoredPrefixes, ...(options.ignorePaths ?? [])].map((path) => path.toLowerCase().replace(/\/+$/, ''));

	/** @param {import('./index.js').CrawlerRequest} request */
	function getEvent(request) {
		if (!ready || (request.method !== 'GET' && request.method !== 'HEAD')) return;
		const userAgent = request.headers.get('user-agent');
		if (!userAgent || userAgent.length > 1_024) return;
		const crawler = classifyCrawler(userAgent);
		if (!crawler || (enabledCategories && !enabledCategories.has(crawler.category))) return;
		if (assetDestinations.has(request.headers.get('sec-fetch-dest')?.toLowerCase() ?? '')) return;

		const requestUrl = httpUrl(request.url);
		if (!requestUrl) return;
		const path = requestUrl.pathname.toLowerCase();
		if (excludedPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return;
		if (assetFile.test(path) && !discoveryFile.test(path)) return;

		const url = (origin ?? requestUrl).origin + requestUrl.pathname;
		if (url.length <= 2_048) return { url, userAgent };
	}

	/** @param {{ url: string; userAgent: string }} body @returns {Promise<import('./index.js').CrawlerResult>} */
	async function report(body) {
		if (!collector || !token) return { outcome: 'skipped' };
		try {
			const response = await send(collector, {
				method: 'POST',
				headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
				body: JSON.stringify(body),
				signal: AbortSignal.timeout(timeoutMs),
				redirect: 'error'
			});
			return { outcome: response.ok ? 'accepted' : 'rejected', status: response.status };
		} catch {
			return { outcome: 'unavailable' };
		}
	}

	return {
		/**
		 * @param {import('./index.js').CrawlerRequest} request
		 * @returns {Promise<import('./index.js').CrawlerResult>}
		 */
		async track(request) {
			const event = getEvent(request);
			return event ? report(event) : { outcome: 'skipped' };
		},
		/**
		 * @param {import('./index.js').CrawlerRequest} request
		 * @param {import('./index.js').CrawlerContext} [context]
		 */
		schedule(request, context) {
			const event = getEvent(request);
			if (!event) return false;
			const task = report(event);
			try {
				context?.waitUntil(task);
			} catch {
				// The runtime may refuse new background work during shutdown.
			}
			return true;
		}
	};
}

/** @param {import('./index.js').CrawlerOptions} options */
export function createExpressCrawlerMiddleware(options) {
	const tracker = createCrawlerTracker(options);
	/**
	 * @param {import('./index.js').ExpressCrawlerRequest} request
	 * @param {import('./index.js').ExpressCrawlerResponse} response
	 * @param {() => void} next
	 */
	return (request, response, next) => {
		const host = request.get('host');
		if (host && request.originalUrl.startsWith('/')) {
			response.once('finish', () => {
				tracker.schedule({
					method: request.method,
					url: `${request.protocol}://${host}${request.originalUrl}`,
					headers: { get: (name) => request.get(name) }
				});
			});
		}
		next();
	};
}
