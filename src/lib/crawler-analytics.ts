export { classifyCrawler, crawlerAgents } from '../../packages/crawler/agents.js';

export const crawlerCategories = [
	{ id: 'answers', label: 'AI answers' },
	{ id: 'indexing', label: 'Indexing' },
	{ id: 'training', label: 'Training' }
] as const;

export type CrawlerCategory = (typeof crawlerCategories)[number]['id'];

export const crawlerProviders = {
	google: { name: 'Google', color: '#34d399' },
	bing: { name: 'Bing', color: '#60a5fa' },
	openai: { name: 'OpenAI', color: '#a78bfa' },
	perplexity: { name: 'Perplexity', color: '#22d3ee' },
	anthropic: { name: 'Anthropic', color: '#fb923c' }
} as const;

export type CrawlerProvider = keyof typeof crawlerProviders;
export type CrawlerSource = 'cloudflare' | 'proxy';

export const crawlerSources: Record<CrawlerSource, string> = { cloudflare: 'Cloudflare', proxy: 'Server proxy' };

export type CrawlerSeries = {
	provider: CrawlerProvider;
	category: CrawlerCategory;
	counts: number[];
};

/** Source adapters align their observations with these reporting buckets. */
export type CrawlerReport = {
	source: CrawlerSource;
	start: string;
	end: string;
	granularity: 'hourly' | 'daily';
	buckets: string[];
	series: CrawlerSeries[];
	limited: boolean;
	estimated: boolean;
};
