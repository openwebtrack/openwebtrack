<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import CodeBlock from '$lib/components/CodeBlock.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { crawlerSources } from '$lib/crawler-analytics';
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

<div class="space-y-5">
	<h2 class="text-xl font-semibold">Crawler sources</h2>
	<Card.Root>
		<Card.Header>
			<Card.Title>Cloudflare</Card.Title>
			<Card.Description>
				Cloudflare Analytics requires your website’s DNS record to be set to Proxied (orange cloud). If it’s set to DNS only, use {crawlerSources.proxy} below.
				<a class="text-primary underline underline-offset-2" href="https://developers.cloudflare.com/dns/proxy-status/" target="_blank" rel="noreferrer">Check proxy status</a>
			</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-4">
			{#if data.cloudflare}
				<div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm">
					<span>Connected to <strong class="font-medium">{data.cloudflare.zoneName}</strong></span>
					<form method="POST" action="?/disconnect" use:enhance>
						<Button variant="ghost" size="sm" type="submit">Disconnect</Button>
					</form>
				</div>
			{/if}

			<details open={!data.cloudflare} class="rounded-lg border border-border bg-muted/40 p-3 text-sm">
				<summary class="cursor-pointer font-medium">How to connect Cloudflare</summary>
				<ol class="mt-3 list-decimal space-y-3 pl-5 text-muted-foreground">
					<li class="pl-1">
						<strong class="font-medium text-foreground">Copy the Zone ID.</strong>
						Choose your website in Cloudflare, then scroll to <strong>Overview → API</strong> and copy <strong>Zone ID</strong>.
						<a class="text-primary underline underline-offset-2" href="https://dash.cloudflare.com/?to=/:account/domains/overview" target="_blank" rel="noreferrer"
							>Open Cloudflare Domains</a
						>
					</li>
					<li class="pl-1">
						<strong class="font-medium text-foreground">Create a read-only token.</strong>
						Select <strong>Create Token → Start from scratch</strong>. Name it <strong>OpenWebTrack Crawlers</strong>, then add these two policies.
						<a class="text-primary underline underline-offset-2" href="https://dash.cloudflare.com/?to=/:account/api-tokens" target="_blank" rel="noreferrer">Open Cloudflare API Tokens</a>
						<ul class="mt-2 list-disc space-y-1 pl-5 font-medium text-foreground">
							<li><strong>Entire Account</strong> · Select <strong>Account Analytics Read</strong>.</li>
							<li><strong>Specified Domains</strong> · Select your domain and both <strong>Analytics Read</strong> and <strong>Zone Read</strong>.</li>
						</ul>
						<p class="mt-2">
							Save the first policy before adding the second. Click <strong>Continue to summary → Create Token</strong>, then copy the token.
						</p>
					</li>
					<li class="pl-1">
						<strong class="font-medium text-foreground">Connect your website.</strong>
						Paste the Zone ID and token below, then select <strong>{data.cloudflare ? 'Update connection' : 'Connect Cloudflare'}</strong>. On the website dashboard,
						<strong>Crawler traffic</strong> is below <strong>Visitors</strong>.
					</li>
				</ol>
			</details>

			<form method="POST" action="?/connect" use:enhance class="space-y-3">
				<label class="grid gap-1.5 text-sm" for="crawler-zone-id">
					Zone ID
					<Input id="crawler-zone-id" name="zoneId" value={data.cloudflare?.zoneId ?? ''} required minlength={32} maxlength={32} autocomplete="off" />
				</label>
				<label class="grid gap-1.5 text-sm" for="crawler-api-token">
					Cloudflare API token
					<Input id="crawler-api-token" name="apiToken" type="password" required autocomplete="off" placeholder={data.cloudflare ? 'Enter a replacement token' : undefined} />
				</label>
				{#if form?.cloudflareError}
					<p class="text-sm text-destructive" role="alert">{form.cloudflareError}</p>
				{:else if form?.cloudflareSaved}
					<p class="text-sm text-muted-foreground" role="status">Cloudflare connection saved.</p>
				{/if}
				<Button type="submit" size="sm">{data.cloudflare ? 'Update connection' : 'Connect Cloudflare'}</Button>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>{crawlerSources.proxy}</Card.Title>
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
				<p class="text-xs text-muted-foreground">After deploying, choose <strong>{crawlerSources.proxy}</strong> in your website’s <strong>Crawler traffic</strong> report.</p>
			</div>
		</Card.Content>
	</Card.Root>
</div>
