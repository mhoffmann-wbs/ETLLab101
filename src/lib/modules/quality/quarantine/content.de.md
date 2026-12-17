<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Prüfung sagt dir, dass etwas falsch ist (siehe <ModuleLink to="quality/rules" />). Die Pipeline muss trotzdem
entscheiden, was mit den Zeilen passiert, die durchfallen. Es gibt drei Antworten:

- **warnen**: den Fehler melden und die Zeilen trotzdem laden.
- **Quarantäne**: die fehlerhaften Zeilen aus dem Load heraushalten und auf eine **Dead-Letter-Liste** setzen, eine
  Tabelle oder Datei, die jede Zeile mit der verletzten Regel und dem Tag festhält. Alles andere wird geladen.
- **stoppen**: an diesem Tag nichts laden.

Unten liest der Lauf vom 2026-12-01 die Meisterschaftszeilen als zusammengeklebten Text, also wird aus „6 (2001, …)“
der Patriots die Zahl 62001 (siehe <ModuleLink to="extract-web/text-pitfalls" />). Zehn der 32 Zeilen fallen durch die
Bereichsprüfung. Du wählst, was die Prüfung tut und ob die Tabellen vor dem Lauf leer sind oder den Lauf vom
2024-09-01 enthalten.

<Lesson />

Jede Wahl hinterlässt eine andere Art von Schaden. **Warnen** schreibt 62001 in die Tabelle, und alle, die sie lesen,
sehen es: Eine Warnung hilft nur, wenn jemand darauf reagiert. **Stoppen** lädt nichts Falsches, aber auch nichts
Richtiges. Auf leeren Tabellen bleibt das Ziel leer. Über 2024 geht der Tag einfach verloren, mit 22 richtigen
Meisterschaftszeilen und dem neuen Head Coach der Patriots, Mike Vrabel, der 2025 kam.

**Quarantäne** liegt dazwischen. Die anderen 22 Zeilen und die anderen drei Tabellen werden geladen. Die zehn
zurückgehaltenen Zeilen fehlen auf leeren Tabellen. Über 2024 behalten sie ihre alten Werte: Neun stimmen noch, aber
die Seahawks zeigen 1 Meistertitel statt 2, weil sie im Februar 2026 noch einen gewonnen haben. Quarantäne tauscht
einen falschen Wert gegen einen alten, und die Dead-Letter-Liste sagt, welche Zeilen alt sind.

Diese Liste ist auch deine Arbeitsliste. Sobald du den Extraktor repariert hast, lässt du den Tag noch einmal laufen.
Das ist sicher, weil der Load ein Upsert ist und `personnel` nur geänderte Zeilen bekommt (siehe <ModuleLink to="pipelines/idempotency" />). Noch etwas: Hält eine Prüfung eine Zeile von `teams` zurück, können auch die Zeilen
des Teams in den anderen Tabellen nicht geladen werden, weil ihr Fremdschlüssel auf sie zeigt. Die Pipeline hier hält
sie alle zurück.

<TryThis>

- Führe auf leeren Tabellen jede der drei Aktionen aus. Welche lässt das Ziel falsch, welche unvollständig, welche
  leer?
- Wechsle zu „nach 2024-09-01“ und wähle Quarantäne. Welcher der zehn Werte ist veraltet, und warum kann die Prüfung
  das nicht erkennen?
- Stoppe über 2024-09-01. Wer ist jetzt der Head Coach der Patriots im Ziel? Wie viele Zeilen von `personnel` hat
  der Tag verloren?
- Klicke nach einem beliebigen Lauf auf **Extraktor reparieren und neu laden**. Stimmen die zehn Zahlen danach, egal
  was du vorher gewählt hast?
- Setze im Python-Panel `ACTION` auf jeden Wert. Wohin kommt eine Zeile in Quarantäne, und was hält die Datei über
  sie fest?

</TryThis>

Der Validate-Knoten im Explorer bietet dieselben drei Möglichkeiten für jede seiner Regeln. Die Vorlage „62001
Meisterschaften“ beginnt mit diesem Lauf auf Warnen.

**Das Wichtigste:** Entscheide für jede Prüfung, was ein Fehlschlag kostet. Stoppe, wenn ein falscher Wert schlimmer
ist als keine neuen Daten, nimm Quarantäne, wenn die anderen Zeilen für sich stehen können, und warne nur bei Dingen,
die geladen werden dürfen. Bewahre auf, was du zurückhältst, mit seinem Grund, damit du es nach der Reparatur noch
einmal laden kannst.
