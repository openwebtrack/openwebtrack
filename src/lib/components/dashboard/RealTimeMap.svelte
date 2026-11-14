<script lang="ts">
	import 'maplibre-gl/dist/maplibre-gl.css';
	import { X, Monitor, Smartphone, Globe, Users, MousePointerClick, PanelLeftOpen, PanelLeftClose, History, Radio } from 'lucide-svelte';
	import Logo from '$lib/components/Logo.svelte';
	import { generateAvatarUrl, generateVisitorName } from '$lib/utils/visitor';
	import getCountryCode from '$lib/utils/country-mapping';
	import { getFlagUrl } from '$lib/utils/icons';
	import { onMount, onDestroy } from 'svelte';
	import { fade } from 'svelte/transition';
	import * as maplibregl from 'maplibre-gl';
	import { avatarSrc } from '$lib/utils/avatar';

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

	interface Props {
		websiteId: string;
		visitors: VisitorItem[];
		events: EventItem[];
		websiteDomain: string;
		onlineCount?: number;
		isDataLoading?: boolean;
		startDate?: string | null;
		endDate?: string | null;
		onClose: () => void;
	}

	interface ApiVisitor {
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

	let { websiteId, visitors, events, websiteDomain, onlineCount = 0, isDataLoading = false, startDate = null, endDate = null, onClose }: Props = $props();

	let sidebarOpen = $state(false);
	let mapMode = $state<'realtime' | 'history'>('realtime');
	let historyVisitors = $state<VisitorItem[]>([]);
	let historyEvents = $state<EventItem[]>([]);
	let isHistoryLoading = $state(false);
	let historyLoadedKey = $state<string | null>(null);
	let historyError = $state<string | null>(null);

	// Country centroid coordinates [lng, lat]
	const countryCoords: Record<string, [number, number]> = {
		Afghanistan: [67.709953, 33.93911],
		Albania: [20.168331, 41.153332],
		Algeria: [1.659626, 28.033886],
		Angola: [17.873887, -11.202692],
		Argentina: [-63.616672, -38.416097],
		Armenia: [45.038189, 40.069099],
		Australia: [133.775136, -25.274398],
		Austria: [14.550072, 47.516231],
		Azerbaijan: [47.576927, 40.143105],
		Bahrain: [50.637772, 26.0275],
		Bangladesh: [90.356331, 23.684994],
		Belarus: [27.953389, 53.709807],
		Belgium: [4.469936, 50.503887],
		Bolivia: [-64.9909854, -16.290154],
		Bosnia: [17.679076, 43.915886],
		Brazil: [-51.92528, -14.235004],
		Bulgaria: [25.48583, 42.733883],
		Cambodia: [104.990963, 12.565679],
		Cameroon: [12.354722, 3.848033],
		Canada: [-96.821582, 56.130366],
		Chile: [-71.542969, -35.675147],
		China: [104.195397, 35.86166],
		Colombia: [-74.297333, 4.570868],
		Croatia: [15.2, 45.1],
		Cuba: [-77.781167, 21.521757],
		'Czech Republic': [15.472962, 49.817492],
		Czechia: [15.472962, 49.817492],
		Denmark: [9.501785, 56.26392],
		Ecuador: [-78.183406, -1.831239],
		Egypt: [30.802498, 26.820553],
		Ethiopia: [40.489673, 9.145],
		Finland: [25.748151, 61.92411],
		France: [2.213749, 46.227638],
		Georgia: [43.356892, 42.315407],
		Germany: [10.451526, 51.165691],
		Ghana: [-1.023194, 7.946527],
		Greece: [21.824312, 39.074208],
		Guatemala: [-90.230759, 15.783471],
		Honduras: [-86.241905, 15.199999],
		Hungary: [19.503304, 47.162494],
		India: [78.96288, 20.593684],
		Indonesia: [113.921327, -0.789275],
		Iran: [53.688046, 32.427908],
		Iraq: [43.679291, 33.223191],
		Ireland: [-8.24389, 53.41291],
		Israel: [34.851612, 31.046051],
		Italy: [12.56738, 41.87194],
		Japan: [138.252924, 36.204824],
		Jordan: [36.238414, 30.585164],
		Kazakhstan: [66.923684, 48.019573],
		Kenya: [37.906193, -0.023559],
		Kuwait: [47.481766, 29.31166],
		Libya: [17.228331, 26.3351],
		Lithuania: [23.881275, 55.169438],
		Luxembourg: [6.129583, 49.815273],
		Malaysia: [101.975766, 4.210484],
		Mexico: [-102.552784, 23.634501],
		Morocco: [-7.09262, 31.791702],
		Netherlands: [5.291266, 52.132633],
		'New Zealand': [174.885971, -40.900557],
		Nigeria: [8.675277, 9.081999],
		Norway: [8.468946, 60.472024],
		Pakistan: [69.345116, 30.375321],
		Peru: [-75.015152, -9.189967],
		Philippines: [121.774017, 12.879721],
		Poland: [19.145136, 51.919438],
		Portugal: [-8.224454, 39.399872],
		Qatar: [51.183884, 25.354826],
		Romania: [24.96676, 45.943161],
		Russia: [105.318756, 61.52401],
		'Saudi Arabia': [45.079162, 23.885942],
		Serbia: [21.005859, 44.016521],
		Singapore: [103.819836, 1.352083],
		Slovakia: [19.699024, 48.669026],
		Slovenia: [14.995463, 46.151241],
		'South Africa': [22.937506, -30.559482],
		'South Korea': [127.766922, 35.907757],
		Spain: [-3.74922, 40.463667],
		Sweden: [18.643501, 60.128161],
		Switzerland: [8.227512, 46.818188],
		Syria: [38.996815, 34.802075],
		Taiwan: [120.960515, 23.69781],
		Thailand: [100.992541, 15.870032],
		Tunisia: [9.537499, 33.886917],
		Turkey: [35.243322, 38.963745],
		Türkiye: [35.243322, 38.963745],
		Ukraine: [31.16558, 48.379433],
		'United Arab Emirates': [53.847818, 23.424076],
		'United Kingdom': [-3.435973, 55.378051],
		UK: [-3.435973, 55.378051],
		'United States': [-95.712891, 37.09024],
		USA: [-95.712891, 37.09024],
		Uruguay: [-55.765835, -32.522779],
		Uzbekistan: [64.585262, 41.377491],
		Venezuela: [-66.58973, 6.42375],
		Vietnam: [108.277199, 14.058324],
		Yemen: [48.516388, 15.552727],
		Zimbabwe: [29.154857, -19.015438]
	};

	function getCoords(visitor: VisitorItem): [number, number] | null {
		const country = visitor.country;
		if (!country || country === 'Unknown') return null;
		if (countryCoords[country]) return countryCoords[country];
		const key = Object.keys(countryCoords).find((k) => k.toLowerCase() === country.toLowerCase());
		return key ? countryCoords[key] : null;
	}

	const formatTime = (dateStr: string) => {
		const date = new Date(dateStr);
		const now = new Date();
		const isToday = date.toDateString() === now.toDateString();
		const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
		return isToday ? `Today at ${time}` : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' at ' + time;
	};

	// Escape untrusted values (tracking payloads are attacker-controlled) before building HTML strings.
	const esc = (value: unknown): string =>
		String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

	const getSourceDomain = (referrer: string | null) => {
		if (!referrer) return { hostname: 'Direct', domain: websiteDomain };
		try {
			const url = new URL(referrer);
			return { hostname: url.hostname, domain: url.hostname };
		} catch {
			return { hostname: 'Direct', domain: websiteDomain };
		}
	};

	const mapVisitor = (v: ApiVisitor): VisitorItem => {
		const countryCode = getCountryCode(v.country);
		const source = getSourceDomain(v.referrer);

		return {
			visitorId: v.visitorId,
			avatar: v.avatar || generateAvatarUrl(v.visitorId),
			name: v.name || generateVisitorName(v.visitorId),
			isCustomer: v.isCustomer || false,
			countryFlag: getFlagUrl(countryCode),
			country: v.country || 'Unknown',
			device: v.device || 'Desktop',
			osIcon: '',
			os: v.os || 'Unknown',
			browserIcon: '',
			browser: v.browser || 'Unknown',
			sourceIcon: `https://icons.duckduckgo.com/ip3/${source.domain}.ico`,
			source: source.hostname,
			lastSeen: formatTime(v.lastActivityAt),
			lastActivityAt: v.lastActivityAt,
			region: v.region,
			city: v.city,
			screenWidth: v.screenWidth,
			screenHeight: v.screenHeight,
			isPwa: v.isPwa
		};
	};

	const mapEvent = (event: Omit<EventItem, 'formattedTime'>): EventItem => ({
		...event,
		formattedTime: formatTime(event.timestamp)
	});

	const historyRangeKey = $derived(`${websiteId}:${startDate ?? ''}:${endDate ?? ''}`);

	let realtimeVisitors = $derived(
		visitors.filter((v) => {
			if (!v.lastActivityAt) return false;
			try {
				const lastActivity = new Date(v.lastActivityAt).getTime();
				if (isNaN(lastActivity)) return false;
				const now = Date.now();
				const fiveMinutes = 5 * 60 * 1000;
				return now - lastActivity <= fiveMinutes;
			} catch {
				return false;
			}
		})
	);

	let effectiveVisitors = $derived(mapMode === 'history' ? historyVisitors : realtimeVisitors);
	let visibleEvents = $derived(mapMode === 'history' ? historyEvents : events);
	let visibleCount = $derived(mapMode === 'history' ? historyVisitors.length : effectiveVisitors.length);

	let referrerCounts = $derived(() => {
		const map: Record<string, number> = {};
		for (const v of effectiveVisitors) {
			const key = v.source || 'Direct';
			map[key] = (map[key] || 0) + 1;
		}
		return Object.entries(map)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 4);
	});

	let countryCounts = $derived(() => {
		const map: Record<string, { count: number; flag: string }> = {};
		for (const v of effectiveVisitors) {
			const key = v.country || 'Unknown';
			if (!map[key]) map[key] = { count: 0, flag: v.countryFlag };
			map[key].count++;
		}
		return Object.entries(map)
			.sort((a, b) => b[1].count - a[1].count)
			.slice(0, 4)
			.map(([country, { count, flag }]) => ({ country, count, flag }));
	});

	let deviceCounts = $derived(() => {
		const map: Record<string, number> = {};
		for (const v of effectiveVisitors) {
			const key = v.device || 'Desktop';
			map[key] = (map[key] || 0) + 1;
		}
		return Object.entries(map)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 3);
	});

	let recentEvents = $derived(visibleEvents.slice(0, 8));

	let mapContainer: HTMLDivElement;
	let map: maplibregl.Map | null = null;
	let markerData: Array<{ element: HTMLElement; lng: number; lat: number; popup: maplibregl.Popup; dx?: number; dy?: number }> = [];
	let activePopup: maplibregl.Popup | null = null;
	let isMapLoaded = $state(false);
	let showLoading = $derived(!isMapLoaded || (mapMode === 'realtime' ? isDataLoading : isHistoryLoading));

	async function loadHistoryData(force = false) {
		if (!force && historyLoadedKey === historyRangeKey) return;

		isHistoryLoading = true;
		historyError = null;

		const visitorParams = new URLSearchParams();
		if (startDate) visitorParams.set('startDate', startDate);
		if (endDate) visitorParams.set('endDate', endDate);
		visitorParams.set('limit', '1000');
		visitorParams.set('t', Date.now().toString());

		const eventParams = new URLSearchParams();
		if (startDate) eventParams.set('startDate', startDate);
		if (endDate) eventParams.set('endDate', endDate);
		eventParams.set('limit', '100');
		eventParams.set('t', Date.now().toString());

		try {
			const [visitorsRes, eventsRes] = await Promise.all([
				fetch(`/api/websites/${websiteId}/visitors?${visitorParams.toString()}`),
				fetch(`/api/websites/${websiteId}/events?${eventParams.toString()}`)
			]);

			if (!visitorsRes.ok || !eventsRes.ok) {
				throw new Error('Failed to load history');
			}

			const visitorsData: ApiVisitor[] = await visitorsRes.json();
			const eventsData: Omit<EventItem, 'formattedTime'>[] = await eventsRes.json();

			historyVisitors = visitorsData.map(mapVisitor);
			historyEvents = eventsData.map(mapEvent);
			historyLoadedKey = historyRangeKey;
		} catch (e) {
			historyError = e instanceof Error ? e.message : 'Failed to load history';
			historyVisitors = [];
			historyEvents = [];
		} finally {
			isHistoryLoading = false;
		}
	}

	function clearMarkers() {
		for (const { element, popup } of markerData) {
			element.remove();
			popup.remove();
		}
		markerData = [];
		activePopup = null;
	}

	function getHemisphereVisibility(lng: number, lat: number): number {
		if (!map) return 1;
		const center = map.getCenter();
		const λ1 = (center.lng * Math.PI) / 180;
		const φ1 = (center.lat * Math.PI) / 180;
		const λ2 = (lng * Math.PI) / 180;
		const φ2 = (lat * Math.PI) / 180;
		const dot = Math.sin(φ1) * Math.sin(φ2) + Math.cos(φ1) * Math.cos(φ2) * Math.cos(λ2 - λ1);
		if (dot <= 0.15) return 0;
		if (dot >= 0.5) return 1;
		return (dot - 0.15) / (0.5 - 0.15);
	}

	function updateMarkerPositions() {
		if (!map) return;
		const container = map.getContainer();
		const containerRect = container.getBoundingClientRect();

		for (const { element, lng, lat, popup, dx = 0, dy = 0 } of markerData) {
			const opacity = getHemisphereVisibility(lng, lat);
			if (opacity <= 0) {
				element.style.display = 'none';
				popup.remove();
				continue;
			}

			const base = map.project([lng, lat]);
			const point = { x: base.x + dx, y: base.y + dy };
			const margin = 50;
			if (point.x < -margin || point.x > containerRect.width + margin || point.y < -margin || point.y > containerRect.height + margin) {
				element.style.display = 'none';
				popup.remove();
				continue;
			}

			element.style.display = 'block';
			element.style.opacity = String(opacity);
			element.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
			element.style.left = '0';
			element.style.top = '0';
		}
	}

	const ZOOM_THRESHOLD = 5;
	// Visitors share their country's centroid, so they are fanned out in a
	// sunflower spiral in screen pixels (constant spacing at any zoom).
	const SPIRAL_SPACING = 22;
	const MAX_MARKERS_PER_COUNTRY = 40;
	const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

	function spiralOffset(index: number): { dx: number; dy: number } {
		if (index === 0) return { dx: 0, dy: 0 };
		const r = SPIRAL_SPACING * Math.sqrt(index + 0.5);
		const theta = index * GOLDEN_ANGLE;
		return { dx: Math.cos(theta) * r, dy: Math.sin(theta) * r };
	}

	function openPopupAt(popup: maplibregl.Popup, lng: number, lat: number, dx = 0, dy = 0) {
		if (!map) return;
		if (getHemisphereVisibility(lng, lat) <= 0) return;
		if (activePopup && activePopup !== popup) {
			activePopup.remove();
		}
		const base = map.project([lng, lat]);
		popup.setLngLat(map.unproject([base.x + dx, base.y + dy])).addTo(map);
		activePopup = popup;
	}

	function addVisitorMarkers() {
		if (!map) return;
		clearMarkers();

		const mapContainerEl = map.getContainer();
		const currentZoom = map.getZoom();
		const isClustered = currentZoom < ZOOM_THRESHOLD;

		if (isClustered) {
			// Group visitors by country and show count bubbles
			const countryGroups: Record<string, { visitors: VisitorItem[]; coords: [number, number] }> = {};

			for (const visitor of effectiveVisitors) {
				const coords = getCoords(visitor);
				if (!coords) continue;
				const country = visitor.country || 'Unknown';
				if (!countryGroups[country]) {
					countryGroups[country] = { visitors: [], coords };
				}
				countryGroups[country].visitors.push(visitor);
			}

			for (const [country, { visitors: countryVisitors, coords }] of Object.entries(countryGroups)) {
				const [lng, lat] = coords;
				const count = countryVisitors.length;
				const flag = countryVisitors[0]?.countryFlag;
				const size = Math.min(24 + count * 2, 42);

				const el = document.createElement('div');
				el.className = 'cluster-marker';
				el.innerHTML = `
					<div class="cluster-inner" style="width:${size}px;height:${size}px;">
						${flag ? `<img src="${esc(flag)}" alt="${esc(country)}" class="cluster-flag" />` : ''}
						<span class="cluster-count">+${count}</span>
					</div>
					<div class="cluster-pulse" style="width:${size}px;height:${size}px;"></div>
				`;

				const visitorsListHtml = countryVisitors
					.slice(0, 5)
					.map(
						(v) => `
					<div class="popup-visitor-row">
						<img src="${esc(avatarSrc(v.avatar))}" class="popup-avatar" />
						<span>${esc(v.name)}</span>
					</div>
				`
					)
					.join('');
				const moreCount = count > 5 ? `<div class="popup-more">+${count - 5} more</div>` : '';

				const popup = new maplibregl.Popup({
					offset: 16,
					closeButton: false,
					className: 'visitor-popup'
				}).setHTML(`
					<div class="popup-inner">
						<div class="popup-header">
							${flag ? `<img src="${esc(flag)}" class="popup-flag" />` : ''}
							<span class="popup-name">${esc(country)}</span>
							<span class="popup-count">(${count} ${mapMode === 'history' ? 'visitors' : 'online'})</span>
						</div>
						${visitorsListHtml}
						${moreCount}
					</div>
				`);

				el.addEventListener('click', (e) => {
					e.stopPropagation();
					const opacity = getHemisphereVisibility(lng, lat);
					if (opacity <= 0) return;
					if (activePopup && activePopup !== popup) {
						activePopup.remove();
					}
					popup.setLngLat([lng, lat]).addTo(map!);
					activePopup = popup;
				});

				mapContainerEl.appendChild(el);
				markerData.push({ element: el, lng, lat, popup });
			}
		} else {
			// Show individual visitor markers
			const countryGroups: Record<string, { visitors: VisitorItem[]; coords: [number, number] }> = {};

			for (const visitor of effectiveVisitors) {
				const coords = getCoords(visitor);
				if (!coords) continue;
				const country = visitor.country || 'Unknown';
				if (!countryGroups[country]) {
					countryGroups[country] = { visitors: [], coords };
				}
				countryGroups[country].visitors.push(visitor);
			}

			for (const [country, { visitors: countryVisitors, coords }] of Object.entries(countryGroups)) {
				const [lng, lat] = coords;
				const overflow = countryVisitors.length > MAX_MARKERS_PER_COUNTRY;
				const shown = overflow ? countryVisitors.slice(0, MAX_MARKERS_PER_COUNTRY - 1) : countryVisitors;

				shown.forEach((visitor, i) => {
					const { dx, dy } = spiralOffset(i);

					const el = document.createElement('div');
					el.className = 'visitor-marker';
					el.innerHTML = `
						<div class="marker-inner">
							<img src="${esc(avatarSrc(visitor.avatar))}" alt="${esc(visitor.name)}" />
						</div>
						<div class="marker-pulse"></div>
					`;

					const popup = new maplibregl.Popup({
						offset: 16,
						closeButton: false,
						className: 'visitor-popup'
					}).setHTML(`
						<div class="popup-inner">
							<div class="popup-header">
								<img src="${esc(avatarSrc(visitor.avatar))}" class="popup-avatar" />
								<span class="popup-name">${esc(visitor.name)}</span>
							</div>
							<div class="popup-row">
								${visitor.countryFlag ? `<img src="${esc(visitor.countryFlag)}" class="popup-flag" />` : ''}
								<span>${visitor.city ? esc(visitor.city) + ', ' : ''}${esc(visitor.country)}</span>
							</div>
							<div class="popup-row">
								<span class="popup-label">Device:</span> <span>${esc(visitor.device)}</span>
							</div>
							<div class="popup-row">
								<img src="${esc(visitor.sourceIcon)}" class="popup-icon" onerror="this.style.display='none'" />
								<span>${esc(visitor.source)}</span>
							</div>
						</div>
					`);

					el.addEventListener('click', (e) => {
						e.stopPropagation();
						openPopupAt(popup, lng, lat, dx, dy);
					});

					mapContainerEl.appendChild(el);
					markerData.push({ element: el, lng, lat, popup, dx, dy });
				});

				if (overflow) {
					const rest = countryVisitors.slice(shown.length);
					const { dx, dy } = spiralOffset(shown.length);
					const flag = countryVisitors[0]?.countryFlag;

					const el = document.createElement('div');
					el.className = 'cluster-marker';
					el.innerHTML = `
						<div class="cluster-inner" style="width:36px;height:36px;">
							${flag ? `<img src="${esc(flag)}" alt="${esc(country)}" class="cluster-flag" />` : ''}
							<span class="cluster-count">+${rest.length}</span>
						</div>
					`;

					const restListHtml = rest
						.slice(0, 5)
						.map(
							(v) => `
						<div class="popup-visitor-row">
							<img src="${esc(avatarSrc(v.avatar))}" class="popup-avatar" />
							<span>${esc(v.name)}</span>
						</div>
					`
						)
						.join('');
					const moreCount = rest.length > 5 ? `<div class="popup-more">+${rest.length - 5} more</div>` : '';

					const popup = new maplibregl.Popup({
						offset: 16,
						closeButton: false,
						className: 'visitor-popup'
					}).setHTML(`
						<div class="popup-inner">
							<div class="popup-header">
								${flag ? `<img src="${esc(flag)}" class="popup-flag" />` : ''}
								<span class="popup-name">${esc(country)}</span>
								<span class="popup-count">(${countryVisitors.length} ${mapMode === 'history' ? 'visitors' : 'online'})</span>
							</div>
							${restListHtml}
							${moreCount}
						</div>
					`);

					el.addEventListener('click', (e) => {
						e.stopPropagation();
						openPopupAt(popup, lng, lat, dx, dy);
					});

					mapContainerEl.appendChild(el);
					markerData.push({ element: el, lng, lat, popup, dx, dy });
				}
			}
		}

		updateMarkerPositions();
	}

	onMount(() => {
		document.body.style.overflow = 'hidden';
		isMapLoaded = false;

		// ✅ No API token needed - OpenFreeMap is fully free & open source
		map = new maplibregl.Map({
			container: mapContainer,
			style: 'https://tiles.openfreemap.org/styles/dark',
			zoom: 2.8,
			center: [10, 25],
			attributionControl: false
		});

		// Enable globe projection after map loads
		map.on('load', () => {
			if (!map) return;
			isMapLoaded = true;

			// Set globe projection
			map.setProjection({ type: 'globe' });

			// Theme-matched map surfaces (new ink theme: bg #191919, card #212121)
			if (map.getLayer('background')) {
				map.setPaintProperty('background', 'background-color', '#191919');
			}
			if (map.getLayer('water')) {
				map.setPaintProperty('water', 'fill-color', '#212121');
			}

			// Space/atmosphere fog - warm amber horizon to match --chart-1 primary
			map.setSky({
				'sky-color': '#191919',
				'sky-horizon-blend': 0.5,
				'horizon-color': '#4a3a28',
				'horizon-fog-blend': 0.1,
				'fog-color': '#191919',
				'fog-ground-blend': 0.9
			});

			addVisitorMarkers();
		});

		map.on('render', updateMarkerPositions);
		map.on('zoomend', () => addVisitorMarkers());

		let rotateId: ReturnType<typeof setInterval>;
		let userInteracting = false;

		map.on('mousedown', () => {
			userInteracting = true;
		});
		map.on('mouseup', () => {
			userInteracting = false;
		});

		const spinGlobe = () => {
			if (!map || userInteracting) return;
			const center = map.getCenter();
			center.lng -= 0.15;
			map.easeTo({ center, duration: 100, easing: (n) => n });
		};
		rotateId = setInterval(spinGlobe, 100);

		return () => {
			clearInterval(rotateId);
		};
	});

	onDestroy(() => {
		document.body.style.overflow = '';
		clearMarkers();
		map?.remove();
		map = null;
	});

	$effect(() => {
		if (map && effectiveVisitors) {
			const loaded = map.isStyleLoaded();
			if (loaded) addVisitorMarkers();
		}
	});

	$effect(() => {
		if (mapMode === 'history') {
			loadHistoryData();
		}
	});

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Fullscreen overlay -->
<div class="fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-[#191919]" role="dialog" aria-modal="true" aria-label="Real-time visitor map" transition:fade={{ duration: 300 }}>
	<!-- Map - full bleed -->
	<div bind:this={mapContainer} class="absolute inset-0 h-screen w-screen"></div>

	{#if showLoading}
		<div class="absolute inset-0 z-997 flex flex-col items-center justify-center gap-3 bg-[#191919]/90 backdrop-blur-sm">
			<div class="h-10 w-10 animate-spin rounded-full border-2 border-primary/20 border-t-primary"></div>
			<p class="text-sm font-medium text-foreground">{mapMode === 'history' ? 'Loading history map...' : 'Loading real-time map...'}</p>
		</div>
	{/if}

	<!-- Close button -->
	<button
		class="absolute top-4 right-4 z-999 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/80 text-muted-foreground backdrop-blur-md transition-colors hover:bg-accent hover:text-foreground"
		aria-label="Close map"
		onclick={onClose}
	>
		<X class="h-4 w-4" />
	</button>

	<!-- Top-left header pill -->
	<div class="absolute top-4 left-4 z-999 flex items-center gap-3 rounded-2xl border border-border bg-card/85 px-3 py-2 shadow-resting backdrop-blur-md">
		<span class="flex h-1.5 w-1.5 rounded-full bg-green-400 shadow-[0_0_6px_#4ade80]"></span>
		<img src="https://icons.duckduckgo.com/ip3/{websiteDomain}.ico" alt={websiteDomain} class="h-4 w-4 rounded" onerror={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')} />
		<span class="text-sm font-medium text-foreground">{websiteDomain}</span>
		<div class="mx-1 h-3.5 w-px bg-border"></div>
		<Users class="h-3.5 w-3.5" style="color: var(--chart-1)" />
		<span class="text-sm text-muted-foreground">
			<span class="font-medium text-foreground">{visibleCount}</span>
			{mapMode === 'history' ? ' visitors' : ' online'}
		</span>
	</div>

	<div class="absolute top-16 left-4 z-999 flex items-center gap-1 rounded-2xl border border-border bg-card/85 p-1 shadow-resting backdrop-blur-md md:top-4 md:left-1/2 md:-translate-x-1/2">
		<button
			class:mode-active={mapMode === 'realtime'}
			class="mode-toggle flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
			onclick={() => (mapMode = 'realtime')}
		>
			<Radio class="h-3.5 w-3.5" />
			Real-time
		</button>
		<button
			class:mode-active={mapMode === 'history'}
			class="mode-toggle flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
			onclick={() => (mapMode = 'history')}
		>
			<History class="h-3.5 w-3.5" />
			History
		</button>
	</div>

	<!-- Toggle button for sidebar (mobile) -->
	<button
		class="sidebar-toggle absolute top-28 left-4 z-999 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/80 text-muted-foreground backdrop-blur-md transition-colors hover:bg-accent hover:text-foreground md:hidden"
		aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
		onclick={() => (sidebarOpen = !sidebarOpen)}
	>
		{#if sidebarOpen}
			<PanelLeftClose class="h-4 w-4" />
		{:else}
			<PanelLeftOpen class="h-4 w-4" />
		{/if}
	</button>

	<!-- Overlay for mobile when sidebar is open -->
	{#if sidebarOpen}
		<button
			class="sidebar-overlay fixed inset-0 z-998 bg-background/60 backdrop-blur-sm md:hidden"
			aria-label="Close sidebar"
			onclick={() => (sidebarOpen = false)}
			transition:fade={{ duration: 200 }}
		></button>
	{/if}

	<!-- Sidebar with stats and live feed -->
	<div class="sidebar-container" class:sidebar-open={sidebarOpen}>
		<!-- Top-left stats column -->
		<div class="flex w-56 flex-col gap-2 pt-14">
			<div class="rounded-2xl border border-border bg-card/85 px-3 py-2 shadow-resting backdrop-blur-md">
				<div class="mb-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">Referrers</div>
				<div class="flex flex-col gap-1">
					{#if referrerCounts().length === 0}
						<div class="flex items-center gap-2">
							<span class="text-xs text-muted-foreground">No referrer data</span>
						</div>
					{/if}

					{#each referrerCounts() as [source, count]}
						<div class="flex items-center gap-2">
							<img
								src="https://icons.duckduckgo.com/ip3/{source}.ico"
								alt={source}
								class="h-3 w-3 shrink-0 rounded-sm"
								onerror={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
							/>
							<span class="max-w-28 truncate text-xs text-muted-foreground">{source}</span>
							<span class="ml-auto text-xs font-medium text-foreground">({count})</span>
						</div>
					{/each}
				</div>
			</div>

			<div class="rounded-2xl border border-border bg-card/85 px-3 py-2 shadow-resting backdrop-blur-md">
				<div class="mb-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">Countries</div>
				<div class="flex flex-col gap-1">
					{#if countryCounts().length === 0}
						<div class="flex items-center gap-2">
							<span class="text-xs text-muted-foreground">No country data</span>
						</div>
					{/if}

					{#each countryCounts() as { country, count, flag }}
						<div class="flex items-center gap-2">
							{#if flag}
								<img src={flag} alt={country} class="h-3 w-4 shrink-0 rounded-[2px]" />
							{:else}
								<Globe class="h-3 w-3 shrink-0 text-muted-foreground" />
							{/if}
							<span class="max-w-28 truncate text-xs text-muted-foreground">{country}</span>
							<span class="ml-auto text-xs font-medium text-foreground">({count})</span>
						</div>
					{/each}
				</div>
			</div>

			<div class="rounded-2xl border border-border bg-card/85 px-3 py-2 shadow-resting backdrop-blur-md">
				<div class="mb-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">Devices</div>
				<div class="flex flex-col gap-1">
					{#if deviceCounts().length === 0}
						<div class="flex items-center gap-2">
							<span class="text-xs text-muted-foreground">No device data</span>
						</div>
					{/if}

					{#each deviceCounts() as [device, count]}
						<div class="flex items-center gap-2">
							{#if device?.toLowerCase().includes('mobile') || device?.toLowerCase().includes('phone')}
								<Smartphone class="h-3 w-3 shrink-0 text-muted-foreground" />
							{:else}
								<Monitor class="h-3 w-3 shrink-0 text-muted-foreground" />
							{/if}
							<span class="text-xs text-muted-foreground">{device}</span>
							<span class="ml-auto text-xs font-medium text-foreground">({count})</span>
						</div>
					{/each}
				</div>
			</div>
		</div>

		<!-- Bottom-left live feed -->
		<div class="mt-auto w-64 pb-4">
			<div class="rounded-2xl border border-border bg-card/85 p-3 shadow-resting backdrop-blur-md">
				<div class="mb-2 flex items-center gap-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
					<MousePointerClick class="h-3 w-3" />
					{mapMode === 'history' ? 'Activity history' : 'Live activity'}
				</div>
				<div class="flex max-h-44 flex-col gap-2 overflow-y-auto">
					{#if historyError && mapMode === 'history'}
						<div class="flex items-center gap-2">
							<span class="text-xs text-red-300/80">{historyError}</span>
						</div>
					{/if}

					{#if recentEvents.length === 0}
						<div class="flex items-center gap-2">
							<span class="text-xs text-muted-foreground">{mapMode === 'history' ? 'No history for this range' : 'No recent activity'}</span>
						</div>
					{/if}

					{#each recentEvents as event (event.id)}
						<div class="flex items-start gap-2">
							<img src={avatarSrc(event.visitor.avatar)} alt={event.visitor.name} class="mt-0.5 h-6 w-6 shrink-0 rounded-full" />
							<div class="min-w-0">
								<div class="flex items-center gap-1.5">
									{#if event.visitor.countryFlag}
										<img src={event.visitor.countryFlag} alt={event.visitor.country} class="h-2.5 w-3.5 rounded-[2px]" />
									{/if}
									<span class="truncate text-xs font-medium text-foreground">{event.visitor.name}</span>
								</div>
								<div class="truncate text-[11px] text-muted-foreground">
									{#if event.type === 'pageview'}
										visited {event.name}
									{:else}
										{event.name || event.type}
									{/if}
								</div>
							</div>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>

	<!-- Bottom-right OpenWebTrack branding -->
	<div class="absolute right-4 bottom-4 z-999">
		<a href="https://openwebtrack.one" target="_blank" class="flex items-center gap-2 md:gap-3">
			<Logo class="h-4 w-4 text-primary md:h-6 md:w-6" />
			<span class="text-xs font-bold tracking-tight md:text-sm">OpenWebTrack</span>
		</a>
	</div>
</div>

<style>
	.mode-toggle.mode-active {
		background: color-mix(in oklch, var(--chart-1) 18%, transparent);
		color: white;
	}

	:global(.visitor-marker) {
		position: absolute;
		top: 0;
		left: 0;
		width: 36px;
		height: 36px;
		cursor: pointer;
		transform-origin: center center;
		will-change: transform;
		pointer-events: auto;
		z-index: 100;
	}

	:global(.marker-inner) {
		position: relative;
		z-index: 2;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		overflow: hidden;
		background: var(--color-secondary);
		border: 2px solid color-mix(in oklch, var(--chart-1) 80%, transparent);
		box-shadow: 0 0 10px color-mix(in oklch, var(--chart-1) 45%, transparent);
		transition: transform 0.2s;
	}

	:global(.visitor-marker:hover .marker-inner) {
		transform: scale(1.15);
		border-color: var(--chart-1);
		box-shadow: 0 0 18px color-mix(in oklch, var(--chart-1) 80%, transparent);
	}

	:global(.marker-inner img) {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	:global(.marker-pulse) {
		position: absolute;
		inset: -4px;
		border-radius: 50%;
		border: 2px solid color-mix(in oklch, var(--chart-1) 50%, transparent);
		animation: pulse-ring 2s ease-out infinite;
	}

	@keyframes pulse-ring {
		0% {
			transform: scale(0.85);
			opacity: 0.8;
		}
		70% {
			transform: scale(1.3);
			opacity: 0;
		}
		100% {
			transform: scale(1.3);
			opacity: 0;
		}
	}

	:global(.visitor-popup .maplibregl-popup-content) {
		background: color-mix(in oklch, var(--card) 92%, transparent);
		border: 1px solid color-mix(in oklch, var(--border) 60%, transparent);
		border-radius: 12px;
		padding: 10px 12px;
		color: var(--card-foreground);
		font-family: inherit;
		min-width: 160px;
		backdrop-filter: blur(12px);
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
		z-index: 200;
	}

	:global(.maplibregl-popup) {
		z-index: 200;
	}

	:global(.visitor-popup .maplibregl-popup-tip) {
		border-top-color: color-mix(in oklch, var(--card) 92%, transparent) !important;
	}

	:global(.popup-inner) {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	:global(.popup-header) {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 2px;
	}

	:global(.popup-avatar) {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.3);
	}

	:global(.popup-name) {
		font-size: 13px;
		font-weight: 600;
		color: var(--card-foreground);
	}

	:global(.popup-row) {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: var(--muted-foreground);
	}

	:global(.popup-flag) {
		width: 16px;
		height: 12px;
		border-radius: 2px;
	}

	:global(.popup-icon) {
		width: 14px;
		height: 14px;
		border-radius: 2px;
	}

	:global(.popup-label) {
		color: rgba(255, 255, 255, 0.4);
	}

	:global(.cluster-marker) {
		position: absolute;
		top: 0;
		left: 0;
		cursor: pointer;
		transform-origin: center center;
		will-change: transform;
		pointer-events: auto;
		z-index: 100;
	}

	:global(.cluster-inner) {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		background: var(--color-secondary);
		border: 2px solid var(--chart-1);
		box-shadow: 0 0 10px color-mix(in oklch, var(--chart-1) 50%, transparent);
		transition:
			transform 0.2s,
			box-shadow 0.2s;
		overflow: hidden;
	}

	:global(.cluster-marker:hover .cluster-inner) {
		transform: scale(1.12);
		box-shadow: 0 0 24px color-mix(in oklch, var(--chart-1) 80%, transparent);
	}

	:global(.cluster-flag) {
		width: 100%;
		height: 100%;
		object-fit: cover;
		border-radius: 50%;
		opacity: 0.5;
		position: absolute;
		inset: 0;
	}

	:global(.cluster-count) {
		position: relative;
		z-index: 3;
		font-size: 11px;
		font-weight: 800;
		color: #fff;
		text-shadow:
			0 1px 4px rgba(0, 0, 0, 1),
			0 0 2px rgba(0, 0, 0, 0.9);
		letter-spacing: -0.3px;
	}

	:global(.cluster-pulse) {
		position: absolute;
		inset: -4px;
		border-radius: 50%;
		border: 2px solid color-mix(in oklch, var(--chart-1) 50%, transparent);
		animation: pulse-ring 2s ease-out infinite;
	}

	:global(.popup-visitor-row) {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: var(--card-foreground);
	}

	:global(.popup-count) {
		font-size: 11px;
		color: var(--muted-foreground);
		font-weight: 400;
	}

	:global(.popup-more) {
		font-size: 11px;
		color: var(--chart-1);
		text-align: center;
		padding-top: 2px;
	}

	:global(.maplibregl-ctrl-logo) {
		display: none !important;
	}

	.sidebar-container {
		position: absolute;
		top: 0;
		left: 0;
		bottom: 0;
		z-index: 999;
		display: flex;
		flex-direction: column;
		padding: 1rem;
		transform: translateX(0);
		transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
	}

	@media (max-width: 768px) {
		.sidebar-container {
			transform: translateX(-110%);
		}

		.sidebar-container.sidebar-open {
			transform: translateX(0);
		}
	}

	.sidebar-overlay {
		cursor: pointer;
	}
</style>
