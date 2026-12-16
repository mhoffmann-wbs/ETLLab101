<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Sind die Fußnotenmarker entfernt (siehe <ModuleLink to="cleaning/footnotes" />), ist die Zelle „Founded“ der
Team-Infobox trotzdem noch keine Zahl. Es ist Text wie `October 28, 1959 ; 67 years ago ( 1959-10-28 )`. Die
Zielspalte `established_year` muss eine ganze Zahl sein. Zwischen Text und Zahl steht ein pandas-Aufruf, und es gibt
mehrere naheliegende. Sie unterscheiden sich weniger darin, was sie liefern, als darin, **wie sie scheitern**.

Unten stehen alle 32 Teams aus dem Seiten-Snapshot vom 2026-12-01. Wechsle den Parser und beobachte Zusammenfassung
und Tabelle.

<Lesson />

Geh sie von oben durch. `astype(int)` wirft schon in der ersten Zeile einen `ValueError`. Das ist der beste Ausgang:
der Lauf stoppt und du schaust nach. `to_numeric(errors='coerce')` ist das Gegenteil. `coerce` heißt „mach alles, was
nicht passt, zu NaN“, und hier ist nichts eine reine Zahl, also bekommst du eine Spalte aus 32 NaN. Kein Fehler, und
der dtype ist `float64`, weil NaN ein Float ist.

Die erste Zahl ist bei 30 Teams der Tag des Monats: 28 bei den Bills, 16 bei den Patriots. Nur die Lions (`1928`)
und die Cardinals (`1898`) beginnen mit einem Jahr. Jeder Wert ist eine gültige ganze Zahl, also schlägt nichts fehl
und die Spalte sieht gut aus. Erst eine Bereichsprüfung (1890 bis 2026) zeigt, dass 30 Werte falsch sind. Vier Ziffern
in Folge sind ein Muster, das sagt, was du meinst, und es liefert alle 32 Jahre.

`to_datetime` ist die naheliegende Wahl, wenn du ein Datum willst. Es liest den Text vor dem `;` und leitet **ein**
Format aus dem ersten Wert ab: Monatsname, Tag, Jahr. Die Zellen mit nur einem Jahr passen nicht dazu, also werden
die Lions und die Cardinals zu `NaT` (die Datumsversion von NaN). Mit `format='mixed'` würde pandas sie annehmen und
aus `1928` den `1928-01-01` machen, einen Tag, den die Seite nie behauptet hat.

Das „67 years ago“ wird beim Rendern der Seite berechnet, der Text ändert sich also jedes Jahr, obwohl die Tatsache
gleich bleibt. Behalte das gelesene Jahr, nie den Text.

<TryThis>

- Wähle _erste Zahl_ und lies die Tabelle. Welche zwei Teams stimmen, und warum gerade diese? Wähle dann
  _vier Ziffern_: Was ist der Unterschied im markierten Teil?
- Füge im Python-Code von _to_datetime_ innerhalb von `pd.to_datetime(…)` ein `, format='mixed'` hinzu und führe ihn
  aus. Bekommen die Lions und die Cardinals jetzt ein Datum? Ist es ein Datum, das die Seite genannt hat?
- Wähle _to_numeric_, hänge dann am Ende des Codes `print(df['established'].isna().sum())` an und führe ihn aus.
  Wie viele Werte sind ohne Fehler zu NaN geworden?
- Ändere im Code von _erste Zahl_ den Regex zu `(\d{4})` und führe ihn aus. Welchen der beiden Parser hast du damit
  nachgebaut?

</TryThis>

Außerhalb des Bereichs ist ein anderer Fehler als fehlend: Der Wert ist da und gültig, nur falsch. Fehlende Werte und
was man mit ihnen tut, ist der nächste Schritt: <ModuleLink to="cleaning/missing-values" />.

**Das Wichtigste:** wandle mit einem Muster um, das sagt, was du meinst. Zähle, was zu NaN oder NaT geworden ist,
prüfe das Ergebnis auf einen gültigen Bereich und nimm lieber einen lauten Fehler als ein stilles NaN.
