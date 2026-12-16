<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Angenommen, du willst die Liste aller NFL-Team-Artikel auf Wikipedia. Die Wikipedia-API kann die Mitglieder einer
Kategorie auflisten, und `Category:NFL teams` enthält sie. Aber eine API liefert dir eine lange Liste nicht in einer
Antwort. Sie schickt eine **Seite** und ein **Token** für die nächste. Bei `list=categorymembers` enthält die Seite höchstens `cmlimit` Einträge, und die Antwort bringt einen
`continue`-Block mit einem `cmcontinue`-Wert mit. Diese Werte schickst du mit der nächsten Anfrage zurück. Kommt
eine Antwort ohne `continue`, hast du die letzte Seite. Das ist die Abbruchbedingung deiner Schleife.

Zwei Fehler sind häufig. Wenn du nicht in einer Schleife abrufst, bekommst du die erste Seite und hältst sie für
alles. Wenn du nicht filterst, zählst du zu viel: `Category:NFL teams` enthält die 32 Team-Artikel **und** 37
Unterkategorien (Namespace 14, Titel wie „Category:…“). „69 Teams“ ist also falsch.

<Lesson />

Jede Zeile im Protokoll ist eine Anfrage. Die erste schickt kein Token. Jede weitere schickt den Wert aus der Antwort
davor. Die echte API kann auch auf dem Server filtern (`cmnamespace=0`). Die gespeicherten Antworten hier haben das
nicht, also filterst du in deinem Code nach `ns`. Das funktioniert bei jeder API.

<TryThis>

- Schalte **continue folgen** aus und starte. Wie viele Einträge bekommst du, und woran würdest du merken, dass die
  Liste unvollständig ist? Vergleiche mit den 32 Teams, die du erwartest.
- Folge dem Token und behalte alle Einträge. Wie viele Anfragen braucht es, und warum sind es 69 Einträge und nicht
  32?
- Stelle die **Seitengröße** auf 500. Was ändert sich im Protokoll? Warum sollte dein Code trotzdem eine Schleife
  haben?
- Sieh dir einen `cmcontinue`-Wert im Protokoll an. Warum ist das ein Token und keine Seitenzahl? Was passiert,
  wenn du jedes Mal denselben schickst?

</TryThis>

Du könntest die 32 Teams auch aus der Tabelle auf der NFL-Seite lesen (<ModuleLink to="extract-web/table-grid" />),
aber eine Kategorie ist der übliche Weg, über die API „alle Seiten einer Art“ aufzulisten. Wer nach einer Seitenzahl
schleift oder vergisst, `continue` zurückzuschicken, bekommt ewig dieselbe Seite. Ein echter Abruf braucht deshalb auch
eine Obergrenze für die Anfragen.

**Das Wichtigste:** Schleife, bis die Antwort kein `continue` mehr hat, schicke seine Werte unverändert zurück und
filtere, was du sammelst. Eine Seite ist nicht die Liste, und eine Kategorie besteht nicht nur aus ihren Artikeln.
