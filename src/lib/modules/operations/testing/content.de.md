<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Die Prüfungen in Kapitel 6 schauen sich die Daten eines Laufs an, während er läuft. Tests schauen sich den Code an,
bevor er läuft: Du änderst den Extraktor, und die Tests sagen dir, ob er noch tut, was er tat. Eine Pipeline hat drei
Arten davon.

- Ein **Unit-Test** führt eine Funktion auf einer kleinen, von Hand geschriebenen Eingabe in der Form des Originals aus
  und vergleicht die Ausgabe mit der erwarteten: Dieses Stück einer Infobox muss 6 Meistertitel ergeben. Er ist schnell
  und braucht kein Netz, deckt aber nur die Fälle ab, an die jemand gedacht hat.
- Ein **Golden-Test** (auch Snapshot-Test) führt die ganze Extraktion auf gespeicherten Seiten aus und vergleicht jede
  Zeile mit einer gespeicherten Ausgabe, der Golden-Datei. Er deckt jeden Fall ab, den diese Seiten enthalten, auch die,
  an die niemand gedacht hat.
- Ein **Datentest** ist eine Validierungsregel auf den Zeilen eines echten Laufs (siehe <ModuleLink to="quality/rules" />). Er
  läuft in Produktion, auf der Seite, wie sie heute ist.

Unten findest du sieben Änderungen am Code: ein Refactoring, das nichts ändern sollte, und sechs echte Fehler, jeder die
Referenz-Pipeline mit einer geänderten Einstellung. Die gespeicherten Seiten sind die Snapshot-Tage. Der Lauf in
Produktion ist der 2026-12-01.

<Lesson />

Jeder Fehler lässt den Unit-Test fehlschlagen, der für ihn geschrieben wurde. Der Fehler, der die Teamtabelle über ihre
Beschriftung findet, lässt auch zwei andere fehlschlagen, weil ihre Tabellen ebenfalls keine Beschriftung haben. Das
Refactoring lässt nichts fehlschlagen, und das ist die andere Hälfte der Aufgabe eines Tests: Er darf nicht
fehlschlagen, wenn nichts falsch ist.

Die Golden-Tests auf den vier älteren Tagen fangen fünf der sechs Fehler, ohne einen einzigen von Hand geschriebenen
Fall. Den zusammengeklebten Text verpassen sie. Die älteren Seiten schreiben die Anzahl in Klammern in den fetten Text,
„League championships (6)“, also klebt nichts an ihr. Nur die Seite von 2026 hat „Super Bowl championships: 6“, gefolgt
von den Jahren, und diese Seite wurde nicht gespeichert. Ein Golden-Test schlägt auch fehl, wenn sich die Ausgabe mit
Absicht ändert. Dann schaust du dir den Unterschied an, und wenn die neue Ausgabe stimmt, speicherst du sie als neue
Golden-Datei.

Die Datentests auf dem Lauf von 2026 fangen nur zwei Fehler: den zusammengeklebten Text (10 Teams mit fünfstelligen
Titelzahlen) und die Namen, die ihr `*` oder `†` behalten. Die Seiten dieser 10 Teams werden nicht gefunden, also haben sie
kein Gründungsjahr, kein Stadion und keinen Coach. Die anderen vier Fehler schaden der heutigen Seite nicht, also schlägt
keine Regel fehl. Sie machen die älteren Seiten kaputt, und sie würden einen Neuaufbau aus diesen Seiten kaputt machen
(siehe <ModuleLink to="operations/backfill" />).

Was kein Test auf gespeicherten Seiten sehen kann, ist die Seite von morgen. Unit- und Golden-Tests halten fest, was der
Code auf den Seiten tut, die du hast. Ändert sich die Quelle, bemerken es nur die Prüfungen auf den Daten des Laufs,
zusammen mit einem Vergleich der Form der Seite (siehe <ModuleLink to="quality/schema-drift" />). Speichere also die
Seiten, von denen ein Fehler kam, und nimm sie in die Golden-Tests auf: Jeder Vorfall wird ein Test.

<TryThis>

- Wähle den zusammengeklebten Text. Welcher Test fängt ihn vor der Produktion? Schalte den Unit-Test aus, der für ihn
  geschrieben wurde. Welcher Test bleibt, und wann schlägt er fehl?
- Speichere auch die Seite von 2026. Welchen Fehler fängt der Golden-Test jetzt? Ist dieser Test noch ein Test der
  Vergangenheit?
- Behalte nur die Seite von 2024. Welche Fehler kommen durch jeden Test?
- Wähle den Fehler mit der Beschriftung und öffne das HTML der Unit-Tests, die fehlschlagen. Warum schlagen drei fehl?
- Im Python-Panel läuft der Unit-Test für den zusammengeklebten Text für sich. Schreibe einen zweiten Test für „League
  championships (6)“ und führe beide aus.

</TryThis>

**Das Wichtigste:** Schreibe Unit-Tests für die Fälle, die du kennst, Golden-Tests auf gespeicherten Seiten für die, die
du nicht kennst, und lass die Datentests in Produktion laufen für die Seiten, die du noch nicht hast. Jede Seite, an der
die Pipeline zerbrach, gehört zu den gespeicherten Seiten.
