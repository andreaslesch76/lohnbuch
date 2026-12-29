/* Was gerade geprüft werden soll. Bei jeder neuen Testfassung anpassen: Fassung hochzählen, Punkte austauschen. */
window.PRUEFEN = {
  fassung: 'Test 19',
  text: 'Neu: Schläge mit Luftbild, Feldgrenzen und Hektar. Die Karte öffnet sich rund um Witzwort.',
  punkte: [
    { id: 't19-fahrer', titel: 'Spontan mit Fahrer', wie: 'Chef-App: Erfassen, Arbeit und Kunde wählen, „+ Weitere Maschine“, Fahrzeug und als Fahrer „Test Mitarbeiter“ wählen, starten. Die App fragt, ob der Auftrag übertragen werden soll. Danach im selben Browser die Mitarbeiter-App öffnen: Der Auftrag steht unter „Geplant“ und wird dort mit „Starten“ begonnen. Oder oben bei „Fahrer“ gleich den Mitarbeiter wählen.' },
    { id: 't18-maschinen', titel: 'Weitere Maschinen beim Starten', wie: 'Erfassen, unter „Neue Arbeit starten“ oder „Andere Arbeit starten“ auf „+ Maschine ohne Fahrer“ tippen, Fahrzeug und Gerät wählen, Arbeit starten. Oben bei der laufenden Arbeit stehen dann alle Maschinen, nach „Fertig“ sind sie schon eingetragen.' },
    { id: 't17-fahrt', titel: 'Fahrt ohne Anschrift', wie: 'Chef-App: Erfassen, bei „Gut Probe“ auf „Fahrt dorthin“. Die App sagt, dass die Anschrift fehlt. „Anschrift eintragen“ antippen, Straße und Ort eingeben, speichern: Jetzt steht dort „Hof in Google Maps öffnen“.' },
    { id: 't16-zufahrten', titel: 'Mehrere Zufahrten', wie: 'Chef-App: Betrieb, Schläge, einen Schlag öffnen, „Auf der Karte ändern“, „Zufahrten setzen“. Zwei Stellen antippen, übernehmen und speichern. Eine gesetzte Zufahrt noch einmal antippen entfernt sie. In der Mitarbeiter-App steht beim Schlag dann für jede Zufahrt ein eigener Knopf.' },
    { id: 't15-maps', titel: 'Hof in Google Maps', wie: 'Mitarbeiter-App: Einen Auftrag bei „Hof Musterfeld“ starten, dann „Hof in Google Maps öffnen“. Maps zeigt das Landeshaus in Kiel, das ist nur eine Beispielanschrift. Andere Testkunden haben keine Anschrift, dort fehlt der Knopf.' },
    { id: 't14-dunkel', titel: 'Farben im dunklen Modus', wie: 'Handy im dunklen Modus, Abrechnen: Rot (abgerechnet) und Gelb (offen) sind jetzt kräftiger. Auf einen Blick zu unterscheiden, auch draußen?' },
    { id: 't13-pc', titel: 'Abrechnen nur am PC', wie: 'Chef-App am Handy: Abrechnen, Kunde antippen. Du siehst alle Einträge und kannst sie kopieren, aber nicht abrechnen. Am PC stehen dort zusätzlich „Als abgerechnet markieren“, PDF und CSV.' },
    { id: 't12-jahr', titel: 'Abrechnen nach Monaten', wie: 'Chef-App am PC: Abrechnen. Oben das Jahr: Gelb ist offen, Rot ist abgerechnet. Einen Monat antippen, darunter stehen seine Kunden. Einen Kunden als abgerechnet markieren: Er bleibt stehen und wird rot, das Monatsfeld füllt sich.' },
    { id: 't11-rot', titel: 'Abgerechnetes in Rot', wie: 'Chef-App am PC: Unter Abrechnen einen Kunden als abgerechnet markieren, dann Stunden öffnen. Seine Einträge sind hellrot hinterlegt. Gut zu erkennen und noch gut zu lesen?' },
    { id: 't10-abrechnen', titel: 'Abrechnen', wie: 'Chef-App: Abrechnen, dann „Gut Probe“ antippen. Alle Einträge des Monats stehen einzeln darunter, am Ende die Summe. Noch einmal antippen schließt den Kunden wieder.' },
    { id: 't9-klappen', titel: 'Betrieb aufklappen', wie: 'Chef-App: Betrieb. Die Listen sind eingeklappt, daneben steht die Anzahl. Auf „Maschinen“ tippen öffnet die Liste, noch einmal tippen schließt sie. „Neue Maschine“ geht auch ohne Aufklappen.' },
    { id: 't8-fassung', titel: 'Fassung', wie: 'Oben rechts neben „Alles übertragen“ steht klein die Fassung, hier „v9“. So siehst du später in den echten Apps, ob ein Handy schon die neue hat.' },
    { id: 't7-reiter', titel: 'Aktualisieren', wie: 'Einen anderen Reiter öffnen, zum Beispiel Planung, und die Seite aktualisieren. Der Reiter bleibt offen. Nach einem ganz neuen Start beginnt die App wieder vorn.' },
    { id: 't7-start', titel: 'Startausschnitt', wie: 'Chef-App: Betrieb, „Neuer Schlag“, „Feld auf der Karte wählen“. Die Karte zeigt etwa 15 km rund um Witzwort. Passt der Ausschnitt?' },
    { id: 't6-antippen', titel: 'Schlag anlegen', wie: 'Chef-App: Betrieb, Schläge, „Neuer Schlag“. Name und Kunde eintragen, dann „Feld auf der Karte wählen“, Ort suchen und das Feld antippen.' },
    { id: 't6-zeichnen', titel: 'Selbst zeichnen und Zufahrt', wie: 'In der Karte auf „Selbst zeichnen“ tippen und die Ecken setzen. Danach „Zufahrt setzen“ probieren.' },
    { id: 't6-waehlen', titel: 'Schlag auswählen', wie: 'Unter Erfassen den Kunden „Hof Musterfeld“ wählen, dann auf Schlag tippen. Die Hektar tragen sich von selbst ein. In der Planung geht es genauso.' },
    { id: 't6-fahrer', titel: 'Karte für den Fahrer', wie: 'Mitarbeiter-App: Bei einem geplanten Auftrag auf „Karte“ tippen, dann „Hinfahren“. Am besten am Handy.' },
    { id: 't6-bedienung', titel: 'Bedienung am Handy', wie: 'Karte mit einem Finger schieben, mit zwei Fingern vergrößern. Trifft man die Felder gut?' }
  ]
};