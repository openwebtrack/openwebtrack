<script lang="ts">
	import { Lightbulb, RefreshCw, Search, Loader2, Users, ChevronDown, Check, Settings, TrendingUp, TrendingDown, Minus, Zap, Target, Sparkles, DollarSign, AlertTriangle, X, Bot } from 'lucide-svelte';
	import { getBrowserIcon, getOsIcon, getDeviceIcon, getCountryFlag } from '$lib/utils/icons';
	import { convertCurrencySync } from '$lib/utils/currency';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import VisitorDetailsDialog from '$lib/components/dashboard/VisitorDetailsDialog.svelte';
	import MetricDetailsDialog from '$lib/components/dashboard/MetricDetailsDialog.svelte';
	import BarListCardSkeleton from '$lib/components/dashboard/BarListCardSkeleton.svelte';
	import GranularityPicker from '$lib/components/dashboard/GranularityPicker.svelte';
	import UserListSkeleton from '$lib/components/dashboard/UserListSkeleton.svelte';
	import type { FilterType } from '$lib/components/dashboard/FilterPicker.svelte';
	import DateRangePicker from '$lib/components/dashboard/DateRangePicker.svelte';
	import DashboardChart from '$lib/components/dashboard/DashboardChart.svelte';
	import CrawlerAnalytics from '$lib/components/dashboard/CrawlerAnalytics.svelte';
	import FilterPicker from '$lib/components/dashboard/FilterPicker.svelte';
	import DonutChart from '$lib/components/dashboard/DonutChart.svelte';
	import TabbedCard from '$lib/components/dashboard/TabbedCard.svelte';
	import EventList from '$lib/components/dashboard/EventList.svelte';
	import Skeleton from '$lib/components/dashboard/Skeleton.svelte';
	import UserList from '$lib/components/dashboard/UserList.svelte';
	import BarList from '$lib/components/dashboard/BarList.svelte';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import FunnelPanel from './FunnelPanel.svelte';
	import RealTimeMap from './RealTimeMap.svelte';
	import KeywordsPanel from './KeywordsPanel.svelte';
	import type { KeywordReport } from '$lib/search-keywords';
	import cn from '@/utils/helpers';

	interface Filter {
		type: FilterType;
		value: string;
	}

	interface Stats {
		visitors: number;
		pageviews: number;
		sessions: number;
		avgSessionDuration: number;
		online: number;
		revenue: number;
		revenuePerVisitor?: number;
		conversionRate?: number;
		customers: number;
	}

	interface TimeSeriesPoint {
		date: string;
		visitors: number;
		pageviews: number;
		revenue?: number;
		revenuePerVisitor?: number;
		conversionRate?: number;
		customers?: number;
	}

	interface ApiData {
		stats: Stats;
		topPages: { label: string; value: number; icon?: string }[];
		entryPages: { label: string; value: number; icon?: string }[];
		exitLinks: { label: string; value: number; icon?: string }[];
		topReferrers: { label: string; value: number; icon?: string }[];
		channelData: { label: string; value: number; icon?: string }[];
		customersByChannel?: { label: string; value: number }[];
		revenueByChannel: { label: string; value: number; icon?: string }[];
		campaignData: { label: string; value: number; icon?: string }[];
		customEvents: { type: string; name: string | null; value: number; icon?: string }[];
		deviceStats: { label: string; value: number; icon?: string }[];
		browserStats: { label: string; value: number; icon?: string }[];
		osStats: { label: string; value: number; icon?: string }[];
		deviceTypeStats: { label: string; value: number; icon?: string }[];
		countryStats: { label: string; value: number; icon?: string }[];
		regionStats: { label: string; value: number; icon?: string }[];
		cityStats: { label: string; value: number; icon?: string }[];
		customersByCountry?: { label: string; value: number }[];
		customersByRegion?: { label: string; value: number }[];
		customersByCity?: { label: string; value: number }[];
		customersByOs?: { label: string; value: number }[];
		customersByBrowser?: { label: string; value: number }[];
		customersByDeviceType?: { label: string; value: number }[];
		customersByScreen?: { label: string; value: number }[];
		customersByHostname?: { label: string; value: number }[];
		customersByPage?: { label: string; value: number }[];
		customersByReferrer?: { label: string; value: number }[];
		customersByCampaign?: { label: string; value: number }[];
		customersByEntryPage?: { label: string; value: number }[];
		customersByExitLink?: { label: string; value: number }[];
		revenueByCountry: { label: string; value: number; icon?: string }[];
		revenueByRegion: { label: string; value: number; icon?: string }[];
		revenueByCity: { label: string; value: number; icon?: string }[];
		revenueByOs: { label: string; value: number; icon?: string }[];
		revenueByBrowser: { label: string; value: number; icon?: string }[];
		revenueByDeviceType: { label: string; value: number; icon?: string }[];
		revenueByScreen?: { label: string; value: number; icon?: string }[];
		revenueByHostname: { label: string; value: number; icon?: string }[];
		revenueByPage: { label: string; value: number; icon?: string }[];
		revenueByReferrer?: { label: string; value: number; icon?: string }[];
		revenueByEntryPage?: { label: string; value: number; icon?: string }[];
		revenueByExitLink?: { label: string; value: number; icon?: string }[];
		revenueByCampaign?: { label: string; value: number; icon?: string }[];
		timeSeries: TimeSeriesPoint[];
	}

	interface Visitor {
		visitorId: string;
		name: string | null;
		avatar: string | null;
		isCustomer: boolean | null;
		lastActivityAt: string;
		country: string | null;
		device: string | null;
		os: string | null;
		browser: string | null;
		referrer: string | null;
		region: string | null;
		city: string | null;
		screenWidth: number | null;
		screenHeight: number | null;
		isPwa: boolean | null;
	}

	interface VisitorItem {
		visitorId: string;
		avatar: string;
		name: string;
		isCustomer: boolean;
		countryFlag: string;
		country: string;
		device: string;
		osIcon: string;
		os: string;
		browserIcon: string;
		browser: string;
		sourceIcon: string;
		source: string;
		lastSeen: string;
		lastActivityAt: string;
		region: string | null;
		city: string | null;
		screenWidth: number | null;
		screenHeight: number | null;
		isPwa: boolean | null;
	}

	interface EventItem {
		id: number;
		type: string;
		name: string;
		data: any;
		timestamp: string;
		formattedTime: string;
		visitor: {
			id: string;
			name: string;
			avatar: string;
			country: string;
			countryFlag: string;
			city: string | null;
		};
	}

	interface Website {
		id: string;
		domain: string;
		currency?: string;
	}

	interface WebsiteItem extends Website {
		isOwner?: boolean;
	}

	interface InsightData {
		trend: string;
		trendConfidence: number;
		topDriver: string;
		topDriverConfidence: number;
		quality: string;
		qualityConfidence: number;
		anomalyScore: number;
		revenueTrend: string;
		revenueTrendConfidence: number;
		opportunity: string;
		opportunityConfidence: number;
	}

	interface Props {
		website: Website;
		websites?: WebsiteItem[];
		isOwner?: boolean;
		data: ApiData | null;
		visitors: VisitorItem[];
		events: EventItem[];
		isLoading?: boolean;
		isDataLoading?: boolean;
		isRefreshing?: boolean;
		error?: string | null;
		showWebsiteSwitcher?: boolean;
		isDemo?: boolean;
		onRefresh?: () => void;
		onDateChange?: (range: { start: string; end: string }, value: string) => void;
		onGranularityChange?: (granularity: string) => void;
		onAddFilter?: (type: FilterType, value: string) => void;
		onRemoveFilter?: (index: number) => void;
		onClearFilters?: () => void;
		filters?: Filter[];
		dateRangeValue?: string;
		granularity?: string;
		startDate?: string | null;
		endDate?: string | null;
		insights?: InsightData | null;
		isInsightsLoading?: boolean;
		keywordsActionMessage?: string;
	}

	let {
		website,
		websites = [],
		isOwner = true,
		data: apiData,
		visitors,
		events,
		isLoading = false,
		isDataLoading = false,
		isRefreshing = false,
		error = null,
		showWebsiteSwitcher = true,
		isDemo = false,
		onRefresh,
		onDateChange,
		onGranularityChange,
		onAddFilter,
		onRemoveFilter,
		onClearFilters,
		filters = [],
		dateRangeValue = 'Last 7 days',
		granularity = 'Daily',
		startDate = null,
		endDate = null,
		insights = null,
		isInsightsLoading = false,
		keywordsActionMessage
	}: Props = $props();

	const trendLabels: Record<string, string> = {
		growing: 'Growing',
		declining: 'Declining',
		stable: 'Stable',
		volatile: 'Volatile',
		insufficient_data: 'Needs data'
	};

	const driverLabels: Record<string, string> = {
		organic_search: 'Organic Search',
		social_referral: 'Social',
		paid_campaign: 'Paid Ads',
		direct_traffic: 'Direct',
		email: 'Email',
		referral_other: 'Referral',
		unknown: 'Unknown'
	};

	const qualityLabels: Record<string, string> = {
		'0': 'Low',
		'1': 'Moderate',
		'2': 'High',
		'3': 'Exceptional'
	};

	const revenueTrendLabels: Record<string, string> = {
		outpacing_traffic: 'Outpacing traffic',
		tracking_proportional: 'Proportional',
		lagging_traffic: 'Lagging behind',
		declining: 'Declining',
		no_revenue_data: 'No data'
	};

	const opportunityLabels: Record<string, string> = {
		high_traffic_low_conversion: 'Optimize conversion',
		strong_channel_to_double_down: 'Double down on channel',
		underperforming_referrer: 'Investigate referrer',
		geographic_expansion: 'Expand regions',
		underutilized_content: 'Expand content'
	};

	let showGlobe = $state(false);
	let showCrawlerAnalytics = $state(false);
	let browserActiveTab = $state(0);
	let channelActiveTab = $state(0);
	const keywordsTab = 3;
	let insightsTab = $derived(isDemo ? 3 : 4);
	let showingKeywords = $derived(!isDemo && channelActiveTab === keywordsTab);
	let keywordReport = $state<KeywordReport>();
	let keywordDetailsOpen = $state(false);
	let trafficTabs = $derived([
		'Channel',
		'Referrer',
		'Campaign',
		...(!isDemo ? [{ label: 'Keywords', badge: 'New' }] : []),
		...(insights ? ['Insights'] : [])
	]);
	let previousTrafficTarget: string | undefined;
	$effect(() => {
		const requestedTab = $page.url.searchParams.get('traffic');
		const target = `${website.id}:${requestedTab}`;
		if (!isDemo && target !== previousTrafficTarget && requestedTab === 'keywords') channelActiveTab = keywordsTab;
		previousTrafficTarget = target;
	});
	let pageActiveTab = $state(1);
	let mapActiveTab = $state(0);
	let mainTabActive = $state(0);
	let searchQuery = $state('');
	let selectedVisitor = $state<VisitorItem | null>(null);
	let highlightEventId = $state<number | null>(null);
	let isFetching = $state(false);
	let showMetricDetails = $state(false);
	let showInsightsDetails = $state(false);
	let currentMetricType = $state('');
	let currentMetricTitle = $state('');

	// Sync showGlobe with ?map=true query param
	let prevMapParam: string | null = null;
	$effect(() => {
		const mapParam = $page.url.searchParams.get('map');
		if (mapParam !== prevMapParam) {
			if (mapParam === 'true') {
				showGlobe = true;
			} else if (mapParam === null || mapParam === 'false') {
				showGlobe = false;
			}
			prevMapParam = mapParam;
		}
	});

	// Helper to update URL with map param
	function setMapParam(open: boolean) {
		const url = new URL($page.url);
		if (open) {
			url.searchParams.set('map', 'true');
		} else {
			url.searchParams.delete('map');
		}
		// Use replaceState to avoid adding a new history entry
		goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}

	const openRealTimeMap = () => {
		showGlobe = true;
		setMapParam(true);
	};

	const closeRealTimeMap = () => {
		showGlobe = false;
		setMapParam(false);
	};

	const openMetricDetails = (type: string, title: string) => {
		currentMetricType = type;
		currentMetricTitle = title;
		showMetricDetails = true;
	};

	const openInsightsDetails = () => {
		showInsightsDetails = true;
	};

	let stats = $derived(apiData?.stats || { visitors: 0, pageviews: 0, sessions: 0, avgSessionDuration: 0, online: 0, revenue: 0, revenuePerVisitor: 0, conversionRate: 0, customers: 0 });
	let topPages = $derived(apiData?.topPages || []);
	let entryPages = $derived(apiData?.entryPages || []);
	let exitLinks = $derived(apiData?.exitLinks || []);
	let topReferrers = $derived(apiData?.topReferrers || []);
	let channelData = $derived(apiData?.channelData || []);
	let revenueByChannel = $derived(apiData?.revenueByChannel || []);
	let campaignData = $derived(apiData?.campaignData || []);
	let deviceStats = $derived(apiData?.deviceStats || []);
	let browserStats = $derived(apiData?.browserStats || []);
	let osStats = $derived(apiData?.osStats || []);
	let deviceTypeStats = $derived(apiData?.deviceTypeStats || []);
	let countryStats = $derived(apiData?.countryStats || []);
	let regionStats = $derived(apiData?.regionStats || []);
	let cityStats = $derived(apiData?.cityStats || []);
	let customersByChannel = $derived(apiData?.customersByChannel || []);
	let customersByCountry = $derived(apiData?.customersByCountry || []);
	let customersByRegion = $derived(apiData?.customersByRegion || []);
	let customersByCity = $derived(apiData?.customersByCity || []);
	let customersByOs = $derived(apiData?.customersByOs || []);
	let customersByBrowser = $derived(apiData?.customersByBrowser || []);
	let customersByDeviceType = $derived(apiData?.customersByDeviceType || []);
	let customersByScreen = $derived(apiData?.customersByScreen || []);
	let customersByHostname = $derived(apiData?.customersByHostname || []);
	let customersByPage = $derived(apiData?.customersByPage || []);
	let customersByReferrer = $derived(apiData?.customersByReferrer || []);
	let customersByCampaign = $derived(apiData?.customersByCampaign || []);
	let customersByEntryPage = $derived(apiData?.customersByEntryPage || []);
	let customersByExitLink = $derived(apiData?.customersByExitLink || []);
	let revenueByCountry = $derived(apiData?.revenueByCountry || []);
	let revenueByRegion = $derived(apiData?.revenueByRegion || []);
	let revenueByCity = $derived(apiData?.revenueByCity || []);
	let revenueByOs = $derived(apiData?.revenueByOs || []);
	let revenueByBrowser = $derived(apiData?.revenueByBrowser || []);
	let revenueByDeviceType = $derived(apiData?.revenueByDeviceType || []);
	let revenueByScreen = $derived(apiData?.revenueByScreen || []);
	let revenueByHostname = $derived(apiData?.revenueByHostname || []);
	let revenueByPage = $derived(apiData?.revenueByPage || []);
	let revenueByReferrer = $derived(apiData?.revenueByReferrer || []);
	let revenueByEntryPage = $derived(apiData?.revenueByEntryPage || []);
	let revenueByExitLink = $derived(apiData?.revenueByExitLink || []);
	let revenueByCampaign = $derived(apiData?.revenueByCampaign || []);
	let timeSeries = $derived(apiData?.timeSeries || []);

	let filteredVisitors = $derived(
		visitors.filter((v) => {
			if (searchQuery) {
				const q = searchQuery.toLowerCase();
				if (
					!v.name.toLowerCase().includes(q) &&
					!v.country.toLowerCase().includes(q) &&
					!v.browser.toLowerCase().includes(q) &&
					!v.os.toLowerCase().includes(q) &&
					!v.device.toLowerCase().includes(q)
				) {
					return false;
				}
			}

			for (const filter of filters) {
				if (filter.type === 'country' && !v.country.toLowerCase().includes(filter.value.toLowerCase())) return false;
				if (filter.type === 'browser' && !v.browser.toLowerCase().includes(filter.value.toLowerCase())) return false;
				if (filter.type === 'os' && !v.os.toLowerCase().includes(filter.value.toLowerCase())) return false;
				if (filter.type === 'device' && !v.device.toLowerCase().includes(filter.value.toLowerCase())) return false;
				if (filter.type === 'customer') {
					const isCustomer = filter.value.toLowerCase() === 'yes' || filter.value.toLowerCase() === 'true';
					if (v.isCustomer !== isCustomer) return false;
				}
			}

			return true;
		})
	);

	let filteredEvents = $derived(
		events.filter((e) => {
			if (e.type === 'exit_link') return false;
			if (!searchQuery) return true;
			const q = searchQuery.toLowerCase();
			return e.name.toLowerCase().includes(q) || e.type.toLowerCase().includes(q) || e.visitor.name.toLowerCase().includes(q);
		})
	);

	let hostnameData = $derived([{ label: website.domain, value: stats.visitors, icon: `https://icons.duckduckgo.com/ip3/${website.domain}.ico` }]);

	let websiteCurrency = $derived(website.currency || 'USD');

	let convertedStats = $derived({
		...stats,
		revenue: convertCurrencySync(stats.revenue, 'USD', websiteCurrency),
		revenuePerVisitor: convertCurrencySync(stats.revenuePerVisitor || 0, 'USD', websiteCurrency)
	});

	let convertedRevenueByChannel = $derived(revenueByChannel.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByCountry = $derived(revenueByCountry.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByRegion = $derived(revenueByRegion.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByCity = $derived(revenueByCity.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByOs = $derived(revenueByOs.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByBrowser = $derived(revenueByBrowser.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByDeviceType = $derived(revenueByDeviceType.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByScreen = $derived(revenueByScreen.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByHostname = $derived(revenueByHostname.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByPage = $derived(revenueByPage.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByReferrer = $derived(revenueByReferrer.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByEntryPage = $derived(revenueByEntryPage.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByExitLink = $derived(revenueByExitLink.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));
	let convertedRevenueByCampaign = $derived(revenueByCampaign.map((item) => ({ ...item, value: convertCurrencySync(item.value, 'USD', websiteCurrency) })));

	const channelRevenueItems = $derived(
		channelData.map((channel) => {
			const rev = convertedRevenueByChannel.find((r) => r.label === channel.label);
			return {
				label: channel.label,
				value: rev?.value || 0
			};
		})
	);

	let convertedTimeSeries = $derived(
		timeSeries.map((point) => ({
			...point,
			revenue: convertCurrencySync(point.revenue || 0, 'USD', websiteCurrency),
			revenuePerVisitor: convertCurrencySync(point.revenuePerVisitor || 0, 'USD', websiteCurrency)
		}))
	);

	const refresh = () => {
		isFetching = true;
		onRefresh?.();
		setTimeout(() => {
			isFetching = false;
		}, 500);
	};

	const handleDateChange = (range: { start: string; end: string }, value: string) => {
		onDateChange?.(range, value);
	};

	const handleGranularityChange = (g: string) => {
		onGranularityChange?.(g);
	};

	const handleAddFilter = (type: string, value: string) => {
		onAddFilter?.(type, value);
	};

	const handleRemoveFilter = (index: number) => {
		onRemoveFilter?.(index);
	};

	const handleClearFilters = () => {
		onClearFilters?.();
	};

	const generateDemoVisitorDetails = (visitor: VisitorItem) => {
		const now = new Date();
		const yesterday = new Date(now.getTime() - 86400000);

		return {
			visitor: {
				id: visitor.visitorId,
				name: visitor.name,
				avatar: visitor.avatar,
				isCustomer: visitor.isCustomer,
				firstSeen: yesterday.toISOString(),
				lastSeen: now.toISOString()
			},
			journey: [
				{
					id: 1,
					startedAt: yesterday.toISOString(),
					endedAt: new Date(yesterday.getTime() + 1800000).toISOString(),
					referrer: 'https://google.com',
					utmSource: 'google',
					deviceType: visitor.device,
					os: visitor.os,
					browser: visitor.browser,
					screenWidth: visitor.screenWidth,
					screenHeight: visitor.screenHeight,
					isPwa: visitor.isPwa,
					activities: [
						{
							id: 'act-1',
							activityType: 'pageview',
							pathname: '/',
							timestamp: new Date(yesterday.getTime() + 5000).toISOString()
						},
						{
							id: 'act-2',
							activityType: 'pageview',
							pathname: '/pricing',
							timestamp: new Date(yesterday.getTime() + 60000).toISOString()
						},
						{
							id: 'act-3',
							activityType: 'event',
							name: 'Button Click',
							data: { button: 'view-plans' },
							timestamp: new Date(yesterday.getTime() + 90000).toISOString()
						},
						{
							id: 'act-4',
							activityType: 'pageview',
							pathname: '/features',
							timestamp: new Date(yesterday.getTime() + 120000).toISOString()
						}
					]
				},
				{
					id: 2,
					startedAt: now.toISOString(),
					endedAt: new Date(now.getTime() + 900000).toISOString(),
					referrer: null,
					utmSource: null,
					deviceType: visitor.device,
					os: visitor.os,
					browser: visitor.browser,
					screenWidth: visitor.screenWidth,
					screenHeight: visitor.screenHeight,
					isPwa: visitor.isPwa,
					activities: [
						{
							id: 'act-5',
							activityType: 'pageview',
							pathname: '/dashboard',
							timestamp: new Date(now.getTime() + 10000).toISOString()
						},
						{
							id: 'act-6',
							activityType: 'event',
							name: 'Feature Toggle',
							data: { feature: 'dark-mode' },
							timestamp: new Date(now.getTime() + 45000).toISOString()
						},
						{
							id: 'act-7',
							activityType: 'payment',
							amount: 2900,
							currency: 'USD',
							transactionId: 'demo_txn_' + Math.random().toString(36).substr(2, 9),
							timestamp: new Date(now.getTime() + 120000).toISOString()
						}
					]
				}
			]
		};
	};

	const generateDemoMetricData = (metricType: string): { label: string; value: number; revenue: number; customers: number; icon?: string }[] => {
		const data: Record<string, { label: string; value: number; revenue: number; customers: number; icon?: string }[]> = {
			channels: [
				{ label: 'Organic Search', value: 5234, revenue: 1243800, customers: 312 },
				{ label: 'Direct', value: 3456, revenue: 876500, customers: 198 },
				{ label: 'Social', value: 2341, revenue: 412300, customers: 87 },
				{ label: 'Referral', value: 1876, revenue: 298700, customers: 64 },
				{ label: 'Email', value: 1234, revenue: 567200, customers: 143 }
			],
			referrers: [
				{ label: 'google.com', value: 5234, revenue: 1243800, customers: 312, icon: 'https://icons.duckduckgo.com/ip3/google.com.ico' },
				{ label: 'twitter.com', value: 2341, revenue: 187400, customers: 42, icon: 'https://icons.duckduckgo.com/ip3/twitter.com.ico' },
				{ label: 'github.com', value: 1876, revenue: 93200, customers: 28, icon: 'https://icons.duckduckgo.com/ip3/github.com.ico' },
				{ label: 'linkedin.com', value: 1234, revenue: 312600, customers: 71, icon: 'https://icons.duckduckgo.com/ip3/linkedin.com.ico' },
				{ label: 'reddit.com', value: 876, revenue: 44300, customers: 19, icon: 'https://icons.duckduckgo.com/ip3/reddit.com.ico' }
			],
			campaigns: [
				{ label: 'summer_sale_2024', value: 1234, revenue: 487200, customers: 98 },
				{ label: 'newsletter_jan', value: 876, revenue: 231400, customers: 67 },
				{ label: 'black_friday', value: 654, revenue: 893600, customers: 134 },
				{ label: 'product_launch', value: 432, revenue: 156700, customers: 43 }
			],
			hostnames: [{ label: 'demo.example.com', value: 12580, revenue: 3398500, customers: 804 }],
			pages: [
				{ label: '/', value: 12543, revenue: 0, customers: 0 },
				{ label: '/pricing', value: 3421, revenue: 1243800, customers: 312 },
				{ label: '/features', value: 2890, revenue: 412300, customers: 87 },
				{ label: '/about', value: 1876, revenue: 0, customers: 0 },
				{ label: '/contact', value: 1234, revenue: 98700, customers: 34 }
			],
			entry_pages: [
				{ label: '/', value: 8923, revenue: 0, customers: 0 },
				{ label: '/blog/getting-started', value: 2341, revenue: 187400, customers: 42 },
				{ label: '/pricing', value: 1876, revenue: 934200, customers: 218 },
				{ label: '/features/analytics', value: 1234, revenue: 231600, customers: 54 }
			],
			exit_links: [
				{ label: 'https://github.com', value: 234, revenue: 0, customers: 0 },
				{ label: 'https://twitter.com', value: 187, revenue: 0, customers: 0 },
				{ label: 'https://linkedin.com', value: 123, revenue: 0, customers: 0 }
			],
			countries: [
				{ label: 'United States', value: 4523, revenue: 1876300, customers: 412, icon: getCountryFlag('United States') },
				{ label: 'United Kingdom', value: 2341, revenue: 543200, customers: 134, icon: getCountryFlag('United Kingdom') },
				{ label: 'Germany', value: 1876, revenue: 321400, customers: 87, icon: getCountryFlag('Germany') },
				{ label: 'France', value: 1234, revenue: 198700, customers: 54, icon: getCountryFlag('France') },
				{ label: 'Canada', value: 876, revenue: 234100, customers: 63, icon: getCountryFlag('Canada') },
				{ label: 'Australia', value: 654, revenue: 124800, customers: 41, icon: getCountryFlag('Australia') }
			],
			regions: [
				{ label: 'California', value: 2341, revenue: 743200, customers: 178 },
				{ label: 'New York', value: 1876, revenue: 521400, customers: 124 },
				{ label: 'London', value: 1234, revenue: 312600, customers: 87 },
				{ label: 'Berlin', value: 876, revenue: 198700, customers: 54 },
				{ label: 'Paris', value: 654, revenue: 134200, customers: 38 }
			],
			cities: [
				{ label: 'San Francisco', value: 1234, revenue: 412600, customers: 98 },
				{ label: 'New York', value: 876, revenue: 287400, customers: 67 },
				{ label: 'London', value: 654, revenue: 198700, customers: 54 },
				{ label: 'Berlin', value: 432, revenue: 134200, customers: 38 },
				{ label: 'Paris', value: 321, revenue: 87600, customers: 24 }
			],
			browsers: [
				{ label: 'Chrome', value: 6234, revenue: 1876300, customers: 412, icon: getBrowserIcon('Chrome') },
				{ label: 'Safari', value: 2341, revenue: 654200, customers: 178, icon: getBrowserIcon('Safari') },
				{ label: 'Firefox', value: 1234, revenue: 243100, customers: 67, icon: getBrowserIcon('Firefox') },
				{ label: 'Edge', value: 876, revenue: 187400, customers: 54, icon: getBrowserIcon('Edge') }
			],
			os: [
				{ label: 'Windows', value: 4523, revenue: 1243800, customers: 312, icon: getOsIcon('Windows') },
				{ label: 'macOS', value: 3456, revenue: 987600, customers: 267, icon: getOsIcon('macOS') },
				{ label: 'iOS', value: 1876, revenue: 432100, customers: 98, icon: getOsIcon('iOS') },
				{ label: 'Android', value: 1234, revenue: 198700, customers: 54, icon: getOsIcon('Android') },
				{ label: 'Linux', value: 567, revenue: 134200, customers: 38, icon: getOsIcon('Linux') }
			],
			devices: [
				{ label: 'Desktop', value: 7890, revenue: 2476300, customers: 612, icon: getDeviceIcon('Desktop') },
				{ label: 'Mobile', value: 3456, revenue: 654200, customers: 178, icon: getDeviceIcon('Mobile') },
				{ label: 'Tablet', value: 1234, revenue: 267400, customers: 54, icon: getDeviceIcon('Tablet') }
			],
			screens: [
				{ label: '1920x1080', value: 4523, revenue: 1243800, customers: 312 },
				{ label: '1366x768', value: 2341, revenue: 543200, customers: 134 },
				{ label: '375x812', value: 1876, revenue: 334100, customers: 87 },
				{ label: '1440x900', value: 1234, revenue: 198700, customers: 54 }
			]
		};

		return (
			data[metricType] || [
				{ label: 'Demo Item 1', value: 1234, revenue: 0, customers: 0 },
				{ label: 'Demo Item 2', value: 876, revenue: 0, customers: 0 },
				{ label: 'Demo Item 3', value: 654, revenue: 0, customers: 0 }
			]
		);
	};

	const openVisitorDetails = (event: EventItem) => {
		selectedVisitor = {
			visitorId: event.visitor.id,
			name: event.visitor.name,
			avatar: event.visitor.avatar,
			country: event.visitor.country,
			countryFlag: event.visitor.countryFlag,
			city: event.visitor.city,
			lastSeen: event.formattedTime,
			lastActivityAt: event.timestamp,
			device: 'Unknown',
			os: 'Unknown',
			osIcon: getOsIcon('Unknown'),
			browser: 'Unknown',
			browserIcon: getBrowserIcon('Unknown'),
			source: 'Direct',
			sourceIcon: '',
			region: null,
			screenWidth: null,
			screenHeight: null,
			isPwa: null,
			isCustomer: false
		};
		highlightEventId = event.id;
	};
</script>

<div class="relative min-h-screen overflow-x-clip bg-background pb-36 selection:bg-primary/30">
	{#if isRefreshing}
		<div class="refresh-bar pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-primary/15" role="progressbar" aria-label="Loading data">
			<div class="refresh-bar-fill h-full w-1/3 bg-primary"></div>
		</div>
	{/if}
	<main class="mx-auto max-w-6xl min-w-0 space-y-4 px-4 pt-6 sm:px-6">
		<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
			<div class="flex shrink-0 items-center gap-3">
				<h1 class="text-lg font-medium tracking-tight text-foreground sm:text-xl">Overview</h1>
				{#if isRefreshing && apiData}
					<span class="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-muted-foreground" aria-live="polite">
						<Loader2 class="h-3 w-3 animate-spin" />
						Updating…
					</span>
				{/if}
			</div>
			<div class="flex min-w-0 flex-wrap items-center gap-2">
				<DateRangePicker value={dateRangeValue} onSelect={handleDateChange} />
				<GranularityPicker value={granularity} onSelect={handleGranularityChange} />
				<Button variant="secondary" size="icon" onclick={refresh} disabled={isFetching || isRefreshing} class="shrink-0">
					{#if isFetching || isRefreshing}
						<Loader2 class="h-3.5 w-3.5 animate-spin" />
					{:else}
						<RefreshCw class="h-3.5 w-3.5" />
					{/if}
				</Button>
			</div>
		</div>

		<!-- Filter Bar -->
		<div class="flex flex-wrap items-center gap-2">
			{#if showWebsiteSwitcher && websites.length > 0}
				<Popover.Root>
					<Popover.Trigger
						class="group flex h-[36px] max-w-[220px] cursor-pointer items-center gap-1.5 rounded-full bg-secondary px-3 text-xs font-medium transition-colors hover:bg-accent sm:max-w-none"
					>
						<img src="https://icons.duckduckgo.com/ip3/{website.domain}.ico" alt={website.domain} class="size-3.5 shrink-0" />
						<span class="max-w-[130px] truncate transition-colors group-hover:text-foreground sm:max-w-[220px]">{website.domain}</span>
						{#if !isOwner}
							<Users class="h-3 w-3 text-primary" />
						{/if}
						<ChevronDown class="h-3 w-3 text-muted-foreground" />
					</Popover.Trigger>
					<Popover.Content class="w-56 p-1.5" align="start">
						<div class="mb-1 px-2 py-1 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">Switch website</div>
						<div class="max-h-64 overflow-y-auto">
							{#each websites as site}
								<button
									class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent"
									onclick={() => {
										// Visual-only in demo mode: don't navigate away
										if (isDemo) return;
										if (site.id !== website.id) {
											goto(`/dashboard/${site.id}`);
										}
									}}
								>
									<img src="https://icons.duckduckgo.com/ip3/{site.domain}.ico" alt={site.domain} class="size-3.5 shrink-0" />
									<span class="flex-1 truncate font-medium">{site.domain}</span>
									{#if !site.isOwner}
										<span class="inline-flex items-center gap-0.5 rounded-full bg-secondary px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
											<Users class="h-2 w-2" />
											Shared
										</span>
									{/if}
									{#if site.id === website.id}
										<Check class="h-3.5 w-3.5 text-primary" />
									{/if}
								</button>
							{/each}
						</div>
						{#if isOwner && !isDemo}
							<div class="mt-1 border-t border-border pt-1">
								<button
									class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent"
									onclick={() => goto(`/dashboard/${website.id}/settings`)}
								>
									<Settings class="h-3.5 w-3.5 text-muted-foreground" />
									<span>Website settings</span>
								</button>
							</div>
						{/if}
					</Popover.Content>
				</Popover.Root>
			{/if}

			<FilterPicker
				{filters}
				websiteId={website.id}
				{isDemo}
				{visitors}
				onAdd={(type, value) => handleAddFilter(type, value)}
				onRemove={(index) => handleRemoveFilter(index)}
				onClear={() => handleClearFilters()}
			/>

			<Button variant="ghost" onclick={openRealTimeMap}>
				<svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24">
					<path
						fill="currentColor"
						d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10s10-4.49 10-10S17.51 2 12 2M4 12c0-.9.16-1.76.43-2.57L6 11l2 2v2l2 2l1 1v1.93c-3.94-.49-7-3.86-7-7.93m14.33 4.87c-.65-.53-1.64-.87-2.33-.87v-1c0-1.1-.9-2-2-2h-4v-3c1.1 0 2-.9 2-2V7h1c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41c0 1.83-.63 3.52-1.67 4.87"
					/>
				</svg>
				Map
			</Button>
			{#if !isDemo}
				<Button variant={showCrawlerAnalytics ? 'secondary' : 'ghost'} aria-expanded={showCrawlerAnalytics} aria-controls={showCrawlerAnalytics ? 'crawler-analytics' : undefined} onclick={() => (showCrawlerAnalytics = !showCrawlerAnalytics)}>
					<Bot class="size-3.5" /> Crawlers
				</Button>
			{/if}
		</div>

		{#if showCrawlerAnalytics && !isDemo}
			{#key website.id}
				<CrawlerAnalytics websiteId={website.id} {startDate} {endDate} {isOwner} />
			{/key}
		{/if}

		{#if isLoading && !apiData}
			<div class="glass-card rounded-2xl p-6">
				<div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
					{#each Array(6) as _}
						<div class="glass-card rounded-2xl p-4">
							<Skeleton class="mb-2 h-2.5 w-16" />
							<Skeleton class="h-5 w-20" />
						</div>
					{/each}
				</div>
				<Skeleton class="h-[300px] w-full rounded-xl" />
			</div>

			<div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
				<div class="glass-card flex h-[400px] flex-col overflow-hidden rounded-2xl">
					<div class="flex items-center gap-1 border-b border-border px-4 py-2.5">
						<Skeleton class="h-6 w-16 rounded-full" />
						<Skeleton class="h-6 w-16 rounded-full" />
						<Skeleton class="h-6 w-16 rounded-full" />
					</div>
					<div class="flex flex-1 items-center justify-center p-4">
						<Skeleton class="h-48 w-48 rounded-full" />
					</div>
				</div>

				<BarListCardSkeleton />
			</div>

			<div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
				<BarListCardSkeleton />
				<BarListCardSkeleton />
			</div>

			<div>
				<UserListSkeleton />
			</div>
		{:else if error && !apiData}
			<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
				<Lightbulb class="mb-2 h-6 w-6 opacity-40" />
				<p class="text-sm">{error}</p>
				<button onclick={refresh} class="mt-3 rounded-full bg-secondary px-4 py-1.5 text-xs font-medium transition-colors hover:bg-accent"> Try again </button>
			</div>
		{:else}
			<div class={cn('space-y-4 transition-opacity duration-200', isRefreshing && 'pointer-events-none opacity-50')} aria-busy={isRefreshing}>
				{#if error}
					<div class="flex items-center justify-between rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
						<span>Couldn't load updated data: {error}. Showing previous results.</span>
						<button onclick={refresh} class="font-medium underline hover:text-destructive/80">Retry</button>
					</div>
				{/if}

				<div>
					<DashboardChart timeSeries={convertedTimeSeries} stats={convertedStats} granularity={granularity.toLowerCase() as 'hourly' | 'daily' | 'weekly' | 'monthly'} {websiteCurrency} />
				</div>

				<div class="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
					<TabbedCard
						tabs={trafficTabs}
						activeTab={channelActiveTab}
						onTabChange={(i) => {
							channelActiveTab = i;
							keywordDetailsOpen = false;
							keywordReport = undefined;
						}}
						onDetails={showingKeywords && keywordReport?.status !== 'ready' ? undefined : () => {
							if (showingKeywords) keywordDetailsOpen = true;
							else if (channelActiveTab === 0) openMetricDetails('channels', 'Channels');
							else if (channelActiveTab === 1) openMetricDetails('referrers', 'Referrers');
							else if (channelActiveTab === 2) openMetricDetails('campaigns', 'Campaigns');
							else if (channelActiveTab === insightsTab && insights) openInsightsDetails();
						}}
						count={showingKeywords ? null : stats.visitors}
						class={cn('h-[340px]', channelActiveTab === insightsTab && 'h-[420px]')}
					>
						{#if channelActiveTab === 0}
							<BarList items={channelData} revenueItems={channelRevenueItems} customerItems={customersByChannel} {websiteCurrency} />
						{:else if channelActiveTab === 1}
							{#if topReferrers.length > 0}
								<BarList items={topReferrers} revenueItems={convertedRevenueByReferrer} customerItems={customersByReferrer} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No referrers yet.</p>
								</div>
							{/if}
						{:else if channelActiveTab === 2}
							{#if campaignData.length > 0}
								<BarList items={campaignData} revenueItems={convertedRevenueByCampaign} customerItems={customersByCampaign} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No campaign data yet.</p>
								</div>
							{/if}
						{:else if showingKeywords}
							<KeywordsPanel
								websiteId={website.id}
								{startDate}
								{endDate}
								dateRange={dateRangeValue}
								actionMessage={keywordsActionMessage}
								bind:report={keywordReport}
								bind:detailsOpen={keywordDetailsOpen}
							/>
						{:else if channelActiveTab === insightsTab && insights}
							<div class="flex flex-col gap-0.5">
								{#each [{ label: 'Trend', value: trendLabels[insights.trend] || insights.trend, confidence: insights.trendConfidence, icon: insights.trend === 'growing' ? 'trending_up' : insights.trend === 'declining' ? 'trending_down' : insights.trend === 'volatile' ? 'volatile' : 'stable', color: insights.trend === 'growing' ? 'text-green-500' : insights.trend === 'declining' ? 'text-red-500' : insights.trend === 'volatile' ? 'text-yellow-500' : 'text-muted-foreground' }, { label: 'Traffic Source', value: driverLabels[insights.topDriver] || insights.topDriver, confidence: insights.topDriverConfidence, icon: 'target', color: 'text-blue-500' }, { label: 'Quality', value: qualityLabels[insights.quality] || insights.quality, confidence: insights.qualityConfidence, icon: 'sparkles', color: 'text-purple-500' }, { label: 'Revenue', value: revenueTrendLabels[insights.revenueTrend] || insights.revenueTrend, confidence: insights.revenueTrendConfidence, icon: 'dollar', color: 'text-emerald-500' }, { label: 'Opportunity', value: opportunityLabels[insights.opportunity] || insights.opportunity, confidence: insights.opportunityConfidence, icon: 'target', color: 'text-amber-500' }, { label: 'Anomaly', value: insights.anomalyScore > 0.6 ? 'Detected' : 'None', confidence: insights.anomalyScore, icon: insights.anomalyScore > 0.6 ? 'alert' : 'check', color: insights.anomalyScore > 0.6 ? 'text-red-500' : 'text-green-500' }] as insight}
									<div class="group relative flex h-8 items-center overflow-hidden rounded-lg transition-colors hover:bg-accent">
										<div
											class="absolute inset-y-0 left-0 bg-primary/10 transition-all duration-300 ease-out group-hover:bg-primary/15"
											style="width: {insight.confidence * 100}%"
										></div>
										<div class="relative z-10 flex w-full items-center justify-between px-3">
											<div class="flex min-w-0 items-center gap-2">
												<span class="truncate text-xs font-medium text-muted-foreground">{insight.label}</span>
											</div>
											<div class="flex shrink-0 items-center gap-2">
												<span class="text-xs {insight.color}">{insight.value}</span>
												<span class="text-[10px] text-muted-foreground tabular-nums">{Math.round(insight.confidence * 100)}%</span>
											</div>
										</div>
									</div>
								{/each}
								<div class="mt-2 flex items-center justify-end">
									<span class="text-[10px] text-muted-foreground/60">Powered by Jev</span>
								</div>
							</div>
						{:else if channelActiveTab === insightsTab && isInsightsLoading}
							<div class="flex h-64 items-center justify-center">
								<Loader2 class="h-6 w-6 animate-spin text-muted-foreground" />
							</div>
						{:else}
							<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
								<p class="text-sm">No insights available.</p>
							</div>
						{/if}
					</TabbedCard>

					<TabbedCard
						tabs={['Hostname', 'Page', 'Entry page', 'Exit link']}
						activeTab={pageActiveTab}
						onTabChange={(i) => (pageActiveTab = i)}
						onDetails={() => {
							const types = ['hostnames', 'pages', 'entry_pages', 'exit_links'];
							const titles = ['Hostnames', 'Pages', 'Entry Pages', 'Exit Links'];
							openMetricDetails(types[pageActiveTab], titles[pageActiveTab]);
						}}
						count={stats.pageviews}
						class="h-[339px]"
					>
						{#if pageActiveTab === 0}
							<BarList items={hostnameData} revenueItems={convertedRevenueByHostname} customerItems={customersByHostname} {websiteCurrency} />
						{:else if pageActiveTab === 1}
							{#if topPages.length > 0}
								<BarList items={topPages} revenueItems={convertedRevenueByPage} customerItems={customersByPage} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No pageviews yet.</p>
								</div>
							{/if}
						{:else if pageActiveTab === 2}
							{#if entryPages.length > 0}
								<BarList items={entryPages} revenueItems={convertedRevenueByEntryPage} customerItems={customersByEntryPage} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No entry pages yet.</p>
								</div>
							{/if}
						{:else if pageActiveTab === 3}
							{#if exitLinks.length > 0}
								<BarList items={exitLinks} revenueItems={convertedRevenueByExitLink} customerItems={customersByExitLink} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No exit links tracked.</p>
								</div>
							{/if}
						{/if}
					</TabbedCard>
				</div>

				<div class="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
					<TabbedCard
						tabs={['Country', 'Region', 'City']}
						activeTab={mapActiveTab}
						onTabChange={(i: number) => (mapActiveTab = i)}
						onDetails={() => {
							const types = ['countries', 'regions', 'cities'];
							const titles = ['Countries', 'Regions', 'Cities'];
							openMetricDetails(types[mapActiveTab], titles[mapActiveTab]);
						}}
						count={stats.visitors}
						class="h-[339px]"
					>
						{#if mapActiveTab === 0}
							{#if countryStats.length > 0}
								<BarList items={countryStats} revenueItems={convertedRevenueByCountry} customerItems={customersByCountry} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No country data yet.</p>
								</div>
							{/if}
						{:else if mapActiveTab === 1}
							{#if regionStats.length > 0}
								<BarList items={regionStats} revenueItems={convertedRevenueByRegion} customerItems={customersByRegion} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No region data yet.</p>
								</div>
							{/if}
						{:else if mapActiveTab === 2}
							{#if cityStats.length > 0}
								<BarList items={cityStats} revenueItems={convertedRevenueByCity} customerItems={customersByCity} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No city data yet.</p>
								</div>
							{/if}
						{/if}
					</TabbedCard>

					<TabbedCard
						tabs={['Browser', 'OS', 'Device', 'Screen']}
						activeTab={browserActiveTab}
						onTabChange={(i: number) => (browserActiveTab = i)}
						onDetails={() => {
							const types = ['browsers', 'os', 'devices', 'screens'];
							const titles = ['Browsers', 'Operating Systems', 'Device Types', 'Screen Resolutions'];
							openMetricDetails(types[browserActiveTab], titles[browserActiveTab]);
						}}
						count={stats.visitors}
						class="h-[339px]"
					>
						{#if browserActiveTab === 0}
							{#if browserStats.length > 0}
								<BarList items={browserStats} revenueItems={convertedRevenueByBrowser} customerItems={customersByBrowser} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No browser data yet.</p>
								</div>
							{/if}
						{:else if browserActiveTab === 1}
							{#if osStats.length > 0}
								<BarList items={osStats} revenueItems={convertedRevenueByOs} customerItems={customersByOs} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No OS data yet.</p>
								</div>
							{/if}
						{:else if browserActiveTab === 2}
							{#if deviceTypeStats.length > 0}
								<BarList items={deviceTypeStats} revenueItems={convertedRevenueByDeviceType} customerItems={customersByDeviceType} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No device data yet.</p>
								</div>
							{/if}
						{:else if browserActiveTab === 3}
							{#if deviceStats.length > 0}
								<BarList items={deviceStats} revenueItems={convertedRevenueByScreen} customerItems={customersByScreen} {websiteCurrency} />
							{:else}
								<div class="flex h-64 flex-col items-center justify-center text-muted-foreground">
									<p class="text-sm">No screen data yet.</p>
								</div>
							{/if}
						{/if}
					</TabbedCard>
				</div>

				<div>
					{#snippet headerRight()}
						<div class="relative min-w-20 grow basis-20 sm:w-full sm:max-w-32 sm:grow-0 sm:basis-auto md:max-w-full">
							<Search class="absolute top-1/2 left-2.5 h-3 -translate-y-1/2 text-muted-foreground" />
							<Input type="text" bind:value={searchQuery} placeholder="Search..." class="h-7 rounded-full pl-7 text-xs" />
						</div>
					{/snippet}
					<TabbedCard
						tabs={['Visitors', 'Events', 'Funnels']}
						activeTab={mainTabActive}
						onTabChange={(i) => (mainTabActive = i)}
						headerRight={mainTabActive !== 2 ? headerRight : undefined}
						class={cn('min-h-[500px]', mainTabActive === 2 && 'min-h-screen! md:min-h-[500px]!')}
					>
						{#if mainTabActive === 0}
							<UserList items={filteredVisitors} onVisitorClick={(visitor: VisitorItem) => (selectedVisitor = visitor)} />
						{:else if mainTabActive === 1}
							<EventList items={filteredEvents} onEventClick={openVisitorDetails} />
						{:else}
							<FunnelPanel websiteId={website.id} {startDate} {endDate} {dateRangeValue} {isOwner} {isDemo} />
						{/if}
					</TabbedCard>
				</div>
			</div>
		{/if}
	</main>

	{#if selectedVisitor}
		<VisitorDetailsDialog
			websiteId={website.id}
			visitor={selectedVisitor}
			{highlightEventId}
			demoData={isDemo ? generateDemoVisitorDetails(selectedVisitor) : null}
			onClose={() => {
				selectedVisitor = null;
				highlightEventId = null;
			}}
		/>
	{/if}

	{#if showMetricDetails}
		<MetricDetailsDialog
			websiteId={website.id}
			metricType={currentMetricType}
			title={currentMetricTitle}
			demoData={isDemo ? generateDemoMetricData(currentMetricType) : null}
			{websiteCurrency}
			dateRange={dateRangeValue}
			onClose={() => (showMetricDetails = false)}
		/>
	{/if}

	{#if showInsightsDetails && insights}
		<Dialog.Root open={true} onOpenChange={(v) => !v && (showInsightsDetails = false)}>
			<Dialog.Content class="flex max-h-[85vh] max-w-lg flex-col overflow-hidden rounded-2xl border-0 bg-background p-0 shadow-lg" showCloseButton={false}>
				<div class="flex items-start justify-between px-6 pt-6 pb-2">
					<div>
						<h2 class="text-xl font-semibold text-foreground">Insights</h2>
						<p class="mt-1 text-sm text-muted-foreground">{dateRangeValue}</p>
					</div>
					<button onclick={() => (showInsightsDetails = false)} class="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
						<X class="h-4 w-4" />
					</button>
				</div>

				<div class="px-6 pb-3">
					<p class="text-sm text-muted-foreground">6 insights analyzed · Powered by Jev</p>
				</div>

				<div class="flex-1 overflow-y-auto px-6 pb-6">
					<div class="flex flex-col">
						<div class="border-b border-border py-3">
							<div class="flex items-center justify-between">
								<div>
									<span class="font-medium text-foreground">Traffic Trend</span>
									<span class="ml-2 text-xs text-muted-foreground">· {Math.round(insights.trendConfidence * 100)}% confidence</span>
								</div>
								<span
									class="text-sm font-medium {insights.trend === 'growing'
										? 'text-green-500'
										: insights.trend === 'declining'
											? 'text-red-500'
											: insights.trend === 'volatile'
												? 'text-yellow-500'
												: 'text-foreground'}">{trendLabels[insights.trend] || insights.trend}</span
								>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">Analysis of visitor and pageview patterns over time.</p>
						</div>

						<div class="border-b border-border py-3">
							<div class="flex items-center justify-between">
								<div>
									<span class="font-medium text-foreground">Primary Traffic Source</span>
									<span class="ml-2 text-xs text-muted-foreground">· {Math.round(insights.topDriverConfidence * 100)}% confidence</span>
								</div>
								<span class="text-sm font-medium text-foreground">{driverLabels[insights.topDriver] || insights.topDriver}</span>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">The main channel driving visitors to your website.</p>
						</div>

						<div class="border-b border-border py-3">
							<div class="flex items-center justify-between">
								<div>
									<span class="font-medium text-foreground">Visitor Quality</span>
									<span class="ml-2 text-xs text-muted-foreground">· {Math.round(insights.qualityConfidence * 100)}% confidence</span>
								</div>
								<span class="text-sm font-medium text-foreground">{qualityLabels[insights.quality] || insights.quality}</span>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">Engagement level based on session duration and conversion signals.</p>
						</div>

						<div class="border-b border-border py-3">
							<div class="flex items-center justify-between">
								<div>
									<span class="font-medium text-foreground">Revenue Trend</span>
									<span class="ml-2 text-xs text-muted-foreground">· {Math.round(insights.revenueTrendConfidence * 100)}% confidence</span>
								</div>
								<span class="text-sm font-medium text-foreground">{revenueTrendLabels[insights.revenueTrend] || insights.revenueTrend}</span>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">How revenue is trending relative to traffic volume.</p>
						</div>

						<div class="border-b border-border py-3">
							<div class="flex items-center justify-between">
								<div>
									<span class="font-medium text-foreground">Growth Opportunity</span>
									<span class="ml-2 text-xs text-muted-foreground">· {Math.round(insights.opportunityConfidence * 100)}% confidence</span>
								</div>
								<span class="text-sm font-medium text-foreground">{opportunityLabels[insights.opportunity] || insights.opportunity}</span>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">The highest-impact area for improvement.</p>
						</div>

						<div class="py-3">
							<div class="flex items-center justify-between">
								<div>
									<span class="font-medium text-foreground">Anomaly Detection</span>
									<span class="ml-2 text-xs text-muted-foreground">· {Math.round(insights.anomalyScore * 100)}% score</span>
								</div>
								<span class="text-sm font-medium {insights.anomalyScore > 0.6 ? 'text-red-500' : 'text-green-500'}">{insights.anomalyScore > 0.6 ? 'Detected' : 'None'}</span>
							</div>
							<p class="mt-1 text-xs text-muted-foreground">Unusual patterns in traffic or referral sources.</p>
						</div>
					</div>
				</div>
			</Dialog.Content>
		</Dialog.Root>
	{/if}

	{#if showGlobe}
		<RealTimeMap websiteId={website.id} {visitors} {events} websiteDomain={website.domain} onlineCount={stats.online} {isDataLoading} {startDate} {endDate} onClose={closeRealTimeMap} />
	{/if}
</div>

<style>
	.refresh-bar-fill {
		animation: refresh-bar-slide 1.1s ease-in-out infinite;
	}

	@keyframes refresh-bar-slide {
		0% {
			transform: translateX(-100%);
		}
		100% {
			transform: translateX(300%);
		}
	}
</style>
