<script>
	import Lesson from './Lesson.svelte';
	import TryThis from '#lib/ui/TryThis.svelte';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
</script>

Die Wikipedia-Seite der New England Patriots, eines American-Football-Teams, hat rechts eine Infobox, einen Kasten mit
Fakten. Eine ihrer Zeilen zählt die Super-Bowl-Titel des Teams. Sie sieht so aus: `Super Bowl championships:` in
Fettschrift, dann `6`, ein Zeilenumbruch, dann ein Link pro Jahr, `2001`, `2003`, `2004` und so weiter, jeweils
gefolgt vom Spiel in Klammern.

Lies diese Zeile mit `get_text(strip=True)` von BeautifulSoup und dem Regex `Super Bowl championships\s*:\s*(\d+)`,
dem naheliegenden Code, und die Patriots haben **62001** Meisterschaften. So viele hat kein Team. `get_text` geht alle
Textstücke der Zeile durch, entfernt bei jedem die Leerzeichen am Rand und **klebt sie ohne Trennzeichen
aneinander**. Die Stücke `6` und `2001` stehen in verschiedenen Tags, auf dem Bildschirm sind sie also weit
voneinander entfernt. Im String berühren sie sich: `62001`. Der Regex liest dann jede Ziffer, die er findet.

<Lesson />

Die Lösung ist ein Argument: `get_text(' ', strip=True)`. Zwischen den Stücken steht ein Leerzeichen, und der Regex
hört nach der 6 auf. Der Text sieht jetzt etwas seltsam aus (`( XXXVI )`), aber dieses Muster stört das nicht.

<TryThis>

- Lass das Trennzeichen auf _keins (Standard)_. Aus welchen zwei Stücken liest der Regex seine Ziffern? In welchen
  Tags stehen sie?
- Wechsle zu _Leerzeichen_. Sieht sonst etwas im String seltsam aus? Spielt das für diesen Regex eine Rolle?
- Wechsle zu _Leerzeichen-Strich-Leerzeichen_. Warum findet der Regex jetzt nichts? Was sagt das darüber, wie du ein
  Muster gegen extrahierten Text schreiben solltest?
- Öffne den Python-Code. Ersetze die Zeile `li = …` durch
  `li = infobox.find('th', string='Owners').find_next_sibling('td')` und führe ihn ohne Trennzeichen aus. Wie liest
  sich die Owners-Zelle, wenn sie zusammengeklebt ist? (Sie besteht aus einem Link, einem Zeilenumbruch, einem
  weiteren Link und `, Chairman`.)

</TryThis>

Die Stücke tragen eine Bedeutung, die reiner Text verliert: Ein Tag oder ein `<br>` ist eine Grenze, und `get_text`
kennt sie nur, wenn du es ihm sagst. Wähle das Trennzeichen also mit Absicht und sieh dir den String an, bevor du
einen Regex darauf schreibst. Eine Bereichsprüfung auf dem Ergebnis (0 bis 50 Meisterschaften) ist das zweite
Sicherheitsnetz. Solche Prüfungen bekommen ein eigenes Kapitel: <ModuleLink to="quality" />.

**Das Wichtigste:** Textextraktion wirft die Struktur des HTML weg. Wähle das Trennzeichen mit Absicht, prüfe den
extrahierten String und lass eine Bereichsprüfung auffangen, was durchrutscht.
