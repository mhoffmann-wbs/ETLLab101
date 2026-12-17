<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Deine Pipeline wurde für die Seite geschrieben, wie sie an einem bestimmten Tag aussah. Wer die Seite bearbeitet, weiß
nichts von deiner Pipeline: Eine Spalte wird umbenannt, eine Beschriftung kommt dazu, ein Wert wandert zu einem neuen
Label. Das ist **Schema-Drift**, und sie lässt einen Lauf selten laut scheitern. Meist findet der Extraktor nur
weniger oder das Falsche.

Du kannst Drift an zwei Stellen bemerken. Vor der Extraktion kannst du nach jedem Lauf einen **Fingerabdruck** der
Quelle speichern: die Teile der Seite, von denen dein Code abhängt, etwa die Beschriftung und die Spaltennamen einer
Tabelle oder die Labels einer Infobox. Der nächste Lauf berechnet den Fingerabdruck neu und vergleicht. Nach der
Extraktion kannst du ein **Profil** der Ausgabe führen, zum Beispiel wie viele Werte jeder Spalte NULL sind, und auch
das vergleichen.

Unten findest du die fünf Snapshot-Tage der NFL-Seiten. Wähle einen Schritt von einem Tag zum nächsten und kreuze an,
worauf sich dein Extraktor verlässt. Eine Änderung in einem angekreuzten Teil ist ein Alarm, eine Änderung anderswo
ein Hinweis.

<Lesson />

Von 2019 bis 2020 hat sich an der Form nichts geändert, an Head Coaches und Maskottchen schon: Ein Fingerabdruck der
Form bleibt still, wenn sich nur der Inhalt ändert. Von 2020 bis 2022 haben die Infoboxen die Klasse `infobox-header`
bekommen. Ein Extraktor, der die Infobox über diese Klasse findet, hat vorher nichts gefunden: Die Explorer-Vorlage „Markup-Drift“ zeigt es. 2024 bekam die Tabelle eine Beschriftung und eine Conference-Spalte, und „First
season“ und „Head coach“ bekamen einen Zeilenumbruch (`&lt;br&gt;`) statt des Leerzeichens, ihr Text lautet also
„firstseason“ und „headcoach“. 2026 steht in der Beschriftung „teams“ statt „clubs“, die Spalte Club heißt Team,
und die Infoboxen haben „Team colors“ und „Owner(s)“ gegen „Colors“, „Owner“ und „Owners“ getauscht.

Die Pipeline im Profil kommt mit allem zurecht, weil sie die Tabelle über ihre Spaltennamen findet und jedes Label
kennt, das ein Feld je hatte. Ihre Ausgabe wird sogar besser: Von 2024 bis 2026 gehen vier Spalten von 32 NULLs auf
keine. Ein Alarm heißt „sieh dir das an“, nicht „das ist kaputt“. Beide Signale zusammen sagen dir mehr: Die Form hat
sich geändert und die Ausgabe ist schlechter geworden, also stoppen und reparieren; die Form hat sich geändert und
die Ausgabe hat gehalten, also den gespeicherten Fingerabdruck aktualisieren und weitermachen.

<TryThis>

- Geh mit den voreingestellten Häkchen durch die vier Schritte. Welcher Schritt ist in der Form und in der Ausgabe
  still?
- Kreuze „die Beschriftung der Tabelle“ an, den Teil, auf den sich eine für die heutige Seite gebaute Pipeline
  verlässt. Bei welchen Schritten gibt es Alarm? Die Explorer-Vorlage „Für die heutige Seite gebaut“ zeigt, was an
  diesen Tagen mit dieser Pipeline passiert.
- Bei 2024 → 2026 geben die Labels Alarm. Welche Ausgabespalten sind schlechter geworden, welche besser?
- Setz die Schwelle auf 1 Zeile und wähle 2019 → 2020. Zwei Spalten werden markiert. Ist das Drift oder die
  Nachricht einer Saison?
- Im Python-Panel ist der alte Fingerabdruck ein Dictionary, das nach dem letzten Lauf gespeichert wurde. Nimm ein
  Häkchen weg und führe es noch einmal aus: Was ändert sich in der Ausgabe?

</TryThis>

Woher die Robustheit des Extraktors kommt, steht in <ModuleLink to="extract-web/html-selectors" /> (eine Tabelle über
ihre Spaltennamen finden) und bei den Label-Aliasen in <ModuleLink to="extract-web/infobox-labels" />.

**Das Wichtigste:** Speichere einen Fingerabdruck der Teile der Quelle, auf die sich dein Code verlässt, und ein Profil
dessen, was er erzeugt hat, und vergleiche beides bei jedem Lauf. Alarmiere bei den Teilen, auf die du dich verlässt,
notiere den Rest und lies die Ausgabe, bevor du entscheidest: Nicht jede Änderung der Quelle ist ein Bruch.
