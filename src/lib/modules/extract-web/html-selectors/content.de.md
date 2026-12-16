<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Die Wikipedia-Seite der National Football League (NFL) hat eine Tabelle ihrer 32 Teams, jeweils mit Conference und
Division. Bevor du diese Tabelle lesen kannst, musst du sie im HTML der Seite finden. Ein **Selektor** ist die Regel,
mit der dein Code sie findet, etwa „die Tabelle, deren Caption … sagt“. Jeder Selektor ist eine Vermutung über das
Markup der Seite, und Seiten ändern sich.

Eine naheliegende Vermutung ist die Caption der Tabelle, „National Football League teams“:
`soup.find('caption', string=re.compile(…))` findet die Caption, und `find_parent('table')` geht hoch zu ihrer Tabelle.
Auf der Seite vom 2026-12-01 klappt das. Bei den vier älteren Versionen unten liefert `find` `None`, und du bekommst 0
Teams.

Unten siehst du drei Selektoren und fünf gespeicherte Kopien (Snapshots) der Seite von 2019 bis 2026. Der Streifen
zeigt, wo jeder Selektor die Tabelle findet. Die Quellansicht zeigt, was die Seite wirklich enthält.

<Lesson />

Die ersten beiden Selektoren hängen vom **Wortlaut** einer Caption ab. 2019, 2020 und 2022 hat die Tabelle gar keine
Caption, und 2024 steht dort „clubs“ statt „teams“. Der dritte Selektor hängt davon ab, was die Tabelle
**bedeutet**: Ihre Kopfzeile nennt eine Division und ein Team (oder einen Club). Das gilt an allen fünf Tagen, obwohl
sich die erste Spalte von Division zu Conference geändert hat.

<TryThis>

- Wähle **Exakte Caption** und klicke durch die fünf Tage. An welchen Tagen findet er die Tabelle? Was enthält die
  Seite an den anderen?
- Wähle **Weitere Caption**. Welchen Tag rettet sie, und warum nicht 2019?
- Wähle **Spaltennamen** und sieh dir die Überschriften von 2019 an. Warum entfernt der Selektor zuerst „[57]“ daraus?
- Nenne eine Änderung, die den Header-Selektor eines Tages brechen würde. Welchen Teil des Selektors träfe sie? (Eine
  umbenannte Spalte zum Beispiel: Hieße „Club“ plötzlich „Franchise“, hätte keine Kopfzeile ein Team oder einen
  Club.)

</TryThis>

Ein Selektor, der nichts findet, stoppt den Lauf oft nicht: `None` läuft weiter, und der Job lädt stillschweigend 0
Teams. Ein guter Selektor nutzt, was eine Tabelle immer enthalten muss, um genau diese Tabelle zu sein. Prüfe
trotzdem gleich nach dem Extrahieren, ob du bekommen hast, was du erwartest, zum Beispiel 32 Zeilen. Ist die Tabelle
gefunden, hat das Lesen ihrer Zeilen eine eigene Falle: <ModuleLink to="extract-web/table-grid" />.

**Das Wichtigste:** Ein Selektor ist eine Vermutung über Markup. Verlass dich lieber darauf, was die Tabelle
bedeutet (ihre Spaltennamen), als darauf, wie sie ausgeschmückt ist (der genaue Wortlaut einer Caption), und rechne
damit, dass er eines Tages trotzdem scheitert.
