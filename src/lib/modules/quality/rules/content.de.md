<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Pipeline, die jeden Tag läuft, trifft eines Tages auf eine Seite, für die sie nicht geschrieben wurde. Meistens
stürzt dabei nichts ab: Der Lauf endet wie immer, und in den Tabellen stehen falsche Daten. Die bisherigen Kapitel
sind voll von solchen Fehlern. Eine **Validierungsregel** oder Prüfung ist eine Aussage über die Daten, die stimmen
muss, und sie wird an jedem Batch vor dem Load getestet. Schlägt eine Prüfung fehl, weißt du es, bevor jemand die
Tabellen liest.

Es gibt zwei Arten von Prüfungen. Eine **Zeilenprüfung** sieht sich eine Zeile nach der anderen an: Ist der Wert da
(nicht NULL), ist er einer der erlaubten Werte, liegt er in einem plausiblen Bereich? Eine **Tabellenprüfung** sieht
sich den Batch als Ganzes an: Hat er so viele Zeilen, wie er haben sollte, sieht eine Summe oder ein Mittelwert
richtig aus?

Unten findest du sechs Läufe der echten Pipeline. Jeder ist die Referenz-Pipeline des Explorers mit einer geänderten
Einstellung, ausgeführt an dem Tag, an dem sich ihr Fehler zeigt; ein Lauf hat keinen Fehler. Wähle einen Lauf und
sieh, was die fünf Prüfungen zu den Zeilen sagen, die er laden würde.

<Lesson />

Jeder Fehler wird von mindestens einer Prüfung gefunden, aber fast jeder von einer anderen. Zwei Ergebnisse lohnen
einen zweiten Blick. Wird die Teamtabelle nicht gefunden, bestehen die drei Zeilenprüfungen: Sie sehen sich 0 Zeilen
an, und „jede Zeile ist in Ordnung“ stimmt, wenn es keine gibt. Nur die Zeilenzahl merkt es. Und wird „League
championships (6)“ als 0 gelesen, ist jeder einzelne Wert plausibel, denn 0 liegt im Bereich, und manche Teams haben
wirklich noch nie gewonnen. Erst die Summe verrät es: 32 Teams, die zusammen keinen einzigen Meistertitel haben, kann
es nicht geben.

Du brauchst also beide Arten. Prüfungen kosten auch etwas: Eine Prüfung, die an einem guten Tag anschlägt, bringt
allen bei, sie zu übergehen. Eine Prüfung auf ein fehlendes Stadion schlägt an jedem Tag bis zum 2024-09-01
für alle 32 Teams an, weil die Infoboxen damals keine Stadion-Zeile hatten. Das stimmt, und nach der ersten Woche
liest es niemand mehr.

<TryThis>

- Bevor du einen Lauf wählst: Rate, welche Prüfung seinen Fehler findet. Fülle dann die Matrix und vergleiche.
- Wähle „Teamtabelle über ihre Beschriftung gefunden“. Wie viele Zeilen hat die Nicht-NULL-Prüfung angesehen? Warum
  ist „ok“ dafür das falsche Wort?
- Wähle den Lauf, der „League championships (6)“ als 0 liest. Alle 32 Werte liegen zwischen 0 und 50. Ändere im
  Python-Panel den Bereich auf `between(1, 50)` und führe es aus. Wähle dann „Kein Fehler“, mach dieselbe Änderung
  und führe es aus: Wie viele Fehlalarme gibt der strengere Bereich an einem guten Tag?
- Welcher Fehler wird von zwei Prüfungen gefunden? Würdest du die zweite weglassen?

</TryThis>

Was eine fehlgeschlagene Prüfung tun soll (nur melden, die Zeile aus dem Load heraushalten oder den Lauf stoppen),
behandelt <ModuleLink to="quality/quarantine" />. Der Validate-Knoten im Explorer hat acht solche Regeln, jede mit dieser Wahl.
Woher diese Fehler kommen, steht in <ModuleLink to="extract-web/html-selectors" />,
in <ModuleLink to="extract-web/text-pitfalls" /> und in <ModuleLink to="cleaning/missing-values" />.

**Das Wichtigste:** Eine Pipeline braucht Prüfungen auf ihren Zeilen und Prüfungen auf dem Batch als Ganzem.
Zeilenprüfungen bestehen auf einem leeren Batch, und nur eine Tabellenprüfung sieht einen Batch aus plausiblen
Werten, der als Ganzes falsch ist. Behalte die Prüfungen, die nur anschlagen, wenn etwas falsch ist.
