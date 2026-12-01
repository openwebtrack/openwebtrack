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

export const crawlerSources: Record<CrawlerSource, string> = { cloudflare: 'Cloudflare', proxy: 'Server-side tracking' };

export const crawlerAgents = [
	{ agent: 'Googlebot', provider: 'google', category: 'indexing' },
	{ agent: 'bingbot', provider: 'bing', category: 'indexing' },
	{ agent: 'OAI-SearchBot', provider: 'openai', category: 'indexing' },
	{ agent: 'ChatGPT-User', provider: 'openai', category: 'answers' },
	{ agent: 'GPTBot', provider: 'openai', category: 'training' },
	{ agent: 'PerplexityBot', provider: 'perplexity', category: 'indexing' },
	{ agent: 'Perplexity-User', provider: 'perplexity', category: 'answers' },
	{ agent: 'Claude-SearchBot', provider: 'anthropic', category: 'indexing' },
	{ agent: 'Claude-User', provider: 'anthropic', category: 'answers' },
	{ agent: 'ClaudeBot', provider: 'anthropic', category: 'training' }
] as const satisfies readonly { agent: string; provider: CrawlerProvider; category: CrawlerCategory }[];

export function classifyCrawler(userAgent: string) {
	const tokens = userAgent.toLowerCase().split(/[^a-z0-9-]+/);
	return crawlerAgents.find(({ agent }) => tokens.includes(agent.toLowerCase()));
}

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
