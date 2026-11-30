<script lang="ts">
	import { page } from '$app/state';
	import { Loader2, Scan } from 'lucide-svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import type { KeywordReport } from '$lib/search-keywords';

	let {
		websiteId,
		startDate,
		endDate,
		dateRange,
		actionMessage
	}: {
		websiteId: string;
		startDate: string | null;
		endDate: string | null;
		dateRange: string;
		actionMessage?: string;
	} = $props();

	let report = $state<KeywordReport>();
	let loadFailed = $state(false);
	let attempt = $state(0);
	let detailsOpen = $state(false);
	let rows = $derived(report?.keywords ?? []);
	let maxClicks = $derived(Math.max(1, ...rows.map(({ clicks, previousClicks }) => Math.max(clicks, previousClicks ?? 0))));
	let hasComparison = $derived(rows.some(({ previousClicks }) => previousClicks !== null && previousClicks > 0));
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
		{#if rows.length}
			<div class="mb-1.5 flex items-center justify-between px-2.5 text-xs font-medium text-muted-foreground" aria-hidden="true">
				<span>Search query</span>
				<span>Clicks</span>
			</div>
			<ul class="min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="Google search queries by clicks">
				{#each rows as row (row.query)}
					<li
						class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md hover:bg-accent/40"
						title={row.previousClicks === null ? row.query : `${row.query} · Previous period: ${number.format(row.previousClicks)} clicks`}
					>
						<div class="relative isolate flex h-6 min-w-0 items-center gap-2 overflow-hidden rounded-md px-2.5">
							<div class="absolute inset-y-0 left-0 -z-10 rounded-r-md bg-sky-500/25" style:width={`${(row.clicks / maxClicks) * 100}%`}></div>
							{#if row.previousClicks}
								<div class="absolute inset-y-0 left-0 -z-10 rounded-r-md border border-dashed border-primary/60" style:width={`${(row.previousClicks / maxClicks) * 100}%`}></div>
							{/if}
							<img src="https://icons.duckduckgo.com/ip3/google.com.ico" alt="" referrerpolicy="no-referrer" class="size-4 shrink-0 rounded-full bg-white object-contain p-px" />
							<span class="truncate text-xs font-medium sm:text-sm">{row.query}</span>
						</div>
						<span class="pr-2.5 text-xs font-medium tabular-nums sm:text-sm">{number.format(row.clicks)}<span class="sr-only"> clicks</span></span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="m-auto text-center text-sm text-muted-foreground">
				{report.property ? 'No search keywords available for this date range yet.' : 'Your Google account has no Search Console property for this site.'}
			</p>
		{/if}
		<footer class="mt-auto flex min-h-8 flex-wrap items-center justify-between gap-2 pt-1">
			<span class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
				{#if hasComparison}
					<span class="w-3 border-t border-dashed border-primary/80"></span>
					Previous period
				{/if}
			</span>
			<Button size="sm" variant="ghost" onclick={() => (detailsOpen = true)}>
				<Scan class="size-3" />
				{rows.length ? 'Details' : 'Manage connection'}
			</Button>
		</footer>

		<Dialog.Root bind:open={detailsOpen}>
			<Dialog.Content class="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
				<Dialog.Header>
					<Dialog.Title>Google Search keywords</Dialog.Title>
					<Dialog.Description>Finalized Search Console data for the selected date range.</Dialog.Description>
				</Dialog.Header>
				{#if report.property}
					<form method="POST" action="?/selectGoogleProperty{actionQuery}" class="flex flex-wrap items-end gap-2">
						<label class="grid min-w-0 gap-1 text-xs text-muted-foreground">
							Search Console property
							<select name="property" class="h-8 max-w-full truncate rounded-md border border-border bg-background px-2 text-sm text-foreground" disabled={report.properties.length < 2}>
								{#each report.properties as property (property)}
									<option value={property} selected={report.property === property}>{property}</option>
								{/each}
							</select>
						</label>
						{#if report.properties.length > 1}
							<Button type="submit" size="sm" variant="secondary">Apply</Button>
						{/if}
					</form>
				{/if}
				{#if rows.length}
					<div class="overflow-x-auto">
						<table class="w-full text-xs" aria-label="Search keyword metrics">
							<thead class="border-b border-border text-muted-foreground">
								<tr>
									{#each ['Search query', 'Clicks', 'Impressions', 'CTR', 'Avg. position', ...(hasComparison ? ['Previous clicks'] : [])] as label (label)}
										<th scope="col" class="px-2 py-2 text-right font-medium whitespace-nowrap first:text-left">{label}</th>
									{/each}
								</tr>
							</thead>
							<tbody class="divide-y divide-border">
								{#each rows as row (row.query)}
									<tr>
										<th scope="row" class="px-2 py-2 text-left font-medium">{row.query}</th>
										<td class="px-2 py-2 text-right tabular-nums">{number.format(row.clicks)}</td>
										<td class="px-2 py-2 text-right tabular-nums">{number.format(row.impressions)}</td>
										<td class="px-2 py-2 text-right tabular-nums">{percent.format(row.ctr)}</td>
										<td class="px-2 py-2 text-right tabular-nums">{position.format(row.position)}</td>
										{#if hasComparison}
											<td class="px-2 py-2 text-right tabular-nums">{row.previousClicks === null ? '—' : number.format(row.previousClicks)}</td>
										{/if}
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
				<Dialog.Footer>
					{@render connect('Switch Google account', 'outline')}
					<form method="POST" action="?/disconnectGoogle{actionQuery}">
						<Button type="submit" variant="ghost" size="sm">Disconnect Google account</Button>
					</form>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
</div>
