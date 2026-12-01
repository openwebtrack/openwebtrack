<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import CodeBlock from '$lib/components/CodeBlock.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { getProxyExamples } from './proxy-examples';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let copied = $state('');
	const installCommand = 'npm install github:openwebtrack/crawler';
	let endpoint = $derived(`${page.url.origin}/api/v1/${data.website.id}/crawlers`);
	let examples = $derived(getProxyExamples(endpoint));
	let activeExample = $state<(typeof examples)[number]['id']>('nextjs');
	let example = $derived(examples.find(({ id }) => id === activeExample) ?? examples[0]);

	async function copy(value: string, label: string) {
		await navigator.clipboard.writeText(value);
		copied = label;
	}
</script>

<svelte:head>
	<title>Crawler settings - {data.website.domain}</title>
</svelte:head>

<Card.Root>
	<Card.Header>
		<Card.Title>Server-side tracking</Card.Title>
		<Card.Description>Install the crawler package on your website’s server and follow the example for your framework.</Card.Description>
	</Card.Header>
	<Card.Content class="space-y-4">
		{#if form?.proxyToken}
			<div class="space-y-2 rounded-lg border border-border p-3">
				<p class="text-sm" role="status">Save this token as <code>OPENWEBTRACK_CRAWLER_TOKEN</code> on your server. It is shown once.</p>
				<div class="flex flex-wrap items-center gap-2">
					<input readonly aria-label="Crawler token" value={form.proxyToken} class="min-w-0 flex-1 truncate rounded bg-muted p-2 text-xs" />
					<Button size="sm" variant="outline" onclick={() => copy(form.proxyToken!, 'token')}>{copied === 'token' ? 'Copied' : 'Copy token'}</Button>
				</div>
			</div>
		{/if}
		<form method="POST" action="?/createToken" use:enhance class="flex flex-wrap gap-2">
			<Button size="sm" type="submit">{data.proxyEnabled ? 'Rotate token' : 'Create crawler token'}</Button>
			{#if data.proxyEnabled}
				<Button size="sm" variant="ghost" type="submit" formaction="?/revokeToken">Revoke token</Button>
			{/if}
		</form>
		{#if data.proxyEnabled}
			<p class="text-xs text-muted-foreground">Rotating or revoking the token stops requests using the current token.</p>
		{:else}
			<p class="text-xs text-muted-foreground">Create a crawler token and add it to your server as <code>OPENWEBTRACK_CRAWLER_TOKEN</code>.</p>
		{/if}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<label for="crawler-endpoint" class="text-sm font-medium">Crawler endpoint</label>
			<Button size="sm" variant="outline" onclick={() => copy(endpoint, 'endpoint')}>{copied === 'endpoint' ? 'Copied' : 'Copy endpoint'}</Button>
			<Input id="crawler-endpoint" class="w-full font-mono text-xs" value={endpoint} readonly />
		</div>
		<div class="space-y-2 border-t pt-4">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<label for="crawler-install" class="text-sm font-medium">Install the package</label>
				<Button size="sm" variant="outline" onclick={() => copy(installCommand, 'install')}>{copied === 'install' ? 'Copied' : 'Copy command'}</Button>
				<Input id="crawler-install" class="w-full font-mono text-xs" value={installCommand} readonly />
			</div>
			<div class="flex flex-wrap gap-2 pt-2" role="group" aria-label="Framework examples">
				{#each examples as { id, label } (id)}
					<Button variant={activeExample === id ? 'secondary' : 'ghost'} size="sm" aria-pressed={activeExample === id} onclick={() => (activeExample = id)}>{label}</Button>
				{/each}
			</div>
			<p class="text-xs text-muted-foreground">
				<strong class="font-mono font-medium text-foreground">{example.file}</strong> · {example.instructions}
			</p>
			{#key example.id}
				<CodeBlock code={example.code} language={example.language} />
			{/key}
			<p class="text-xs text-muted-foreground">After deploying, check the crawler report below <strong>Visitors</strong> on your website’s dashboard.</p>
		</div>
	</Card.Content>
</Card.Root>
