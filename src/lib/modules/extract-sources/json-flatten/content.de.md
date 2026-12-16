<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
</script>

Eine API antwortet in JSON, und JSON verschachtelt. Die Antwort für vier Team-Seiten ist ein Objekt mit einer Liste
von Seiten. Jede Seite hat eine Liste von Revisionen, jede Revision hat `slots`, und der Slot enthält den Inhalt. Eine
Tabelle will nichts davon. Sie will Zeilen und Spalten. Flachmachen heißt, drei Entscheidungen zu treffen: **was eine
Zeile ist** (eine Seite? eine Revision?), **welche Felder des Elternobjekts** in jeder Zeile wiederholt werden
(`pageid`, `title`) und **wie verschachtelte Schlüssel zu Spaltennamen werden** (`slots.main.content`).

pandas erledigt das mit einem Aufruf, `pd.json_normalize(data, record_path=…, meta=…)`. Objekte werden zu Spaltennamen
mit Punkten. Listen nicht: Sie bleiben in der Zelle, bis du sie als `record_path` benennst.

<Lesson />

Die markierten Knoten im Baum sind die, die zu Zeilen werden. Eine Zelle mit „noch verschachtelt“ zeigt, dass das
Flachmachen dort aufgehört hat. Die Daten sind nicht verloren, aber eine Liste in einer Zelle kannst du nicht
filtern, verknüpfen oder laden.

<TryThis>

- Stell **Eine Zeile pro** auf _ganze Antwort_. Was steht in der Spalte `query.pages`? Wie viele Seiten enthält die
  Liste?
- Stell es auf _Revision_ und behalte _nichts_ vom Elternobjekt. Welches Team ist Zeile 3? Kannst du es allein an der
  Tabelle erkennen?
- Warum ist `slots.main.content` eine Spalte und nicht drei Ebenen? Sieh dir den Baum an: Welcher Wert steht am Ende
  dieses Pfads?
- Was würdest du tun, wenn eine Seite 2 Revisionen hätte (`rvlimit=2`)? Mit `record_path='revisions'` und `meta` ergibt
  diese Seite 2 Zeilen, jede mit ihrer eigenen `revid` und derselben `pageid` und `title`. Die Zeilenzahl ist dann die
  Zahl der Revisionen, nicht die der Seiten.

</TryThis>

Im Notebook arbeitet der Extract-Schritt mit dem Infobox-Text jeder Seite. Das JSON drumherum ist nur der Umschlag.
Das Flachmachen nimmt den Umschlag ab und behält, was die späteren Schritte brauchen. Wo eine Seite und ihre
Revisionen wirklich zwei Dinge sind, sind zwei Tabellen mit einem Schlüssel die bessere Antwort. Kapitel 4,
Transform: shaping, greift das wieder auf.

**Das Wichtigste:** Verschachteltes JSON wird zur Tabelle, wenn du entscheidest, was eine Zeile ist, die Liste mit
diesen Zeilen benennst (`record_path`) und die Felder des Elternobjekts wiederholst, die du noch brauchst (`meta`).
Spaltennamen mit Punkten zeigen, woher jeder Wert kommt. Eine Liste in einer Zelle heißt: Die Arbeit ist noch nicht
fertig.
