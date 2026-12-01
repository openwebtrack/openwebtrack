export type CrawlerCategory = 'answers' | 'indexing' | 'training';

export interface CrawlerOptions {
	/** Full crawler endpoint. If omitted, the tracker uses OpenWebTrack Cloud and websiteId. */
	endpoint?: string | undefined;
	/** Website UUID. Required for the default Cloud endpoint. */
	websiteId?: string;
	/** Website crawler token. An empty value disables tracking. */
	token: string | undefined;
	/** Public site origin if requests arrive with an internal hostname. */
	publicOrigin?: string;
	/** All categories are enabled by default. */
	categories?: readonly CrawlerCategory[];
	/** Additional path prefixes to exclude. */
	ignorePaths?: readonly string[];
	/** Collector request timeout in milliseconds. Defaults to 3000. */
	timeoutMs?: number;
	fetch?: typeof fetch;
}

export interface CrawlerRequest {
	method: string;
	url: string;
	headers: { get(name: string): string | null | undefined };
}

export type CrawlerResult = { outcome: 'accepted' | 'rejected'; status: number } | { outcome: 'skipped' | 'unavailable' };

export interface CrawlerContext {
	waitUntil(task: Promise<CrawlerResult>): void;
}

export interface CrawlerTracker {
	track(request: CrawlerRequest): Promise<CrawlerResult>;
	schedule(request: CrawlerRequest, context?: CrawlerContext): boolean;
}

export function createCrawlerTracker(options: CrawlerOptions): CrawlerTracker;

export interface ExpressCrawlerRequest {
	method: string;
	originalUrl: string;
	protocol: string;
	get(name: string): string | undefined;
}

export interface ExpressCrawlerResponse {
	once(event: 'finish', listener: () => void): unknown;
}

export function createExpressCrawlerMiddleware(options: CrawlerOptions): (request: ExpressCrawlerRequest, response: ExpressCrawlerResponse, next: () => void) => void;
