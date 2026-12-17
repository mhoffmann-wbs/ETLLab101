import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Schema drift: notice when the source changes',
		de: 'Schema-Drift: merken, wenn sich die Quelle ändert'
	},
	summary: {
		en: 'Wikipedia changed the shape of its pages three times between 2019 and 2026. Compare a fingerprint of the source and a profile of the output from one run to the next, and decide which changes deserve an alarm.',
		de: 'Wikipedia hat die Form seiner Seiten zwischen 2019 und 2026 dreimal geändert. Vergleiche einen Fingerabdruck der Quelle und ein Profil der Ausgabe von einem Lauf zum nächsten und entscheide, welche Änderungen einen Alarm verdienen.'
	},
	related: ['extract-web/infobox-labels', 'extract-web/html-selectors']
} satisfies ModuleMetaInput;
