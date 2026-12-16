<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Ein Name ist ein Etikett, keine Identität. Innerhalb der fünf Snapshot-Tage haben zwei NFL-Franchises ihren Namen
geändert: Aus den Oakland Raiders wurden die Las Vegas Raiders (2020-09-15), und aus den Washington Redskins wurde das
Washington Football Team (2020-09-15) und später die Washington Commanders (2022-09-01). Die anderen 30 Teams
behielten ihren Namen.

Die Pipeline erkennt ein Team am `team_name`, der in `teams` `UNIQUE` ist, und macht einen Upsert. Ein Name, den sie
noch nie gesehen hat, ist ein neues Team, also fügt sie eine Zeile ein. Die alte Zeile wird nie wieder angefasst.
Geh unten Tag für Tag durch, zuerst mit dem Namen, wie er ist.

<Lesson />

Mit dem Namen als Schlüssel wächst `teams` am Tag der ersten Umbenennungen von 32 auf 34 Zeilen, dann auf 35 und
bleibt dort. Drei Zeilen sind am Ende veraltet: Nichts schreibt mehr hinein, und sie bleiben für immer. Schlimmer
noch: Die Geschichte eines Franchises wird zerstückelt. Die Head Coaches von Washington (Jay Gruden, Ron Rivera, Dan
Quinn) stehen in drei verschiedenen Team-Zeilen, und die AFC West hat fünf Teams.

Die Lösung gehört in die Transformation. Eine Zuordnung von jedem alten Namen auf den heutigen (`RENAMES`, drei
Einträge) wird vor dem Laden angewendet: `df['team_name'].replace(RENAMES)` in pandas oder eine Tabelle
`team_renames` mit `LEFT JOIN` und `COALESCE` in SQL. Jetzt bleibt `teams` bei 32 Zeilen, und jedes Franchise hat eine
Zeile mit seiner ganzen Geschichte. Die Zuordnung sind Daten, die du pflegst: Die nächste Umbenennung braucht eine
neue Zeile, und nichts warnt dich, wenn du sie vergisst. Unbekannte Namen zu erkennen ist eine Aufgabe für Prüfungen
(<ModuleLink to="quality" />). Die Alternative ist ein stabiler Schlüssel, etwa eine Franchise-ID, bei dem der Name nur
ein gewöhnliches Attribut ist, das aktualisiert wird; wie das geht, entscheidet das Laden
(<ModuleLink to="shaping" /> handelt von Schlüsseln, <ModuleLink to="pipelines/idempotency" /> von Upserts).

<TryThis>

- Bleib bei _Name, wie er ist_ und geh die Tage durch. An welchem Tag wächst `teams`, und um wie viele Zeilen?
- Wechsle zu _auf heutigen Namen abgebildet_ und geh noch einmal durch. Wie viele Zeilen hat `teams` an jedem Tag?
- Das Setup wird bei jedem Lauf neu aufgebaut, ändere also die Abfrage: Erweitere im Modus _mapped_ den Join zu
  `ON r.old_name = d.team_name AND r.old_name <> 'Washington Redskins'`, als fehlte diese Zeile in `team_renames`.
  Welches Team taucht wieder auf?
- Füge im Python-Code eine ausgedachte Umbenennung zu `RENAMES` hinzu, zum Beispiel
  `'Las Vegas Raiders': 'Sin City Raiders'`, und führe ihn im Modus _mapped_ aus. Was passiert mit den Namen, und warum
  ist so eine Zuordnung Pflegearbeit?

</TryThis>

Zu den fehlenden Teilen einer Zeile siehe <ModuleLink to="cleaning/missing-values" />.

**Das Wichtigste:** Ein Name ist kein Schlüssel. Ist der Name der Schlüssel, erzeugt jede Umbenennung eine neue Einheit
und lässt eine veraltete Zeile zurück. Bilde alte Namen in der Transformation auf den heutigen ab oder schlüssle nach
etwas Stabilem, und halte die Zuordnung aktuell.
