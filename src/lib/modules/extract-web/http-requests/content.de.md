<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Jede Seite, die deine Pipeline liest, beginnt mit einer Anfrage. Die Antwort hat einen **Statuscode**, und diese
Zahl sagt deinem Code, was als Nächstes zu tun ist. 200: Lies die Seite. 403: Der Server akzeptiert dich als Absender
nicht. Wikipedia blockiert den Standard-User-Agent von `requests`, eine erneute Anfrage bringt dieselbe Antwort. 404:
Diese Seite gibt es nicht. 429, 500, 502 und 503 betreffen den Zeitpunkt: Der Server ist ausgelastet oder hat
Probleme, also warte und versuche es noch einmal. Ein Timeout heißt, dass keine Antwort rechtzeitig kam.

Die Lektion unten schickt eine Anfrage für die Seite der New England Patriots an einen Server, den du kaputt machen
kannst. Die Seiten selbst sind echte Wikipedia-Snapshots. Die Fehler sind simuliert, weil die gespeicherten Seiten
nie scheitern.

<Lesson />

Die hellen Abschnitte sind Wartezeit: höfliche 100 ms vor jeder Anfrage und vor einer Wiederholung der Backoff (oder
das `Retry-After` des Servers, das Vorrang hat). Die kräftigen Abschnitte sind die Anfragen. Die letzte Antwort
bestimmt die Zeile, die in der Tabelle markiert ist. Der Python-Code führt dieselbe Schleife mit `requests` aus. Die
gespeicherten Seiten antworten nie mit 429 oder 503, deshalb klappt die Schleife dort gleich beim ersten Versuch.
Nur die Lektion oben simuliert die Fehler.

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

Im Notebook ist `fetch_soup()` genau diese Schleife: Sie sendet einen User-Agent, setzt einen Timeout und speichert
jede Seite zwischen, sodass jede URL pro Lauf nur einmal geholt wird. Wiederholungen mit Backoff halten einen Lauf
über 32 Team-Seiten am Leben, wenn mittendrin eine Anfrage scheitert.

**Das Wichtigste:** Der Statuscode entscheidet, was als Nächstes passiert. Wiederhole, was vorübergehend ist (429,
5xx, Timeouts), und warte zwischen den Versuchen. Wiederhole nie, was endgültig ist (403, 404). Setze immer einen
Timeout, damit ein hängender Server nicht deinen ganzen Lauf blockiert.
