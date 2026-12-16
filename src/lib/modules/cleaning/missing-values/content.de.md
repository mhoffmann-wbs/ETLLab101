<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Eine Tabellenzelle kann aus zwei sehr verschiedenen Gründen leer sein. `0` sagt „keine“: Das Team hat keinen Titel
gewonnen. `NULL` sagt „unbekannt“: Niemand hat es uns gesagt. Lässt die Seite eine Zahl weg, muss deine Pipeline sich
für eines von beiden entscheiden, und ein Standardwert ist eine Behauptung über die Daten.

Eine naheliegende erste Version wählt `0` für alles, was es nicht lesen kann. Die Daten sind die Liga-Zeile des Abschnitts
Championships in der Infobox der 32 Teams, an zwei Tagen. Das Muster stammt aus <ModuleLink to="extract-web/text-pitfalls" />:
Es liest `League championships: 6`, mit Doppelpunkt. Am 2026-12-01 klappt das, und die Seite hat schlicht keine Zeile
für einen Titel, den ein Team nie gewonnen hat (Bengals, Texans, Jaguars, Falcons, Panthers). Am 2022-09-01 stand die
Zahl in Klammern, `League championships (6)`, und das Muster liest keine der 32 Zeilen. Wechsle den Tag und den
Standardwert und beobachte die Teams, die Summen und die Patriots.

<Lesson />

Hier fehlen zwei verschiedene Dinge. Ein Team ohne Zeile hat den Titel nicht gewonnen, also stimmt 0, aber das ist
eine Annahme darüber, wie diese Seite geschrieben ist, keine Aussage der Daten. Eine Zeile, die das Muster nicht
lesen kann, ist ein echtes Unbekannt. Die dritte Regel hält beides auseinander. Am 2022-09-01 liest sie nichts, und
jeder Wert ist `NULL`, das fällt laut auf: `COUNT(league_championships)` ist 0 und `SUM` ist `NULL`. Der Standardwert
`0` als Standard speichert stattdessen 32 Nullen, die Patriots mit sechs Super Bowls bekommen 0, und nichts schlägt
fehl.

`NULL` hat in SQL eigene Regeln. `COUNT(*)` zählt Zeilen, `COUNT(spalte)` zählt die Zeilen, die nicht `NULL` sind,
und `SUM` und `AVG` überspringen `NULL`. Ein `SUM` über lauter `NULL` ist `NULL`, nicht 0. Darum ist `AVG` am
2026-12-01 mit der NULL-Regel 4,11: Es teilt durch die 27 bekannten Teams, nicht durch 32. In pandas hält der Typ
`Int64` ganze Zahlen und `<NA>` für fehlende. Dort ist `sum()` einer komplett fehlenden Spalte 0, nicht `NA` wie in
SQL, während `mean()` bei `<NA>` bleibt.

<TryThis>

- Lass 2022-09-01 und die Regel _0 (der übliche Standard)_ stehen. Sieh dir die Patriots in der ersten Zeile an. Was stünde
  in deiner Zieltabelle, und würde irgendeine Prüfung es bemerken?
- Stelle die Regel auf _NULL_ und führe das SQL aus. Welche der Werte `teams`, `known`, `total` und `average`
  zeigen dir, dass etwas nicht stimmt?
- Wähle 2026-12-01 und vergleiche _NULL_ mit _keine Zeile → 0_. Die Summe ist gleich. Warum ist der Durchschnitt
  anders? Probiere dann `AVG(COALESCE(league_championships, 0))` im SQL-Panel.
- Ändere im Python-Code `sum()` zu `sum(min_count=1)`, mit der Regel _NULL_ am 2022-09-01. Was wird jetzt
  ausgegeben, und zu welchem SQL-Ergebnis passt das?

</TryThis>

Ob ein fehlender Wert 0 oder unbekannt ist, ist eine Entscheidung über die Quelle. Triff sie dort, wo du die Quelle
kennst, und schreibe sie auf. Ein falscher Standardwert schlägt nicht fehl: Er versteckt eine kaputte Extraktion hinter
plausiblen Zahlen. Prüfungen, die eine stille Null finden, etwa die Anzahl bekannter Werte, sind Thema
im Kapitel <ModuleLink to="quality" />. Namen können auf eine andere Art falsch sein: Sie ändern sich mit der Zeit. Darum geht es
im nächsten Modul, <ModuleLink to="cleaning/renames" />.

**Das Wichtigste:** 0 heißt „keine“, `NULL` heißt „unbekannt“. Wähle den Standardwert für jede Art fehlender Werte mit
Absicht, denn `COUNT`, `SUM` und `AVG` behandeln sie verschieden, und eine stille Null ist schwerer zu finden als ein
`NULL`.
