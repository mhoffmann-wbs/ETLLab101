<script lang="ts">
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
</script>

<PageMeta
	title={`${t(lang, 'explorer.title')} – ETLLab101`}
	description={t(lang, 'explorer.intro')}
	{lang}
/>

<div class="wrap">
	<h1>{t(lang, 'explorer.title')}</h1>
	<p class="lead">{t(lang, 'explorer.intro')}</p>
</div>

<style>
	.wrap {
		max-width: var(--content-width);
		margin: 0 auto;
	}
	.lead {
		color: var(--ink-2);
	}
</style>
