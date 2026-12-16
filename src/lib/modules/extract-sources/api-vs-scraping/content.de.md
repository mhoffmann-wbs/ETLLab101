<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Jede NFL-Teamseite auf Wikipedia hat eine Infobox, den Kasten mit Fakten rechts. **Scraping** liest ihn von der
**gerenderten** Seite, dem HTML, das ein Browser zeigt: Dein Code findet den Kasten an seinem Markup und die Werte an
ihren Anzeige-Labels, etwa „Owner(s)“ oder „Head coach“. Redakteure benennen Anzeige-Labels um (siehe <ModuleLink to="extract-web/infobox-labels" />).
Wikipedia hat außerdem eine API, die den
**Quelltext** der Seite liefert, den Wikitext. Dort ist die Infobox ein Template-Aufruf mit benannten Parametern:
`| owner = [[Robert Kraft]]`, `| coach = Mike Vrabel`.

Parameternamen gehören zum Vertrag des Templates, deshalb ändern sie sich viel seltener als Labels. Die API hat aber
ihre eigenen Kosten. Die Werte sind rohes Markup (`[[Links]]`, `<ref>`-Fußnoten, `{{Templates}}`), das du bereinigen
musst. Auch Templates werden umbenannt. Und du hängst von einem weiteren Format ab. Die Lektion zeigt die Infobox der
Patriots auf beide Arten, an gespeicherten Kopien (Snapshots) von drei Tagen zwischen 2019 und 2026.

<Lesson />

Ein Kreuz und ein gestrichelter Rahmen markieren, was sich seit dem Vortag geändert hat. Der Wikitext wird nur am
`|` auf oberster Ebene geteilt: Ein `|` innerhalb von `{{ }}` oder `[[ ]]` gehört zum Wert. Darum zählt der Parser die
Verschachtelungstiefe.

<TryThis>

- Wähle 2019 und lies die erste Meldung. Ein Scraper, der die Infobox an ihrem Markup findet, sucht eine
  Kopfzelle mit der Klasse `infobox-header` und dem Text „Personnel“. Im HTML von 2019 findet er nichts, aber die API
  hat die Infobox. Was fehlt im HTML von 2019?
- Vergleiche 2024 und 2026. Welche Namen haben sich auf der HTML-Seite geändert, welche auf der API-Seite? An
  welcher Änderung bricht dein Extraktionscode?
- Stell 2019 auf **roh** und sieh dir `colors` an. Was müsstest du bereinigen? Wechsle dann auf **bereinigt** und
  prüfe, was übrig bleibt.
- Wann würdest du trotzdem scrapen? Denke an Daten, die in keinem Template-Parameter stehen.

</TryThis>

Ein Scraper hat eine Label-Liste und eine Drift-Warnung. Mit der API hast du stattdessen einen kleinen Cleaner und
eine Prüfung des Template-Namens. Der Parser hier sind nur wenige Zeilen; für echte Arbeit ist eine Bibliothek wie
`mwparserfromhell` sicherer. Das Bereinigen von Werten im Detail ist das Thema von <ModuleLink to="cleaning" />.

**Das Wichtigste:** Scraping liest, was der Leser sieht, die API liest, was der Redakteur geschrieben hat. Keines von
beidem ist umsonst: Nimm das, dessen Änderungen du verkraften kannst, und prüfe auf die Änderung, die du nicht
verkraftest.
