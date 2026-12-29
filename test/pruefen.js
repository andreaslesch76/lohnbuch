/* Was gerade geprüft werden soll. Bei jeder neuen Testfassung anpassen: Fassung hochzählen, Punkte austauschen. */
window.PRUEFEN = {
  fassung: 'Test 1',
  text: 'Gleicher Stand wie die echte App (v7).',
  punkte: [
    { id: 'v7-plan', titel: 'Auftrag planen', wie: 'Chef-App, Planung: Auftrag für „Test Mitarbeiter“ anlegen. Er erscheint in der Mitarbeiter-App unter Erfassen.' },
    { id: 'v7-fahrt', titel: 'Fahrt und Pause', wie: 'Erfassen: „Fahrt dorthin“, dann „Arbeit starten“. Pause machen und weiterarbeiten.' },
    { id: 'v7-weiter', titel: 'Später weiterführen', wie: 'Auftrag beenden und „Noch nicht fertig“ ankreuzen. Danach steht dort „Weiterführen“.' },
    { id: 'v7-ohne', titel: 'Maschine ohne Fahrer', wie: 'Einen Eintrag ändern, „+ Maschine ohne Fahrer“ antippen. Unter Abrechnen stehen die Stunden getrennt.' },
    { id: 'v7-pdf', titel: 'PDF auf dem Handy', wie: 'Abrechnen, Kunde antippen, „PDF erstellen“. Lässt sich die Datei öffnen?' }
  ]
};
