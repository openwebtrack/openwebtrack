import { Tooltip, type ChartType, type TooltipPositionerFunction } from 'chart.js';

declare module 'chart.js' {
	interface TooltipPositionerMap {
		followMouse: TooltipPositionerFunction<ChartType>;
	}
}

Tooltip.positioners.followMouse = (_elements, eventPosition) => eventPosition;

export const dashboardTooltipPosition = 'followMouse';
