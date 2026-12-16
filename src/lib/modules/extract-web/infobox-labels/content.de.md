<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Jede NFL-Teamseite auf Wikipedia hat rechts eine **Infobox**: eine Liste von Zeilen mit je einem **Label** und einem
**Wert**. „Head coach“ → „Jerod Mayo“. Dein Code weiß nicht, wo ein Wert steht. Er kennt nur das Label und führt
deshalb eine Zuordnung von Labels zu Feldern: „Head coach“ füllt `head_coach`, „Colors“ füllt `colors`.

Die Labels sind nicht stabil. Wikipedia-Autoren benennen sie um. Aus „Team colors“ wurde „Colors“, aus „Owner(s)“
wurde „Owners“. Code, der gegen die heutige Seite geschrieben ist, findet dann auf einer älteren Seite nichts. Er
stürzt nicht ab. Das Feld bleibt einfach `None`, und niemand merkt es, bis ein Bericht leere Spalten hat. Zwei Dinge
helfen: eine **Alias-Liste** mit jedem Label, das ein Feld je hatte, und eine **Drift-Warnung**, die die Labels
auflistet, die deine Zuordnung nicht kennt.

Die Lektion nutzt die Seite der New England Patriots als gespeicherte Kopien (Snapshots) von 2024 und 2026. Die
_heutigen Labels_ sind eine Zuordnung, die gegen die Seite von 2026 geschrieben ist.

<Lesson />

Der Datensatz rechts ist das, was Extraktionscode mit dieser Zuordnung für die Seite liefert. Wo die Zuordnung
scheitert, gibt es keinen Fehler, nur ein `None`.

<TryThis>

- Wähle 2024 mit _heutigen Labels_. Welche Felder sind `None`, und welche unbekannten Labels erklären `colors` und
  `owner`?
- Wechsle zur _Alias-Liste_. `colors` und `owner` sind jetzt gefüllt. Welches Feld ist noch `None`, und warum kann es
  kein Alias beheben? Suche in der Liste links nach einer Zeile mit „Founded“ oder „Established“.
- Wähle 2026. Beide Label-Mengen liefern denselben Datensatz. Drei Labels bleiben unbekannt. Würdest du eines davon
  einem Feld zuordnen?
- Sieh dir `owner` auf 2026 an. Der Wert ist nicht nur ein Name. Ihn zu bereinigen ist Aufgabe des
  Transform-Schritts, in <ModuleLink to="cleaning" />.

</TryThis>

Im Code ist die Alias-Liste ein Dict von jedem Feld auf alle seine Labels, und die Drift-Warnung eine Liste der Labels,
die zu keinem Feld passten, beim Lesen gesammelt. Eine Alias-Liste behebt ein **umbenanntes** Label. Ein **fehlendes**
kann sie nicht beheben: Auf der Seite von 2024 steht „Established November 16, 1959“ in einer Zeile über die volle
Breite ohne Label, es gibt also nichts nachzuschlagen. Dafür braucht es anderen Code. Die Warnung ist billig, und sie
lässt sich automatisieren: Wenn eine Seite neue unbekannte Labels mitbringt, willst du es erfahren, bevor die Tabelle
geladen wird. Die Quelle der Seite hat Namen, die sich viel seltener ändern als Labels: <ModuleLink to="extract-sources/api-vs-scraping" />.

**Das Wichtigste:** Ordne Labels mit einer Alias-Liste Feldern zu, denn Labels driften. Protokolliere jedes Label,
das du nicht kennst. Ein umbenanntes Label erscheint dann als Warnung statt als stilles `None`.
