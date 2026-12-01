export function getProxyExamples(endpoint: string) {
	const url = JSON.stringify(endpoint);
	const token = 'process.env.OPENWEBTRACK_CRAWLER_TOKEN';
	const options = (tokenExpression: string) => `{
  endpoint: ${url},
  token: ${tokenExpression}
}`;

	return [
		{
			id: 'nextjs',
			label: 'Next.js',
			file: 'proxy.ts',
			instructions: 'For Next.js 16+. Add the schedule call to your existing proxy or middleware if you already have one.',
			language: 'typescript',
			code: `import { createCrawlerTracker } from '@openwebtrack/crawler';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';

const crawler = createCrawlerTracker(${options(token)});

export function proxy(request: NextRequest, event: NextFetchEvent) {
  crawler.schedule(request, event);
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api/|_next/|favicon.ico).*)']
};`
		},
		{
			id: 'sveltekit',
			label: 'SvelteKit',
			file: 'src/hooks.server.ts',
			instructions: 'Add this hook to your server hooks. If you already export handle, add the tracking call there or combine the hooks with sequence.',
			language: 'typescript',
			code: `import { createCrawlerTracker } from '@openwebtrack/crawler';
import { env } from '$env/dynamic/private';
import type { Handle } from '@sveltejs/kit';

const crawler = createCrawlerTracker(${options('env.OPENWEBTRACK_CRAWLER_TOKEN')});

export const handle: Handle = async ({ event, resolve }) => {
  const [response] = await Promise.all([
    resolve(event),
    crawler.track(event.request)
  ]);
  return response;
};`
		},
		{
			id: 'nuxt',
			label: 'Nuxt',
			file: 'server/middleware/crawlers.ts',
			instructions: 'For Nuxt 3 or 4 on Node.js. Place the file in the server middleware directory.',
			language: 'typescript',
			code: `import { createCrawlerTracker } from '@openwebtrack/crawler';
import { defineEventHandler, getRequestHeader, getRequestURL } from 'h3';

const crawler = createCrawlerTracker(${options(token)});

export default defineEventHandler(async (event) => {
  await crawler.track({
    method: event.method,
    url: getRequestURL(event).href,
    headers: { get: (name) => getRequestHeader(event, name) }
  });
});`
		},
		{
			id: 'express',
			label: 'Express',
			file: 'Server entry file',
			instructions: 'Register the middleware on your existing Express app before the routes you want to monitor.',
			language: 'javascript',
			code: `import { createExpressCrawlerMiddleware } from '@openwebtrack/crawler';

const trackCrawlers = createExpressCrawlerMiddleware(${options(token)});

app.use(trackCrawlers);`
		},
		{
			id: 'hono',
			label: 'Hono',
			file: 'Server entry file',
			instructions: 'For Hono on Node.js. Register the middleware on your existing app before the routes you want to monitor.',
			language: 'javascript',
			code: `import { createCrawlerTracker } from '@openwebtrack/crawler';

const crawler = createCrawlerTracker(${options(token)});

app.use('*', async (c, next) => {
  crawler.schedule(c.req.raw);
  await next();
});`
		},
		{
			id: 'workers',
			label: 'Cloudflare Workers',
			file: 'Worker entry file',
			instructions:
				'Add the token as a Worker secret. Add the tracking call inside your fetch handler and keep your existing response logic. The example uses a Worker route in front of an origin.',
			language: 'javascript',
			code: `import { createCrawlerTracker } from '@openwebtrack/crawler';

export default {
  fetch(request, env, ctx) {
    const crawler = createCrawlerTracker({
      endpoint: ${url},
      token: env.OPENWEBTRACK_CRAWLER_TOKEN
    });

    crawler.schedule(request, ctx);
    return fetch(request);
  }
};`
		},
		{
			id: 'pages',
			label: 'Cloudflare Pages',
			file: 'functions/_middleware.js',
			instructions: 'Add the token as a Pages secret binding. Add the schedule call to your existing Pages middleware if you already have one.',
			language: 'javascript',
			code: `import { createCrawlerTracker } from '@openwebtrack/crawler';

export function onRequest(context) {
  const crawler = createCrawlerTracker({
    endpoint: ${url},
    token: context.env.OPENWEBTRACK_CRAWLER_TOKEN
  });

  crawler.schedule(context.request, context);
  return context.next();
}`
		}
	] as const;
}
