# @openwebtrack/crawler

Report crawler requests from your website’s server or middleware to OpenWebTrack. The package works with standard Fetch requests and includes an Express adapter. It has no runtime dependencies.

## Install

Run this in the website project you want to monitor.

```sh
npm install github:openwebtrack/openwebtrack#crawler
```

In OpenWebTrack, open the website’s **Settings → Crawlers → Server proxy** and create a crawler token. Keep the token in the website server’s environment as `OPENWEBTRACK_CRAWLER_TOKEN`. On OpenWebTrack Cloud, set `websiteId` to the UUID shown in the crawler endpoint. The package uses `https://cloud.openwebtrack.one/` to build the collection URL. For a self-hosted instance, set `endpoint` to the full crawler endpoint shown in the card. Use the website’s **Crawler traffic → Server proxy** report after deployment.

## Install from a local checkout

From the OpenWebTrack repository, create the package archive.

```sh
npm pack ./packages/crawler
```

In the website project you want to monitor, install the archive.

```sh
npm install /path/to/openwebtrack-crawler-0.1.0.tgz
```

## Next.js 16+ on Vercel

Add this to `proxy.ts` at the project root or under `src`. If you already have a proxy for routing or localization, add the `crawler.schedule` call to it and keep its existing response logic. On older versions that use `middleware.ts`, add the call to that middleware.

```ts
import { createCrawlerTracker } from '@openwebtrack/crawler';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';

const crawler = createCrawlerTracker({
	websiteId: 'YOUR_WEBSITE_ID',
	token: process.env.OPENWEBTRACK_CRAWLER_TOKEN
});

export function proxy(request: NextRequest, event: NextFetchEvent) {
	crawler.schedule(request, event);
	return NextResponse.next();
}

export const config = {
	matcher: ['/((?!api/|_next/|favicon.ico).*)']
};
```

## Fetch runtimes

In Cloudflare Workers, pass the Worker execution context to `schedule(request, ctx)`. In Cloudflare Pages, use `schedule(context.request, context)` in `onRequest` before returning `context.next()`. In Hono on a runtime with `waitUntil`, use `schedule(c.req.raw, c.executionCtx)`. Use the token from your server or Worker environment in each setup.

On long-lived servers, call `schedule(request)` for a best-effort background send. For a runtime without a background task hook that can terminate immediately after a response, use `await crawler.track(request)` to let the send finish. `track` resolves to an outcome of `accepted`, `rejected`, `skipped`, or `unavailable`. The first two include the collector’s HTTP status.

## Express

```js
import { createExpressCrawlerMiddleware } from '@openwebtrack/crawler';

app.use(
	createExpressCrawlerMiddleware({
		websiteId: 'YOUR_WEBSITE_ID',
		token: process.env.OPENWEBTRACK_CRAWLER_TOKEN
	})
);
```

Register it before the routes you want to track. It reports after the response finishes.

## Filtering and configuration

The tracker considers `GET` and `HEAD` requests from known answer fetchers, indexing bots, and training crawlers. It skips common asset types, API routes, and framework internals before making a network request. Root `robots.txt`, `llms.txt`, `llms-full.txt`, and sitemap XML files can be tracked when requested by a known crawler.

- Set `publicOrigin` to the site’s public origin if the framework exposes an internal hostname.
- Set `categories` to a subset of `answers`, `indexing`, and `training` to limit which crawlers are reported.
- Use `ignorePaths` for additional path prefixes, such as `['/admin', '/preview']`.
- Use `timeoutMs` to change the 3-second network timeout.

The event contains the public URL’s origin and path and the original User-Agent. OpenWebTrack classifies the request and stores hourly counts. Classification uses the reported User-Agent and does not verify crawler IP ownership.

## Release from the OpenWebTrack repository

Commit the package changes on `main` and run the package tests before pushing the distribution branch. The branch contains the contents of `packages/crawler` at its root.

```sh
npm --prefix packages/crawler test
git push origin "$(git subtree split --prefix=packages/crawler HEAD):refs/heads/crawler"
```
