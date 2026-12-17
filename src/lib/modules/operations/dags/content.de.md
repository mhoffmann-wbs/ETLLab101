<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Bisher war die Pipeline eine Funktion, die von der ersten Anfrage bis zum letzten Statement läuft. Ein
**Scheduler**, das Werkzeug, das Pipelines pünktlich ausführt (Airflow, Dagster und Prefect sind bekannte), sieht sie
als **Aufgaben** (Tasks) mit **Abhängigkeiten**: „lade die Kindtabellen erst, wenn `teams` geladen ist“. Aufgaben und
Abhängigkeiten bilden einen **DAG**, einen gerichteten azyklischen Graphen. Gerichtet, weil jede Kante „erst das, dann
das“ sagt. Azyklisch, weil keine Aufgabe am Ende auf sich selbst warten kann, also gibt es immer eine Reihenfolge, in
der jede Aufgabe nach denen kommt, die sie braucht.

Der Scheduler startet eine Aufgabe, sobald alles, was sie braucht, gelungen ist. Schlägt eine Aufgabe fehl, laufen die
Aufgaben, die von ihr abhängen, nicht, und der Scheduler markiert sie als „Vorgänger fehlgeschlagen“ (upstream
failed). Alles andere läuft weiter.

Unten findest du die NFL-Pipeline als zehn Aufgaben. Was jede kostet (Anfragen, Zeit, Statements), wurde an einem
echten Lauf vom 2026-12-01 in leere Tabellen gemessen.

<Lesson />

Schlägt `load_personnel` fehl, laufen die beiden anderen Kind-Loads trotzdem, weil sie nicht davon abhängen. Alles
zu wiederholen hieße, alle 33 Seiten noch einmal herunterzuladen und 130 Statements zu schicken; nur zu wiederholen,
was nicht gelang, schickt die 32 Statements von `personnel` und sonst nichts. Schlägt `fetch_teams` fehl, werden
sieben Aufgaben übersprungen, und auch die kleinere Wiederholung muss die 32 Teamseiten herunterladen.

Die kleinere Wiederholung hat zwei Bedingungen. Die erfolgreichen Aufgaben müssen ihre Ausgabe, die Seiten und die
extrahierten Zeilen, dort gespeichert haben, wo die Wiederholung sie lesen kann. Und eine Aufgabe, die zweimal läuft,
darf ihre Arbeit nicht doppelt machen: Ein Load, der jede Zeile noch einmal anhängt, würde die Tabelle verdoppeln
(siehe <ModuleLink to="pipelines/idempotency" />). Bis die Wiederholung gelingt, stammen die Tabellen außerdem von
verschiedenen Tagen: `teams` ist neu, `personnel` alt (siehe <ModuleLink to="load/transactions" />).

Der Graph zeigt auch, was gleichzeitig laufen darf: Die drei Kind-Loads hängen nur von `load_teams` ab, nicht
voneinander. Ein Scheduler kann eine fehlgeschlagene Aufgabe außerdem von selbst ein paarmal wiederholen, bevor er
aufgibt, wie es <ModuleLink to="extract-web/http-requests" /> für eine einzelne Anfrage zeigt.

<TryThis>

- Lass `fetch_teams` fehlschlagen. Welche Aufgaben gelingen noch? Was kostet jede Art der Wiederholung?
- Lass `load_teams` fehlschlagen, dann stattdessen `load_personnel`. Warum werden die anderen Kind-Loads im einen Fall
  übersprungen und im anderen nicht?
- Lass zwei der drei Kind-Loads fehlschlagen. Welche Aufgaben laufen noch einmal, und könnten sie gleichzeitig laufen?
- Lass im Python-Panel `fetch_nfl` von `validate` abhängen und führe es aus. Was sagt `graphlib` zu diesem Graphen?

</TryThis>

**Das Wichtigste:** Teile eine Pipeline in Aufgaben mit ausdrücklichen Abhängigkeiten. Ein Fehler stoppt dann nur,
was davon abhängt, und eine Wiederholung kann dort ansetzen, wo der Lauf abbrach, solange jede Aufgabe ihre Ausgabe
speichert und gefahrlos zweimal laufen kann.
