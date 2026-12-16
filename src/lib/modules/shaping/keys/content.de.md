<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Ein Schlüssel ist das, womit du sagen kannst: „Das ist dasselbe Team wie gestern.“ Es gibt zwei Arten. Ein natürlicher
Schlüssel kommt aus der Quelle: der Name auf der Seite, die Seiten-URL oder die `pageid`, die Wikipedia jeder Seite
gibt. Ein Ersatzschlüssel (Surrogatschlüssel) wird von deiner Datenbank erfunden: die `team_id`, die sie beim Einfügen
einer Zeile vergibt. Welchem kannst du trauen? Wähle unten ein Team und lies über die fünf Snapshot-Tage. Zellen, die
sich gegenüber dem Vortag ändern, sind eingefärbt.

<Lesson />

Lies die Tabelle spaltenweise. Name und URL sind natürliche Schlüssel, aber sie folgen der Seite: Washington hat drei
Namen und damit drei URLs, die Raiders zwei. Die `pageid` bleibt gleich. Wikipedia behält sie bei einer
Umbenennung, weil eine Umbenennung die Seite verschiebt, und die gespeicherten API-Antworten (das Python-Panel oben)
liefern unter jedem Namen dieselbe Zahl (<ModuleLink to="extract-sources/api-vs-scraping" /> zeigt die API). Ein
natürlicher Schlüssel ist nur so stabil, wie die Quelle ihn hält. Frag also, was die Quelle bei einer Umbenennung
tut, bevor du einen wählst.

Die `team_id` ist ein Ersatzschlüssel, und was sie tut, hängt vom Laden ab, nicht vom Team. Bei _Replace_ (alles löschen, neu
einfügen) nummeriert die Datenbank die Zeilen von vorn, sodass selbst die Patriots, die nie umbenannt wurden, in jedem
Lauf eine neue `team_id` bekommen. Alles, was eine alte `team_id` außerhalb der Pipeline gespeichert hat, oder
Kindzeilen, die nicht mit neu geschrieben wurden, zeigt jetzt ins Leere oder auf ein anderes Team
(<ModuleLink to="pipelines/idempotency" /> vergleicht die Ladestrategien). Bei einem _Upsert nach Name_ überlebt die ID die Läufe, aber eine Umbenennung ist ein neuer Name und damit eine
neue Zeile mit neuer ID: Washington landet bei 84, nachdem es 20 war. Bei einem _Upsert nach Franchise_ aktualisiert
eine Umbenennung nur den Namen, und die ID bleibt an jedem Tag 20
(<ModuleLink to="cleaning/renames" /> zeigt die Namensseite davon).

Einen Ersatzschlüssel hältst du also auf zwei Wegen stabil: Upsert auf einen natürlichen Schlüssel, der sich nicht
ändert (die `pageid`, ein Franchise-Code), oder Umbenennungen vor dem Laden auf einen Namen abbilden. Wie Zeilen aus zwei
Quellen über so einen Schlüssel zusammenpassen, ist der nächste Schritt (<ModuleLink to="shaping/merges" />); der
Schritt davor hat eine breite Tabelle in Tabellen aufgeteilt, die diese Schlüssel brauchen (<ModuleLink to="shaping/normalise" />).

<TryThis>

- Wähle _Washington_. Welche `team_id` hat das Team am 2024-09-01 bei _Replace_, welche bei _Upsert nach Name_? (116
  und 84.)
- Wähle _Patriots_. Keine Spalte der natürlichen Schlüssel ändert sich, aber eine `team_id`-Spalte schon. Welche, und
  wie viele verschiedene Werte hat sie?
- Wähle _Raiders_ und lies die Spalte _Upsert nach Name_. An welchem Tag ändert sich die ID, und worauf würde eine
  Tabelle an anderer Stelle zeigen, die 16 gespeichert hat?
- Stell den Tag um und führe den Python-Code für 2019-09-01 und für 2020-09-15 aus. Was ändert sich in der Ausgabe, was
  nicht?

</TryThis>

**Das Wichtigste:** Ein natürlicher Schlüssel ist nur so stabil, wie die Quelle ihn hält (Namen ändern sich, die
`pageid` überlebt eine Umbenennung). Ein Ersatzschlüssel ist nur so stabil, wie das Laden ihn hält (Replace nummeriert
alles neu). Halte ihn stabil mit einem Upsert auf einen natürlichen Schlüssel, der sich nicht ändert, oder indem du
Umbenennungen abbildest.
