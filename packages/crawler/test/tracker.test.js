import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createCrawlerTracker, createExpressCrawlerMiddleware } from '../index.js';

const endpoint = 'https://analytics.example/api/v1/site/crawlers';
const websiteId = 'c0d94bd0-3574-4c8c-82db-202a2485bb23';
const token = 'example-token';
const userAgent = 'Mozilla/5.0 (compatible; GPTBot/1.2)';

function request(path = '/', options = {}) {
	const { agent = userAgent, method, destination = 'document' } = options;
	return new Request(`https://www.example.com${path}`, { method, headers: { 'User-Agent': agent, 'Sec-Fetch-Dest': destination } });
}

test('schedules a single authenticated event and keeps only the public origin and path', async () => {
	const calls = [];
	const crawler = createCrawlerTracker({
		endpoint,
		websiteId,
		token,
		publicOrigin: 'https://example.com',
		fetch: async (url, init) => {
			calls.push({ url, init });
			return new Response(null, { status: 204 });
		}
	});
	const context = {
		tasks: [],
		waitUntil(task) {
			this.tasks.push(task);
		}
	};
	assert.equal(crawler.schedule(request('/hello?private=value#fragment'), context), true);
	assert.deepEqual(await Promise.all(context.tasks), [{ outcome: 'accepted', status: 204 }]);
	assert.equal(calls.length, 1);
	const [{ url, init }] = calls;
	assert.equal(url, endpoint);
	assert.equal(init.method, 'POST');
	assert.equal(init.redirect, 'error');
	assert.equal(init.headers.Authorization, `Bearer ${token}`);
	assert.deepEqual(JSON.parse(init.body), { url: 'https://example.com/hello', userAgent });
});

test('uses the Cloud collection URL when endpoint is undefined', async () => {
	const calls = [];
	const crawler = createCrawlerTracker({
		endpoint: undefined,
		websiteId,
		token,
		fetch: async (url) => {
			calls.push(url);
			return new Response(null, { status: 204 });
		}
	});
	assert.deepEqual(await crawler.track(request()), { outcome: 'accepted', status: 204 });
	assert.deepEqual(calls, [`https://cloud.openwebtrack.one/api/v1/${websiteId}/crawlers`]);
});

test('skips tracking when the default route cannot be built or an explicit endpoint is invalid', async () => {
	for (const options of [{}, { websiteId: '../../wrong' }, { websiteId, endpoint: '' }]) {
		const calls = [];
		const crawler = createCrawlerTracker({
			...options,
			token,
			fetch: async (url) => {
				calls.push(url);
				return new Response(null, { status: 204 });
			}
		});
		assert.deepEqual(await crawler.track(request()), { outcome: 'skipped' });
		assert.deepEqual(calls, []);
	}
});

test('filters human traffic, excluded categories, write requests and assets before scheduling', () => {
	let scheduled = 0;
	let sent = 0;
	const context = { waitUntil: () => scheduled++ };
	const crawler = createCrawlerTracker({
		endpoint,
		token,
		categories: ['training'],
		ignorePaths: ['/admin/'],
		fetch: async () => {
			sent++;
			return new Response();
		}
	});
	for (const skipped of [
		request('/', { agent: 'Mozilla/5.0' }),
		request('/', { agent: 'Fake-GPTBot' }),
		request('/', { agent: 'Googlebot/2.1' }),
		request('/', { method: 'POST' }),
		request('/asset', { destination: 'script' }),
		request('/assets/module.js'),
		request('/photo.WEBP'),
		request('/api'),
		request('/admin/private'),
		request(`/${'x'.repeat(2048)}`)
	]) {
		assert.equal(crawler.schedule(skipped, context), false);
	}
	assert.equal(scheduled, 0);
	assert.equal(sent, 0);
});

test('allows crawler discovery resources and distinguishes path segments', async () => {
	const crawler = createCrawlerTracker({ endpoint, token, fetch: async () => new Response(null, { status: 204 }) });
	for (const path of ['/robots.txt', '/llms.txt', '/llms-full.txt', '/de/sitemap-2.xml.gz', '/apiary']) {
		assert.deepEqual(await crawler.track(request(path, { method: 'HEAD' })), { outcome: 'accepted', status: 204 });
	}
	assert.deepEqual(await crawler.track(request('/ordinary.xml')), { outcome: 'skipped' });
});

test('returns collector errors without rejecting and skips without configuration', async () => {
	const rejected = createCrawlerTracker({ endpoint, token, fetch: async () => new Response(null, { status: 401 }) });
	assert.deepEqual(await rejected.track(request()), { outcome: 'rejected', status: 401 });
	const unavailable = createCrawlerTracker({
		endpoint,
		token,
		fetch: async () => {
			throw new Error('offline');
		}
	});
	assert.deepEqual(await unavailable.track(request()), { outcome: 'unavailable' });
	const disabled = createCrawlerTracker({ endpoint, token: undefined, fetch: () => assert.fail('unexpected network call') });
	assert.deepEqual(await disabled.track(request()), { outcome: 'skipped' });
});

test('Express continues immediately and reports only after the response finishes', () => {
	const events = [];
	const middleware = createExpressCrawlerMiddleware({
		endpoint,
		token,
		fetch: async (_url, init) => {
			events.push(JSON.parse(init.body));
			return new Response(null, { status: 204 });
		}
	});
	const response = new EventEmitter();
	const req = {
		method: 'GET',
		originalUrl: '/hello?private=value',
		protocol: 'https',
		get: (name) => ({ host: 'example.com', 'user-agent': userAgent })[name]
	};
	middleware(req, response, () => events.push('next'));
	assert.deepEqual(events, ['next']);
	response.emit('finish');
	assert.deepEqual(events, ['next', { url: 'https://example.com/hello', userAgent }]);
});
