<script lang="ts">
	import { Loader2 } from 'lucide-svelte';
	import { onMount } from 'svelte';
	import axios from 'axios';
	import MetricDetailsLayout from './MetricDetailsLayout.svelte';
	import { formatCurrency } from '$lib/utils/currency';

	type MetricRow = { label: string; value: number; revenue: number; customers: number; icon?: string };

	let { websiteId, metricType, title, onClose, demoData = null, websiteCurrency = 'USD', dateRange = 'Last 7 days' } = $props();

	let searchQuery = $state('');
	let data = $state<MetricRow[]>([]);
	let loading = $state(true);
	let errorMsg = $state<string | null>(null);
	let open = $state(true);

	let timeout: NodeJS.Timeout;

	const fetchData = async () => {
		loading = true;
		errorMsg = null;
		try {
			if (demoData) {
				data = demoData;
			} else {
				const params = new URLSearchParams({ type: metricType, limit: '100' });
				if (searchQuery) params.append('search', searchQuery);

				const urlParams = new URLSearchParams(window.location.search);
				if (urlParams.has('startDate')) params.append('startDate', urlParams.get('startDate')!);
				if (urlParams.has('endDate')) params.append('endDate', urlParams.get('endDate')!);
				if (urlParams.has('granularity')) params.append('granularity', urlParams.get('granularity')!);

				const response = await axios.get(`/api/websites/${websiteId}/metrics?${params.toString()}`);
				data = response.data;
			}
		} catch (e) {
			console.error(e);
			errorMsg = 'Failed to load data';
		} finally {
			loading = false;
		}
	};

	const handleSearch = (value: string) => {
		searchQuery = value;
		clearTimeout(timeout);
		timeout = setTimeout(() => fetchData(), 300);
	};

	onMount(() => fetchData());

	function handleOpenChange(value: boolean) {
		open = value;
		if (!value) onClose();
	}

	const totalValue = $derived(data.reduce((s, d) => s + d.value, 0));
	const totalRevenue = $derived(data.reduce((s, d) => s + (d.revenue ?? 0), 0));
	const totalCustomers = $derived(data.reduce((s, d) => s + (d.customers ?? 0), 0));

	const getPercentage = (value: number) => {
		if (totalValue === 0) return '0%';
		return Math.round((value / totalValue) * 100) + '%';
	};

	const descriptions: Record<string, string> = {
		channels: 'Where your traffic comes from',
		referrers: 'Who sends you traffic',
		campaigns: 'Your campaign performance',
		pages: 'Your most visited pages',
		countries: 'Where your visitors are',
		browsers: 'Browser distribution',
		operatingSystems: 'Operating system breakdown',
		devices: 'Device types',
		screens: 'Screen resolutions'
	};
</script>

<MetricDetailsLayout bind:open {title} {dateRange} {searchQuery} onSearch={handleSearch} onOpenChange={handleOpenChange}>
	{#snippet summary()}
		<p>
			{#if loading}
				Loading...
			{:else}
				{data.length}
				{data.length === 1 ? 'item' : 'items'}
				{#if totalRevenue > 0}
					· {formatCurrency(totalRevenue, websiteCurrency)} total
				{/if}
				{#if totalCustomers > 0}
					· {totalCustomers.toLocaleString()} {totalCustomers === 1 ? 'customer' : 'customers'}
				{/if}
			{/if}
		</p>
	{/snippet}
	{#if loading}
		<div class="flex h-48 flex-col items-center justify-center gap-3 text-muted-foreground">
			<Loader2 class="h-5 w-5 animate-spin" />
			<p class="text-sm">Loading...</p>
		</div>
	{:else if errorMsg}
		<div class="flex h-48 flex-col items-center justify-center text-destructive">
			<p class="text-sm">{errorMsg}</p>
		</div>
	{:else if data.length === 0}
		<div class="flex h-48 flex-col items-center justify-center text-muted-foreground">
			<p class="text-sm">No results found.</p>
		</div>
	{:else}
		<div class="flex flex-col">
			{#each data as item, i}
				<div class="group flex items-start justify-between gap-4 py-3 {i < data.length - 1 ? 'border-b border-border' : ''}">
					<div class="flex min-w-0 flex-1 items-start gap-3">
						{#if item.icon}
							<img src={item.icon} alt="" class="mt-0.5 h-4 w-4 shrink-0 rounded-sm object-contain" />
						{/if}
						<div class="min-w-0">
							<div class="flex items-center gap-2">
								<span class="font-medium text-foreground">{item.label}</span>
								<span class="text-xs text-muted-foreground">·</span>
								<span class="text-xs text-muted-foreground">{item.value.toLocaleString()} visitors</span>
							</div>
							{#if item.revenue > 0}
								<p class="mt-0.5 text-xs text-muted-foreground">{formatCurrency(item.revenue, websiteCurrency)} revenue</p>
							{/if}
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-3">
						<span class="text-sm font-medium text-foreground tabular-nums">{getPercentage(item.value)}</span>
						{#if item.customers > 0}
							<span class="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-600 dark:text-green-400">
								{((item.customers / item.value) * 100).toFixed(1)}% conv.
							</span>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</MetricDetailsLayout>
