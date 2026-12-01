<script lang="ts">
	import { Bot, Loader2 } from 'lucide-svelte';
	import Chart from 'chart.js/auto';
	import { Button } from '$lib/components/ui/button';
	import * as Popover from '$lib/components/ui/popover';
	import { crawlerCategories, crawlerProviders, type CrawlerProvider, type CrawlerReport } from '$lib/crawler-analytics';
	import TabbedCard from './TabbedCard.svelte';
	import { dashboardTooltipPosition } from './chart-tooltip';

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

	type Response = { report: CrawlerReport | null; issue: string | null };
	type HoveredPoint = {
		title: string;
		x: number;
		y: number;
		chartWidth: number;
		chartHeight: number;
		rows: { label: string; color: string; count: number }[];
	};
	let result = $state<Response>();
	let activeTab = $state(crawlerCategories.findIndex(({ id }) => id === 'indexing'));
	let category = $derived(crawlerCategories[activeTab].id);
	let excluded = $state<CrawlerProvider[]>([]);
	let loadError = $state(false);
	let loading = $state(true);
	let revision = $state(0);
	let canvas = $state<HTMLCanvasElement>();
	let hoveredPoint = $state<HoveredPoint>();
	let tooltipWidth = $state(0);
	let tooltipHeight = $state(0);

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
	let report = $derived(loading || loadError || result?.issue ? null : result?.report);
	let tabs = $derived(
		report ? crawlerCategories.map(({ id, label }) => ({ label, count: countFormat.format(series.filter((row) => row.category === id).reduce((sum, row) => sum + row.total, 0)) })) : []
	);
	let tooltipLeft = $derived(hoveredPoint ? Math.max(0, Math.min(hoveredPoint.x - tooltipWidth / 2, hoveredPoint.chartWidth - tooltipWidth)) : 0);
	let tooltipTop = $derived.by(() => {
		if (!hoveredPoint) return 0;
		const gap = 8;
		const above = hoveredPoint.y - tooltipHeight - gap;
		return above >= 0 ? above : Math.max(0, Math.min(hoveredPoint.y + gap, hoveredPoint.chartHeight - tooltipHeight));
	});

	function toggleProvider(provider: CrawlerProvider) {
		excluded = excluded.includes(provider) ? excluded.filter((value) => value !== provider) : [...excluded, provider];
	}

	$effect(() => {
		void revision;
		const controller = new AbortController();
		const params = new URLSearchParams();
		if (startDate) params.set('start', startDate);
		if (endDate) params.set('end', endDate);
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
				animation: false,
				interaction: { mode: 'index', intersect: false },
				plugins: {
					legend: { display: false },
					tooltip: {
						enabled: false,
						position: dashboardTooltipPosition,
						external({ chart, tooltip }) {
							hoveredPoint = tooltip.opacity
								? {
										title: tooltip.title.join(' '),
										x: tooltip.caretX,
										y: tooltip.caretY,
										chartWidth: chart.width,
										chartHeight: chart.height,
										rows: tooltip.dataPoints.map(({ datasetIndex, parsed }) => ({
											label: visible[datasetIndex].name,
											color: visible[datasetIndex].color,
											count: parsed.y ?? 0
										}))
									}
								: undefined;
						}
					}
				},
				scales: {
					x: { grid: { display: false }, ticks: { color: muted, maxRotation: 0, maxTicksLimit: 8 } },
					y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.07)' }, ticks: { color: muted, precision: 0 } }
				}
			}
		});
		return () => {
			chart.destroy();
			hoveredPoint = undefined;
		};
	});
</script>

{#snippet crawlerFilter()}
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
{/snippet}

<section id="crawler-analytics" aria-label="Crawler traffic" class="min-w-0">
	<TabbedCard
		{tabs}
		tabsLabel="Crawler category"
		{activeTab}
		onTabChange={(index) => (activeTab = index)}
		headerRight={report && providers.length ? crawlerFilter : undefined}
		class="h-auto! max-h-none! min-h-0!"
	>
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
				<p class="text-sm text-muted-foreground">Set up server-side tracking to see crawler activity.</p>
				{#if isOwner}
					<Button href="/dashboard/{websiteId}/settings/crawlers" size="sm">Set up crawler tracking</Button>
				{/if}
			</div>
		{:else if report}
			{#if visible.length}
				<div class="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
					<div class="relative h-64 min-w-0 sm:h-72" role="img" aria-label="Crawler requests over time">
						<canvas bind:this={canvas} aria-hidden="true"></canvas>
						<div
							aria-hidden="true"
							bind:offsetWidth={tooltipWidth}
							bind:offsetHeight={tooltipHeight}
							class="dashboard-chart-tooltip max-w-full"
							style:opacity={hoveredPoint ? 1 : 0}
							style:left={tooltipLeft + 'px'}
							style:top={tooltipTop + 'px'}
						>
							{#if hoveredPoint}
								<div class="mb-2 font-medium text-foreground">{hoveredPoint.title}</div>
								<div class="flex flex-col gap-1">
									{#each hoveredPoint.rows as row (row.label)}
										<div class="flex items-center justify-between gap-4 text-xs text-muted-foreground">
											<span class="flex items-center gap-2">
												<span class="size-1.5 rounded-full" style:background={row.color}></span>
												{row.label}
											</span>
											<span class="font-medium text-foreground tabular-nums">{countFormat.format(row.count)}</span>
										</div>
									{/each}
								</div>
							{/if}
						</div>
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
			{#if report.limited}
				<p class="mt-3 text-xs text-muted-foreground">Showing the last 31 days of the selected period.</p>
			{/if}
		{/if}
	</TabbedCard>
</section>
