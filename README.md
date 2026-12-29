# Lohnbuch

Stundenerfassung für Lohnarbeit in der Landwirtschaft, mit zwei Apps:

- `index.html`: Mitarbeiter-App (starten, pausieren, beenden, nachtragen, eigene Stunden, Notiz an den Chef)
- `chef.html`: Chef-App (Übersicht, alle Stunden, Abrechnen je Kunde, Mitarbeiter, Kunden, Maschinen, Arbeiten)

Ohne Eintrag in `config.js` laufen beide im Testbetrieb: ohne Anmeldung und nur auf diesem Gerät.

## Einrichtung

### 1. Supabase
1. Auf supabase.com ein eigenes Projekt für diesen Betrieb anlegen, Region in der EU wählen. Nicht mit anderen Daten mischen.
2. **SQL Editor**: Inhalt von `einrichtung/1-datenbank.sql` einfügen und ausführen.
3. **Authentication > Sign In / Providers > Email**: "Confirm email" ausschalten. Die eingebauten Mails von Supabase sind stark begrenzt. Ein Konto allein gibt noch keinen Zugriff, dafür ist der Einladungscode nötig.
4. **Authentication > Users > Add user**: Konto für den Chef anlegen (E-Mail und Passwort).
5. **SQL Editor**: `einrichtung/2-chef-anlegen.sql` einfügen, E-Mail und Namen eintragen, ausführen. Die ausgefüllte Fassung nicht auf GitHub speichern.

### 2. config.js
Aus **Project Settings > API** die Project URL und den "publishable" (oder "anon") Schlüssel eintragen. Dieser Schlüssel darf öffentlich sein, die Zugriffsregeln der Datenbank schützen die Daten. **Niemals** den "secret" oder "service_role" Schlüssel eintragen.

### 3. GitHub Pages
1. Neues Repository anlegen und den Inhalt dieses Ordners hochladen.
2. **Settings > Pages**: "Deploy from a branch", Branch `main`, Ordner `/ (root)`.
3. Adressen: `https://NAME.github.io/REPO/` für Mitarbeiter, `https://NAME.github.io/REPO/chef.html` für den Chef.

Das Repository ist öffentlich. Keine Namen, Kunden, Stunden oder Fotos hineinlegen.

### 4. Supabase kennt die Adresse
**Authentication > URL Configuration**: Site URL auf die Pages-Adresse setzen und unter Redirect URLs `https://NAME.github.io/REPO/**` ergänzen. Das braucht der Link "Passwort vergessen". Damit diese Mails zuverlässig ankommen, ist ein eigener Mailversand (SMTP) nötig.

### 5. Loslegen
1. Chef-App öffnen, anmelden, auf den Startbildschirm legen.
2. **Betrieb**: Startdatei einlesen oder Kunden, Maschinen und Arbeiten von Hand anlegen.
3. **Betrieb > Einladen**: Name eingeben und den Link an den Mitarbeiter schicken. Er legt sein Konto selbst an.

## Gut zu wissen
- Ohne Netz erfasste Arbeiten bleiben auf dem Gerät und werden übertragen, sobald die App mit Netz offen ist.
- Abgerechnete Einträge können Mitarbeiter nicht mehr ändern.
- Gesperrte Mitarbeiter verlieren den Zugriff, ihre Stunden bleiben erhalten.
- Kostenlose Supabase-Projekte werden nach längerer Zeit ohne Nutzung angehalten und müssen dann im Dashboard wieder gestartet werden. Automatische Sicherungen sind dort nicht enthalten, deshalb regelmäßig CSV speichern.
- Für die Daten der Mitarbeiter ist der Betrieb verantwortlich.
- Nach Änderungen an den Dateien in `sw.js` die Nummer in `lohnbuch-v10` erhöhen.