<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Pipeline, die Webseiten liest, beginnt jede Seite mit einer Anfrage, und die Antwort kommt mit einem
**Statuscode**. Diese Zahl sagt deinem Code, was als Nächstes zu tun ist. 200: Lies die Seite. 403: Der Server
akzeptiert dich als Absender nicht. Wikipedia blockiert zum Beispiel den Standard-User-Agent der Python-Bibliothek
`requests` (der Name, den dein Code bei jeder Anfrage mitsendet), eine erneute Anfrage bringt also dieselbe Antwort.
404: Diese Seite gibt es nicht. 429, 500, 502 und 503 betreffen den Zeitpunkt: Der Server ist ausgelastet oder hat
Probleme, also warte und versuche es noch einmal. Ein Timeout heißt, dass keine Antwort rechtzeitig kam.

Die Lektion unten schickt eine Anfrage für die Wikipedia-Seite der New England Patriots, eines American-Football-Teams,
an einen Server, den du kaputt machen kannst. Die Seite selbst ist eine gespeicherte Kopie (ein Snapshot) der echten.
Die Fehler sind simuliert, weil eine gespeicherte Seite nie scheitert.

<Lesson />

Die hellen Abschnitte sind Wartezeit: höfliche 100 ms vor jeder Anfrage (<ModuleLink
to="extract-web/polite-scraping" /> erklärt, warum) und vor einer Wiederholung der Backoff (oder das `Retry-After` des
Servers, das Vorrang hat). Die kräftigen Abschnitte sind die Anfragen. Die letzte Antwort bestimmt die Zeile, die in
der Tabelle markiert ist. Der Python-Code führt dieselbe Schleife mit `requests` aus. Die gespeicherten Seiten
antworten nie mit 429 oder 503, deshalb klappt die Schleife dort gleich beim ersten Versuch. Nur die Lektion oben
simuliert die Fehler.

<TryThis>

- Lass den **Standard**-User-Agent und stell **Wiederholungen** auf 3. Ändert sich die Zahl der Versuche? Warum ist
  eine Wiederholung bei 403 verschwendet, bei 429 aber nicht?
- Wähle den **überlasteten** Server mit 3 Wiederholungen und verdoppelndem Backoff. Wie viele Versuche braucht er, und
  wie lange dauert der Lauf insgesamt? Stell **Wiederholungen** auf 1. Was passiert jetzt?
- Wähle **sendet Retry-After**. Der Lauf dauert viel länger als beim überlasteten Server. Warum ist das langsamer,
  aber trotzdem richtig?
- Wähle den **langsamen** Server und stell den **Timeout** auf _keiner_. Wie lange wartet der Lauf? Stell ihn dann
  wieder auf 15 s: Was kostet der Timeout, und was erspart er dir?

</TryThis>

Pack diese Schleife in eine Funktion, die jeder Teil deines Codes zum Abrufen einer Seite benutzt. Dann liegen
User-Agent, Timeout und Wiederholungen an einer Stelle. Wiederholungen mit Backoff halten einen langen Lauf am Leben:
Ein Job, der 33 Seiten nacheinander holt, sollte nicht scheitern, weil mittendrin eine Anfrage scheitert.

**Das Wichtigste:** Der Statuscode entscheidet, was als Nächstes passiert. Wiederhole, was vorübergehend ist (429,
5xx, Timeouts), und warte zwischen den Versuchen. Wiederhole nie, was endgültig ist (403, 404). Setze immer einen
Timeout, damit ein hängender Server nicht deinen ganzen Lauf blockiert.
