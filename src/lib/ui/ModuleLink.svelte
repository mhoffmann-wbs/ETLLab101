<!--
	A link from module text to another module ('chapter/slug') or a chapter ('chapter'), in the current
	language. Without children it shows the target's title. An unknown target fails the build.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { currentLang } from '#lib/i18n/index.ts';
	import { chapterHref, moduleHref } from '#lib/paths.ts';
	import { getChapter, modules } from '#lib/modules/registry.ts';

	let { to, children }: { to: string; children?: Snippet } = $props();

	const lang = $derived(currentLang());
	const target = $derived.by(() => {
		const [chapter, slug] = to.split('/');
		if (slug) {
			const m = modules.find((o) => o.chapter === chapter && o.slug === slug);
			if (!m) throw new Error(`ModuleLink: unknown module "${to}"`);
			return { href: moduleHref(lang, chapter, slug), title: m.title[lang] };
		}
		const c = getChapter(chapter);
		if (!c) throw new Error(`ModuleLink: unknown chapter "${to}"`);
		return { href: chapterHref(lang, chapter), title: c.title[lang] };
	});
</script>

<a href={target.href}>
	{#if children}{@render children()}{:else}{target.title}{/if}
</a>
