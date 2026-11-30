<script lang="ts">
	import { Search, X } from 'lucide-svelte';
	import type { Snippet } from 'svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';

	let {
		open = $bindable(false),
		title,
		dateRange,
		searchQuery,
		onSearch,
		onOpenChange,
		summary,
		children,
		footer
	}: {
		open: boolean;
		title: string;
		dateRange: string;
		searchQuery: string;
		onSearch: (value: string) => void;
		onOpenChange?: (open: boolean) => void;
		summary: Snippet;
		children: Snippet;
		footer?: Snippet;
	} = $props();
</script>

<Dialog.Root bind:open {onOpenChange}>
	<Dialog.Content class="flex max-h-[85vh] max-w-lg flex-col overflow-hidden rounded-2xl border-0 bg-background p-0 shadow-lg" showCloseButton={false}>
		<div class="flex items-start justify-between px-6 pt-6 pb-2">
			<div>
				<Dialog.Title class="text-xl leading-7 font-semibold text-foreground">{title}</Dialog.Title>
				<Dialog.Description class="mt-1 text-sm text-muted-foreground">{dateRange}</Dialog.Description>
			</div>
			<Dialog.Close aria-label="Close" class="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
				<X class="size-4" />
			</Dialog.Close>
		</div>

		<div class="px-6 pb-3 text-sm text-muted-foreground">
			{@render summary()}
		</div>

		<div class="border-t border-border px-6 py-3">
			<div class="relative">
				<Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input type="search" aria-label="Search results" placeholder="Search..." value={searchQuery} oninput={(event) => onSearch(event.currentTarget.value)} class="pl-10" />
			</div>
		</div>

		<div class="flex-1 overflow-y-auto px-6 pb-6">
			{@render children()}
		</div>

		{#if footer}
			<div class="space-y-3 border-t border-border px-6 py-4">
				{@render footer()}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
