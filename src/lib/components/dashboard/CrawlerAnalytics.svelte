<script lang="ts">
	import { Bot, Loader2, Search, Sparkles, Brain } from 'lucide-svelte';
	import Chart from 'chart.js/auto';
	import { Button } from '$lib/components/ui/button';
	import * as Popover from '$lib/components/ui/popover';
	import * as Tabs from '$lib/components/ui/tabs';
	import { crawlerCategories, crawlerProviders, crawlerSources, type CrawlerCategory, type CrawlerProvider, type CrawlerReport, type CrawlerSource } from '$lib/crawler-analytics';

	let {
		websiteId,
		startDate,
		endDate,
		isOwner
	}: {
		websiteId: string;
		startDate: string | null;
		endDate: string | null;
		isOwner: boolean;
	} = $props();

	type Response = { sources: CrawlerSource[]; report: CrawlerReport | null; issue: string | null };
	let result = $state<Response>();
	let source = $state<CrawlerSource>();
	let category = $state<CrawlerCategory>('indexing');
	let excluded = $state<CrawlerProvider[]>([]);
	let loadError = $state(false);
	let loading = $state(true);
	let revision = $state(0);
	let canvas = $state<HTMLCanvasElement>();

	const icons = { answers: Sparkles, indexing: Search, training: Brain };
	const countFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
	const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
	const hourFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', timeZone: 'UTC' });
	let series = $derived(
		(result?.report?.series ?? []).map((entry) => ({
			...entry,
			...crawlerProviders[entry.provider],
			total: entry.counts.reduce((sum, count) => sum + count, 0)
		}))
	);
	let providers = $derived(series.filter((entry) => entry.category === category).sort((a, b) => b.total - a.total));
	let visible = $derived(providers.filter(({ provider }) => !excluded.includes(provider)));
	let maxRequests = $derived(Math.max(1, ...visible.map(({ total }) => total)));

	function toggleProvider(provider: CrawlerProvider) {
		excluded = excluded.includes(provider) ? excluded.filter((value) => value !== provider) : [...excluded, provider];
	}

	$effect(() => {
		void revision;
		const controller = new AbortController();
		const params = new URLSearchParams();
		if (startDate) params.set('start', startDate);
		if (endDate) params.set('end', endDate);
		if (source) params.set('source', source);
		loading = true;
		loadError = false;
		void fetch(`/api/websites/${websiteId}/crawlers?${params}`, { signal: controller.signal })
			.then(async (response) => {
				if (!response.ok) throw new Error('Failed to load crawlers');
				const data = (await response.json()) as Response;
				if (!controller.signal.aborted) result = data;
			})
			.catch(() => {
				if (!controller.signal.aborted) loadError = true;
			})
			.finally(() => {
				if (!controller.signal.aborted) loading = false;
			});
		return () => controller.abort();
	});

	$effect(() => {
		const report = result?.report;
		if (!canvas || !report || !visible.length) return;
		const formatter = report.granularity === 'daily' ? dateFormat : hourFormat;
		const styles = getComputedStyle(canvas);
		const muted = styles.getPropertyValue('--muted-foreground').trim();
		const chart = new Chart(canvas, {
			type: 'line',
			data: {
				labels: report.buckets.map((value) => formatter.format(new Date(value))),
				datasets: visible.map(({ name, color, counts }) => ({
					label: name,
					data: [...counts],
					borderColor: color,
					backgroundColor: color,
					borderWidth: 1.5,
					pointRadius: counts.length < 2 ? 3 : 0,
					pointHoverRadius: 4,
					cubicInterpolationMode: 'monotone'
				}))
			},
			options: {
				maintainAspectRatio: false,
				interaction: { mode: 'index', intersect: false },
				plugins: { legend: { display: false } },
				scales: {
					x: { grid: { display: false }, ticks: { color: muted, maxRotation: 0, maxTicksLimit: 8 } },
					y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.07)' }, ticks: { color: muted, precision: 0 } }
				}
			}
		});
		return () => chart.destroy();
	});
</script>

