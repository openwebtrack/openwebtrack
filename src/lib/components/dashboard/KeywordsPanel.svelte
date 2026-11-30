<script lang="ts">
	import { page } from '$app/state';
	import { Loader2 } from 'lucide-svelte';
	import { Button } from '$lib/components/ui/button';
	import BarList from './BarList.svelte';
	import MetricDetailsLayout from './MetricDetailsLayout.svelte';
	import type { KeywordReport } from '$lib/search-keywords';

	let {
		websiteId,
		startDate,
		endDate,
		dateRange,
		actionMessage,
		report = $bindable(),
		detailsOpen = $bindable(false)
	}: {
		websiteId: string;
		startDate: string | null;
		endDate: string | null;
		dateRange: string;
		actionMessage?: string;
		report: KeywordReport | undefined;
		detailsOpen: boolean;
	} = $props();

	let loadFailed = $state(false);
	let attempt = $state(0);
	let searchQuery = $state('');
	let rows = $derived(report?.keywords ?? []);
	let items = $derived(rows.map(({ query, clicks }) => ({ label: query, value: clicks, plainLabel: true })));
	let search = $derived(searchQuery.trim().toLowerCase());
	let filteredRows = $derived(rows.filter(({ query }) => query.toLowerCase().includes(search)));
	let actionQuery = $derived(`&traffic=keywords&dateRange=${encodeURIComponent(dateRange)}`);
	const number = new Intl.NumberFormat('en-US');
	const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 2 });
	const position = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
	const notices = new Map([
		['cancelled', 'Google authorization was cancelled.'],
		['permission', 'Please grant read access to your Search Console data.'],
		['failed', 'Could not connect your Google account. Try again.']
	]);
	let notice = $derived(actionMessage ?? notices.get(page.url.searchParams.get('connection') ?? ''));

	function calendarDate(value: string) {
		const date = new Date(value);
		return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
	}

	$effect(() => {
		void attempt;
		const controller = new AbortController();
		const params = new URLSearchParams();
		if (startDate) params.set('start', calendarDate(startDate));
		if (endDate) params.set('end', calendarDate(endDate));
		report = undefined;
		loadFailed = false;
		void fetch(`/api/websites/${websiteId}/keywords?${params}`, { signal: controller.signal })
			.then(async (response) => {
				if (!response.ok) throw new Error('Could not load keywords');
				const result = (await response.json()) as KeywordReport;
				if (!controller.signal.aborted) report = result;
			})
			.catch(() => {
				if (!controller.signal.aborted) loadFailed = true;
			});
		return () => controller.abort();
	});
</script>

{#snippet connect(label: string, variant: 'default' | 'outline' = 'default')}
	<form method="POST" action="?/connectGoogle{actionQuery}">
		<Button type="submit" size="sm" {variant}>{label}</Button>
	</form>
{/snippet}

<div class="flex h-full min-h-0 flex-col">
	{#if notice}
		<p class="mb-2 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground" role="status">{notice}</p>
	{/if}

	{#if loadFailed || report?.status === 'unavailable'}
		<div class="flex flex-1 flex-col items-center justify-center gap-2 text-center">
			<p class="text-sm text-muted-foreground" role="status">Could not load Google Search keywords.</p>
			<Button size="sm" variant="outline" onclick={() => (attempt += 1)}>Try again</Button>
		</div>
	{:else if !report}
		<div class="flex flex-1 items-center justify-center text-muted-foreground" role="status">
			<Loader2 class="size-5 animate-spin" />
			<span class="sr-only">Loading keywords</span>
		</div>
	{:else if report.status === 'disabled'}
		<p class="m-auto text-center text-sm text-muted-foreground">Google Search Console hasn’t been enabled on this OpenWebTrack instance.</p>
	{:else if report.status === 'disconnected' || report.status === 'reconnect'}
		<div class="m-auto flex max-w-72 flex-col items-center gap-3 text-center">
			<p class="text-sm text-muted-foreground">
				{report.status === 'disconnected'
					? 'Connect Google Search Console to see which searches bring people to this site.'
					: 'Your Google authorization has expired. Reconnect to see search keywords.'}
			</p>
			{@render connect(report.status === 'disconnected' ? 'Connect Google Search Console' : 'Reconnect Google account')}
		</div>
	{:else}
		{@const { property: selectedProperty, properties } = report}
		{#if items.length}
			<div role="group" aria-label="Google search queries by clicks">
				<BarList {items} valueLabel="Clicks" showRevenueDetails={false} />
			</div>
		{:else}
			<p class="m-auto text-center text-sm text-muted-foreground">
				{selectedProperty ? 'No search keywords available for this date range yet.' : 'Your Google account has no Search Console property for this site.'}
			</p>
		{/if}
		<MetricDetailsLayout
			bind:open={detailsOpen}
			title="Keywords"
			{dateRange}
			{searchQuery}
			onSearch={(value) => (searchQuery = value)}
			onOpenChange={(open) => {
				if (!open) searchQuery = '';
			}}
		>
			{#snippet summary()}
				<p>{filteredRows.length} {filteredRows.length === 1 ? 'keyword' : 'keywords'} · Google Search Console</p>
			{/snippet}

			{#if filteredRows.length}
				<div class="divide-y divide-border">
					{#each filteredRows as row (row.query)}
						<div class="flex min-w-0 items-start justify-between gap-4 py-3">
							<div class="min-w-0">
								<p class="font-medium break-words text-foreground">{row.query}</p>
								<p class="mt-0.5 text-xs text-muted-foreground">
									{number.format(row.impressions)} impressions · {percent.format(row.ctr)} CTR · {position.format(row.position)} avg. position
								</p>
								{#if row.previousClicks !== null}
									<p class="mt-0.5 text-xs text-muted-foreground">{number.format(row.previousClicks)} clicks in the previous period</p>
								{/if}
							</div>
							<span class="shrink-0 text-sm font-medium text-foreground tabular-nums">{number.format(row.clicks)} clicks</span>
						</div>
					{/each}
				</div>
			{:else}
				<div class="flex h-48 items-center justify-center text-sm text-muted-foreground">No results found.</div>
			{/if}

			{#snippet footer()}
				{#if selectedProperty}
					<form method="POST" action="?/selectGoogleProperty{actionQuery}" class="flex flex-wrap items-end gap-2">
						<label class="grid min-w-0 gap-1 text-xs text-muted-foreground">
							Search Console property
							<select name="property" class="h-8 max-w-full truncate rounded-md border border-border bg-background px-2 text-sm text-foreground" disabled={properties.length < 2}>
								{#each properties as property (property)}
									<option value={property} selected={selectedProperty === property}>{property}</option>
								{/each}
							</select>
						</label>
						{#if properties.length > 1}
							<Button type="submit" size="sm" variant="secondary">Apply</Button>
						{/if}
					</form>
				{/if}
				<div class="flex flex-wrap justify-end gap-2">
					{@render connect('Switch Google account', 'outline')}
					<form method="POST" action="?/disconnectGoogle{actionQuery}">
						<Button type="submit" variant="ghost" size="sm">Disconnect Google account</Button>
					</form>
				</div>
			{/snippet}
		</MetricDetailsLayout>
	{/if}
</div>
