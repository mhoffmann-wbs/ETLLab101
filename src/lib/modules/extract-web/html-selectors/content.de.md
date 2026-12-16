<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Bevor du die Teams-Tabelle lesen kannst, musst du sie auf der Seite finden. Ein Selektor ist eine Vermutung über das
Markup der Seite, und Seiten ändern sich. Das Notebook vermutet, dass die Tabelle eine Caption hat, „National
Football League teams“: `soup.find('caption', string=re.compile(…))`, danach `find_parent('table')`. Das stimmt für
den neuesten Snapshot. An den anderen vier Tagen liefert `find` `None`, und das Notebook lädt 0 Teams.

Unten siehst du drei Selektoren und fünf Snapshots der Seite von 2019 bis 2026. Der Streifen zeigt, wo jeder
Selektor die Tabelle findet. Die Quellansicht zeigt, was die Seite wirklich enthält.

<Lesson />

Die ersten beiden Selektoren hängen vom **Wortlaut** einer Caption ab. 2019, 2020 und 2022 hat die Tabelle gar keine
Caption, und 2024 steht dort „clubs“ statt „teams“. Der dritte Selektor hängt davon ab, was die Tabelle
**bedeutet**: Ihre Kopfzeile nennt eine Division und ein Team (oder einen Club). Das gilt an allen fünf Tagen, obwohl
sich die erste Spalte von Division zu Conference geändert hat.

<TryThis>

- Wähle **Caption wie im Notebook** und klicke durch die fünf Tage. An welchen Tagen findet er die Tabelle? Was
  enthält die Seite an den anderen?
- Wähle **Weitere Caption**. Welchen Tag rettet sie, und warum nicht 2019?
- Wähle **Spaltennamen** und sieh dir die Überschriften von 2019 an. Warum entfernt der Selektor zuerst „[57]“ daraus?
- Nenne eine Änderung, die den Header-Selektor eines Tages brechen würde. Welchen Teil des Selektors träfe sie? (Eine
  umbenannte Spalte zum Beispiel: Hieße „Club“ plötzlich „Franchise“, hätte keine Kopfzeile ein Team oder einen
  Club.)

</TryThis>

Im Notebook stoppt ein Selektor, der nichts findet, den Lauf nicht: `None` läuft weiter, und die Pipeline lädt 0
Teams. Ein guter Selektor nutzt, was eine Tabelle immer enthalten muss, um genau diese Tabelle zu sein. Prüfe
trotzdem gleich nach dem Extrahieren, ob du bekommen hast, was du erwartest, zum Beispiel 32 Zeilen.

**Das Wichtigste:** Ein Selektor ist eine Vermutung über Markup. Verlass dich lieber darauf, was die Tabelle
bedeutet (ihre Spaltennamen), als darauf, wie sie ausgeschmückt ist (der genaue Wortlaut einer Caption), und rechne
damit, dass er eines Tages trotzdem scheitert.