<section id="crawler-analytics" aria-labelledby="crawler-title" class="glass-card min-w-0 overflow-hidden rounded-2xl p-4 sm:p-5">
	<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<h2 id="crawler-title" class="text-sm font-semibold">Crawler traffic</h2>
		<div class="flex flex-wrap items-center gap-2">
			{#if result && result.sources.length > 1}
				<select
					aria-label="Crawler source"
					value={source && result.sources.includes(source) ? source : (result.report?.source ?? result.sources[0])}
					onchange={(event) => {
						source = event.currentTarget.value as CrawlerSource;
						excluded = [];
					}}
					class="h-8 rounded-full border border-border bg-card px-2.5 text-xs text-foreground"
				>
					{#each result.sources as option (option)}
						<option value={option}>{crawlerSources[option]}</option>
					{/each}
				</select>
			{/if}
			{#if isOwner && result?.sources.length}
				<Button href="/dashboard/{websiteId}/settings/crawlers" variant="ghost" size="sm">Sources</Button>
			{/if}
		</div>
	</div>

	{#if loading}
		<div class="flex h-56 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
			<Loader2 class="size-4 animate-spin" /> Loading crawler activity
		</div>
	{:else if loadError || result?.issue}
		<div class="flex h-56 flex-col items-center justify-center gap-3 text-center">
			<p class="text-sm text-muted-foreground" role="status">{result?.issue ?? 'Could not load crawler activity.'}</p>
			<Button size="sm" variant="outline" onclick={() => (revision += 1)}>Try again</Button>
		</div>
	{:else if !result?.report}
		<div class="flex h-56 flex-col items-center justify-center gap-3 text-center">
			<Bot class="size-5 text-muted-foreground" />
			<p class="text-sm text-muted-foreground">Connect Cloudflare or set up server-side tracking to see crawler activity.</p>
			{#if isOwner}
				<Button href="/dashboard/{websiteId}/settings/crawlers" size="sm">Set up crawler tracking</Button>
			{/if}
		</div>
	{:else}
		{@const report = result.report}
		<Tabs.Root value={category} onValueChange={(value) => (category = value as CrawlerCategory)} class="min-w-0">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="min-w-0 overflow-x-auto">
					<Tabs.List class="h-auto min-h-9 gap-0.5 whitespace-nowrap" aria-label="Crawler category">
						{#each crawlerCategories as entry (entry.id)}
							{@const Icon = icons[entry.id]}
							{@const total = series.filter((row) => row.category === entry.id).reduce((sum, row) => sum + row.total, 0)}
							<Tabs.Trigger value={entry.id} class="gap-1.5 px-2 text-xs sm:px-3">
								<Icon class="size-3.5" />
								{entry.label} <span class="text-[10px] text-muted-foreground tabular-nums">{countFormat.format(total)}</span>
							</Tabs.Trigger>
						{/each}
					</Tabs.List>
				</div>
				{#if providers.length}
					<Popover.Root>
						<Popover.Trigger class="inline-flex h-8 items-center gap-2 rounded-full border border-border px-3 text-xs hover:bg-accent">
							<Bot class="size-3.5" /> Crawlers
						</Popover.Trigger>
						<Popover.Content align="end" class="w-56 space-y-1 p-2">
							{#each providers as provider (provider.provider)}
								<label class="flex cursor-pointer items-center gap-2 rounded-md p-2 text-xs hover:bg-accent">
									<input type="checkbox" checked={!excluded.includes(provider.provider)} onchange={() => toggleProvider(provider.provider)} class="accent-primary" />
									<span class="size-2 rounded-full" style:background={provider.color}></span>
									<span class="flex-1">{provider.name}</span>
									<span class="text-muted-foreground tabular-nums">{countFormat.format(provider.total)}</span>
								</label>
							{/each}
							{#if excluded.length}
								<Button size="sm" variant="ghost" onclick={() => (excluded = [])}>Select all</Button>
							{/if}
						</Popover.Content>
					</Popover.Root>
				{/if}
			</div>
		</Tabs.Root>

		{#if visible.length}
			<div class="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<div class="relative h-64 min-w-0 sm:h-72" role="img" aria-label="Crawler requests over time">
					<canvas bind:this={canvas} aria-hidden="true"></canvas>
				</div>
				<ul class="space-y-0.5 rounded-xl border border-border bg-background/35 p-2" aria-label="Crawler totals">
					{#each visible as entry (entry.provider)}
						<li class="relative isolate flex items-center justify-between gap-2 overflow-hidden rounded-md px-3 py-2 text-sm">
							<div class="absolute inset-y-0 left-0 -z-10 rounded-r-md opacity-15" style:background={entry.color} style:width={`${(entry.total / maxRequests) * 100}%`}></div>
							<span class="flex items-center gap-2"><span class="size-2 rounded-full" style:background={entry.color}></span>{entry.name}</span>
							<span class="tabular-nums">{countFormat.format(entry.total)}</span>
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<p class="flex h-56 items-center justify-center text-center text-sm text-muted-foreground">
				{providers.length ? 'Select at least one crawler to see its activity.' : 'No crawler requests in this category for the available period.'}
			</p>
		{/if}
		<p class="mt-3 text-xs text-muted-foreground">
			{crawlerSources[report.source]} · UTC · Identified by User-Agent{report.estimated ? ' · Estimated counts' : ''}
			{#if report.limited}<span class="block">Only part of the selected period or results is available from this source.</span>{/if}
		</p>
	{/if}
</section>
