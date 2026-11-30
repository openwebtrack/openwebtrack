export type SearchKeyword = {
	query: string;
	clicks: number;
	impressions: number;
	ctr: number;
	position: number;
	previousClicks: number | null;
};

export type KeywordReport = {
	properties: string[];
	property: string | null;
	keywords: SearchKeyword[];
	status: 'ready' | 'disabled' | 'disconnected' | 'reconnect' | 'unavailable';
};
