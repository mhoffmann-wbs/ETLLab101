import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'HTTP requests and status codes',
		de: 'HTTP-Anfragen und Statuscodes'
	},
	summary: {
		en: 'Every page starts with a request, and the status code of the answer tells your code what to do next. Break the server on purpose and see which failures are worth a retry and which never are.',
		de: 'Jede Seite beginnt mit einer Anfrage, und der Statuscode der Antwort sagt deinem Code, was als Nächstes zu tun ist. Bring den Server absichtlich aus dem Takt und sieh, bei welchen Fehlern sich ein neuer Versuch lohnt und bei welchen nie.'
	},
	related: ['extract-web/polite-scraping', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
