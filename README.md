# McKenna's Rallye Simulator 1995

Rallyespiel für den Browser im Stil der neunziger Jahre. Dreizehn Rallyewagen nach echten Vorbildern, 22 Etappen in fünf Rallyes, Rennen gegen KI Gegner, geteilter Bildschirm für zwei Spieler, Meisterschaft mit Service, Schadensmodell und wechselndes Wetter.

Die Fahrwerte der Retro Klasse orientieren sich an technischen Daten historischer Rallyeautos von 1964 bis 1985. Form und Lackierung der Autos stammen aus freien Fotos der Originale, vom Mini Cooper S bis zum Subaru Impreza 555.

Alle Etappen folgen echten Straßen und Feldwegen in Niederbayern, mit Gelände, Luftbild, Häusern und Wald aus amtlichen Geodaten.

| Rallye | Etappen |
|---|---|
| Nicklgut | sechs Etappen rund um Nicklgut, Hausbach und Schloss Ortenburg |
| Vilshofen | Donaubrücke, Schweiklberg, Windorf, Perlbachtal |
| Passau | Veste Oberhaus, Altstadt, Ilztal, Hacklberg |
| Donau und Isar | Befreiungshalle, Weltenburg, Bogenberg, Trausnitz |
| Bayerischer Wald | Ruselberg, Arbersee, Dreisessel, Sonnenwald, alles im Schnee |

Spielen: https://muhsam23.github.io/McKennas-Rallye-Simulator-1995/ oder `index.html` und den Ordner `musik/` herunterladen und die HTML Datei im Browser öffnen.

Im Titelmenü schaltet ein Knopf das Vollbild ein und aus.

Das Gelände geht abseits der Strecke beliebig weit, niemand wird automatisch zurückgesetzt. Abkürzungen kosten Zeit.

Die Fahrphysik rechnet Reifen, Untergrund, Fahrwerk und Antrieb jedes Autos nach veröffentlichten Messwerten. Die KI Gegner fahren mit derselben Physik.

Tageszeit und Wetter sind im Rennen gegen die KI und bei einzelnen Etappen wählbar. Die Gegner ziehen ihre Autos zufällig aus dem Jahrgang des Spielers. Die Wiederholung zeigt die Höhepunkte der Fahrt.

Motoren, Reifen, Aufprall und Wetter klingen nach echten Aufnahmen.

Das Radio hat neun Sender, dazu kommen Titelmusik und Zielmusik. Jedes Rennen beginnt mit einem zufälligen Sender, ist er durchgelaufen, folgt der nächste. Die Lieder werden aus dem Ordner `musik/` neben der HTML Datei gespielt.

## Steuerung

| | Tastatur | Gamepad |
|---|---|---|
| Lenken | Pfeile oder A und D | linker Stick |
| Gas, Bremse | Pfeile oder W und S | Schultertasten hinten |
| Handbremse | Leertaste | B |
| Schalten | E und Q | A und X |
| Kamera | C | Y |
| Zurück auf die Strecke | Enter | Zurück |
| Radio an und aus | R | Steuerkreuz hoch |
| Radiosender | 1 bis 9 | Steuerkreuz links und rechts |
| Ton | M | |
| Pause | Esc | |

### Zu zweit

Beide fahren an einer Tastatur im geteilten Bild, auf Wunsch mit bis zu sieben KI Gegnern.

| | Spieler 1 | Spieler 2 |
|---|---|---|
| Lenken, Gas, Bremse | W, A, S, D | Pfeile |
| Handbremse | Leertaste | Nummernblock 0 |
| Schalten | E und Q | Nummernblock 6 und 4 |
| Kamera | C | Nummernblock 5 |
| Zurück auf die Strecke | F | Enter |

Sind zwei Gamepads angeschlossen, gehört das erste Spieler 1 und das zweite Spieler 2. Radiosender liegen zu zweit nur auf der oberen Zahlenreihe.

Am Handy lenkt Ziehen in der linken Bildhälfte, rechts liegen Gas, Bremse und Handbremse.

## Bauen

```
npm install
npm run build
```

## Quellen

Nicht kommerzielles Fanprojekt. Marken- und Sponsorennamen gehören ihren Inhabern. Einige Fotos sind nur für nicht kommerzielle Nutzung freigegeben, das Spiel darf deshalb nicht verkauft werden.

Fotos, Karten und Klänge mit Urheber und Lizenz: [QUELLEN.md](QUELLEN.md). Lizenztexte der Bibliothek, Schriften und Tonaufnahmen: `LIZENZEN_DRITTER.txt`.
