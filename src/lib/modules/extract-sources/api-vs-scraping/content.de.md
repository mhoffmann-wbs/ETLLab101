<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

In Kapitel 1 hast du die **gerenderte** Seite gescrapt. Dein Code hat „Owner(s)“ und „Head coach“ an ihren
Anzeige-Labels gefunden, und Redakteure benennen Anzeige-Labels um. Wikipedia hat außerdem eine API, die den
**Quelltext** der Seite liefert, den Wikitext. Dort ist die Infobox ein Template-Aufruf mit benannten Parametern:
`| owner = [[Robert Kraft]]`, `| coach = Mike Vrabel`.

Parameternamen gehören zum Vertrag des Templates, deshalb ändern sie sich viel seltener als Labels. Die API hat aber
ihre eigenen Kosten. Die Werte sind rohes Markup (`[[Links]]`, `<ref>`-Fußnoten, `{{Templates}}`), das du bereinigen
musst. Auch Templates werden umbenannt. Und du hängst von einem weiteren Format ab. Die Lektion zeigt dieselbe
Infobox an drei Tagen auf beide Arten.

<Lesson />

Ein Kreuz und ein gestrichelter Rahmen markieren, was sich seit dem Vortag geändert hat. Der Wikitext wird nur am
`|` auf oberster Ebene geteilt: Ein `|` innerhalb von `{{ }}` oder `[[ ]]` gehört zum Wert. Darum zählt der Parser die
Verschachtelungstiefe.

<TryThis>

- Wähle 2019 und lies die erste Meldung. Das Notebook findet im HTML keine Infobox, die API hat sie aber. Warum? Was
  fehlt im HTML von 2019, wonach das Notebook sucht?
- Vergleiche 2024 und 2026. Welche Namen haben sich auf der HTML-Seite geändert, welche auf der API-Seite? An
  welcher Änderung bricht dein Extraktionscode?
- Stell 2019 auf **roh** und sieh dir `colors` an. Was müsstest du bereinigen? Wechsle dann auf **bereinigt** und
  prüfe, was übrig bleibt.
- Wann würdest du trotzdem scrapen? Denke an Daten, die in keinem Template-Parameter stehen.

</TryThis>

Das Notebook scrapt, deshalb hat es eine Label-Liste und eine Drift-Warnung. Mit der API hättest du stattdessen einen
kleinen Cleaner und eine Prüfung des Template-Namens. Der Parser hier sind nur wenige Zeilen; für echte Arbeit ist
eine Bibliothek wie `mwparserfromhell` sicherer. Das Bereinigen von Werten kommt in Kapitel 3, Transform: cleaning.

**Das Wichtigste:** Scraping liest, was der Leser sieht, die API liest, was der Redakteur geschrieben hat. Keines von
beidem ist umsonst: Nimm das, dessen Änderungen du verkraften kannst, und prüfe auf die Änderung, die du nicht
verkraftest.
