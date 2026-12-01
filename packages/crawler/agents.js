export const crawlerAgents = /** @type {const} */ ([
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
]);

/** @param {string} userAgent */
export function classifyCrawler(userAgent) {
	const tokens = userAgent.toLowerCase().split(/[^a-z0-9-]+/);
	return crawlerAgents.find(({ agent }) => tokens.includes(agent.toLowerCase()));
}
