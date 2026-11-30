import type { CrawlerReport, CrawlerSeries, CrawlerSource } from '$lib/crawler-analytics';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export function websiteHostname(domain: string) {
	return new URL(`https://${domain}`).hostname.toLowerCase().replace(/\.$/, '');
}

export function websiteHostnames(domain: string) {
	const hostname = websiteHostname(domain).replace(/^www\./, '');
	return [hostname, `www.${hostname}`];
}

type Observation = Pick<CrawlerSeries, 'provider' | 'category'> & { time: number; count: number };

export function buildCrawlerReport(
	source: CrawlerSource,
	{ start, end, limited = false, estimated = false }: { start: number; end: number; limited?: boolean; estimated?: boolean },
	observations: Observation[]
): CrawlerReport {
	const step = end - start <= 2 * DAY ? HOUR : DAY;
	const firstBucket = Math.floor(start / step) * step;
	const size = end > start ? Math.ceil((end - firstBucket) / step) : 0;
	const series = new Map<string, CrawlerSeries>();
	for (const { provider, category, time, count } of observations) {
		const index = Math.floor((time - firstBucket) / step);
		if (!Number.isInteger(index) || index < 0 || index >= size || count <= 0) continue;
		const key = `${provider}:${category}`;
		let entry = series.get(key);
		if (!entry) {
			entry = { provider, category, counts: Array<number>(size).fill(0) };
			series.set(key, entry);
		}
		entry.counts[index] += count;
	}
	return {
		source,
		start: new Date(start).toISOString(),
		end: new Date(end).toISOString(),
		granularity: step === HOUR ? 'hourly' : 'daily',
		buckets: Array.from({ length: size }, (_, index) => new Date(firstBucket + index * step).toISOString()),
		series: [...series.values()],
		limited,
		estimated
	};
}
