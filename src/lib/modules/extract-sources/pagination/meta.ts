import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Pagination: following the continue token',
		de: 'Paginierung: dem continue-Token folgen'
	},
	summary: {
		en: 'An API sends a long list one page at a time, plus a token for the next page. Follow the token until it stops, and keep only the team articles: 32 teams, not 10 and not 69.',
		de: 'Eine API schickt eine lange Liste seitenweise, dazu ein Token für die nächste Seite. Folge dem Token, bis es endet, und behalte nur die Team-Artikel: 32 Teams, nicht 10 und nicht 69.'
	},
	related: ['extract-sources/json-flatten', 'extract-web/http-requests']
} satisfies ModuleMetaInput;
