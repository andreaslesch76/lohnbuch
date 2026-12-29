# Lohnbuch: Hinweise für Claude

Stundenerfassung für Lohnarbeit in der Landwirtschaft. Zwei Apps auf gemeinsamem Code, ohne Build und ohne Bibliotheken. Mit dem Nutzer Deutsch sprechen, einfache Worte. Oberfläche auf Deutsch, per Du.

## Regeln
- **Dieses Repository ist öffentlich.** Keine Namen, Kunden, Stunden, E-Mail-Adressen, Fotos oder geheimen Schlüssel hineinschreiben. Der "publishable" Schlüssel in `config.js` darf öffentlich sein.
- Nur Stunden, keine Preise. GPS und Flächenzähler sind zurückgestellt.
- Passwörter und Konten legt der Nutzer selbst an. Änderungen an der Datenbank vorher mit ihm absprechen.
- Jede Änderung auf `main` geht über GitHub Pages sofort online. Vorher testen.
- Bei jeder Änderung an App-Dateien die Nummer in `sw.js` (`lohnbuch-vN`) erhöhen und `FASSUNG` in `app.js` auf dieselbe Zahl setzen. Sie steht in der Kopfzeile neben „Alles übertragen“.

## Aufbau
- `index.html` (Mitarbeiter, `data-app="ma"`) und `chef.html` (Chef, `data-app="chef"`) laden `config.js`, `daten.js`, `app.js`, `app.css`.
- `daten.js`: Anmeldung, Speicher auf dem Gerät (IndexedDB), Abgleich mit Supabase über REST. Offline zuerst: jede Änderung über `Daten.setze(tabelle, id, felder)`, neuere `ts` gewinnt, gelöscht wird mit `deleted`.
- `app.js`: gesamte Oberfläche. Alle Ausgaben über `esc()` absichern.
- `einrichtung/1-datenbank.sql`: Tabellen `mitglieder`, `einladungen`, `stamm` (kunde, maschine, arbeit, firma, schlag), `einsaetze`, `notizen`, `auftraege` mit Zugriffsregeln. Mitarbeiter sehen nur Eigenes, Abgerechnetes ist für sie gesperrt. Die Datei ist wiederholbar.
- Beide Apps müssen sich nebeneinander auf einem Handy installieren lassen. Darum hat jedes Manifest als `scope` nur seine eigene Seite, und der Ordner leitet auf `index.html` weiter.
- PC-Ansicht: nur Chef-App ab 1080 px Breite (letzter Block in `app.css`, `tabelle()` in `app.js`). Das Handy darf sich dadurch nicht ändern.
- Planung: `auftraege` schreibt nur der Chef. Ein Auftrag gilt als gestartet, sobald ein Einsatz seine id als `auftragId` trägt. Trägt der letzte Einsatz `weiter`, bleibt er offen. Der Fahrer darf jede Reihenfolge wählen. Fahrzeit ist ein eigener Einsatz mit `fahrtZu`. Die Pause zwischen zwei Arbeiten steht nur auf dem Gerät.
- Maschine ohne Fahrer: `extra` am Einsatz und am Auftrag (Kunde fährt selbst). Eigene Stunden für die Abrechnung, nie in Stundensummen und Lohn einrechnen.
- Neue Fassungen: Steigt die Nummer in `sw.js`, laden sich offene Apps selbst neu, aber nie bei offenem Fenster oder halb ausgefülltem Feld (Ende von `app.js`).
- Auswahllisten: Felder mit `data-pick` öffnen den Dialog `pick` (Suche, Anfangsbuchstaben, neu eintragen).
- Schläge mit Karte: `karte.js` ohne Bibliothek, amtliche Dienste mit Pflicht zur Quellenangabe, Feldgrenzen nur für Schleswig-Holstein. `orte.json` ist die Ortsliste für die Suche, Anschriften gehen an keinen Dienst. Gespeichert in `stamm` mit art `schlag`. Der Felddienst erlaubt Abrufe nur von der https-Adresse, nicht von localhost. Fehlgeschlagene Kacheln ruhen 30 Sekunden, nie in einer Schleife anfragen.
- Titelbild: `stamm` mit der id `titel` (art `firma`), nur für angemeldete Mitglieder sichtbar.

## Testversion (`test/`)
- Neue Funktionen kommen zuerst nur in `test/`, nie gleich in die echten Apps. Der Nutzer probiert sie dort aus (`test/chef.html`, `test/index.html`, violette Kopfzeile).
- `test/app.js`, `test/daten.js`, `test/karte.js`, `test/orte.json` und `test/app.css` sind Kopien der echten Dateien mit den Neuerungen. Erst wenn der Nutzer Ja sagt: diese nach oben kopieren und die Nummer in `sw.js` erhöhen. Braucht die Neuerung die Datenbank, zuerst die SQL-Datei absprechen und ausführen.
- Bei jeder Testfassung `test/pruefen.js` anpassen (Fassung, Prüfpunkte mit neuen ids) und die Nummer in `test/sw.js` (`testlohnbuch-N`) erhöhen.
- „Was ist neu?“: Liste `NEUES` in `app.js`, neueste Fassung zuerst, `nr` = Nummer in `sw.js` der echten Apps. Jede Neuerung dort in einfachen Worten eintragen, die App zeigt sie nach dem Update einmal.
- `test/config.js` bleibt leer. Die Testversion läuft nur auf dem Gerät, Beispieldaten stehen in `test/test.js` und sind erfunden. Anmeldung, Einladung und Abgleich zwischen Geräten lassen sich dort nicht prüfen, dafür PGlite nehmen.

## Testen
- `config.js` mit leerer `url` und `key` startet den Testbetrieb ohne Anmeldung, nur auf dem Gerät. Nicht so veröffentlichen.
- Zugriffsregeln lassen sich mit PGlite prüfen: `auth.users`, `auth.uid()` und die Rollen `anon` und `authenticated` nachbilden, dann die SQL-Datei ausführen.
- Nie gegen die echte Datenbank testen, dort liegen echte Stunden.
