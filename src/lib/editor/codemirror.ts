// CodeMirror setup for the SQL panel. Imported dynamically from SqlPanel (client only).
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { MySQL, PostgreSQL, SQLite, sql } from '@codemirror/lang-sql';
import { HighlightStyle, bracketMatching, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { Dialect } from '#lib/sql/types.ts';

const langs = { postgres: PostgreSQL, sqlite: SQLite, mysql: MySQL };

// Colours come from the theme tokens, so light/dark switch without reconfiguring.
const highlight = HighlightStyle.define([
	{ tag: tags.keyword, color: 'var(--code-keyword)', fontWeight: '600' },
	{ tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
	{ tag: [tags.number, tags.bool, tags.null], color: 'var(--code-number)' },
	{ tag: [tags.function(tags.variableName), tags.typeName], color: 'var(--code-title)' },
	{ tag: [tags.lineComment, tags.blockComment], color: 'var(--muted)', fontStyle: 'italic' }
]);

const theme = EditorView.theme({
	'&': { fontSize: '0.92rem', background: 'var(--surface)', color: 'var(--ink)' },
	'&.cm-focused': { outline: '2px solid var(--accent)', outlineOffset: '-1px' },
	'.cm-content': { fontFamily: 'var(--mono)', padding: '0.5rem 0', caretColor: 'var(--ink)' },
	'.cm-gutters': {
		background: 'var(--surface-2)',
		color: 'var(--muted)',
		border: 'none',
		fontFamily: 'var(--mono)'
	},
	'.cm-cursor': { borderLeftColor: 'var(--ink)' },
	'&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
		background: 'color-mix(in srgb, var(--accent) 25%, transparent) !important'
	},
	'.cm-matchingBracket': { background: 'color-mix(in srgb, var(--accent) 20%, transparent)' }
});

export interface SqlEditor {
	view: EditorView;
	setDialect(d: Dialect): void;
	setText(text: string): void;
	getText(): string;
	destroy(): void;
}

export function createSqlEditor(opts: {
	parent: HTMLElement;
	text: string;
	dialect: Dialect;
	label: string;
	onRun: () => void;
	onChange: (text: string) => void;
}): SqlEditor {
	const language = new Compartment();
	const view = new EditorView({
		parent: opts.parent,
		state: EditorState.create({
			doc: opts.text,
			extensions: [
				lineNumbers(),
				history(),
				bracketMatching(),
				Prec.highest(
					keymap.of([
						{
							key: 'Mod-Enter',
							run: () => {
								opts.onRun();
								return true;
							}
						}
					])
				),
				keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
				language.of(sql({ dialect: langs[opts.dialect], upperCaseKeywords: true })),
				syntaxHighlighting(highlight),
				theme,
				placeholder('SELECT …'),
				EditorView.lineWrapping,
				EditorView.contentAttributes.of({ 'aria-label': opts.label }),
				EditorView.updateListener.of((u) => {
					if (u.docChanged) opts.onChange(u.state.doc.toString());
				})
			]
		})
	});
	return {
		view,
		setDialect(d) {
			view.dispatch({
				effects: language.reconfigure(sql({ dialect: langs[d], upperCaseKeywords: true }))
			});
		},
		setText(text) {
			view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
		},
		getText: () => view.state.doc.toString(),
		destroy: () => view.destroy()
	};
}
