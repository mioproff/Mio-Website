# Mio – das bin ich

Persönliche Website mit Vercel Functions und Vercel Blob. Es gibt keinen
separaten Server und keine lokale Datendatei: Beiträge und Bilder liegen in
Vercel Blob, damit sie Deployments überleben.

## Kostenlos auf Vercel veröffentlichen

1. Änderungen in das GitHub-Repository pushen und das Repository im Vercel-Dashboard importieren. Vercel erkennt die statische Website und die Funktionen unter `api/` automatisch.
2. Im Vercel-Projekt unter **Storage** einen **öffentlichen Blob Store** anlegen und mit dem Projekt verbinden. Öffentlicher Zugriff ist nötig, weil die Website Blog-Bilder ohne Anmeldung anzeigen soll. Vercel richtet die Speicher-Zugangsdaten für verbundene Functions ein.
3. Unter **Settings → Environment Variables** `ADMIN_PASSWORD` als starkes, eigenes Passwort setzen. Es muss für **Production** aktiviert sein. Danach neu deployen.
4. Die Website unter der Vercel-Adresse öffnen. Unter `/sites/admin.html` zuerst mit `ADMIN_PASSWORD` anmelden. Die Sitzung läuft nach acht Stunden ab und kann jederzeit über **Abmelden** beendet werden.
5. Im Admin-Bereich kannst du unter **Lebenslauf-Generator** deinen öffentlichen Lebenslauf erstellen. Die Seite `/lebenslauf.html` bietet eine druckfertige Ansicht; im Druckdialog lässt sie sich als PDF speichern.

Für lokale Tests: `npm install`, `npx vercel login`, `npx vercel link`, `npx vercel env pull .env.local` und anschließend `npx vercel dev`. Die lokale Entwicklungsumgebung braucht einen mit dem Projekt verbundenen Blob Store.

Der Admin-Zugang verwendet ein signiertes, `HttpOnly`-Session-Cookie; das Passwort wird nicht im Browser gespeichert. Beiträge, Bilder und Lebenslauf sind öffentliche Inhalte. Veröffentliche im Lebenslauf deshalb nur Kontaktdaten, die für alle Besucher sichtbar sein dürfen.

## Kosten und Grenzen

Vercels Hobby-Plan kostet derzeit 0 $ und ist für persönliche, nicht-kommerzielle Projekte gedacht. Das kostenlose Blob-Kontingent umfasst derzeit 1 GB Speicher, 10 GB Datentransfer, 10.000 einfache und 2.000 erweiterte Operationen pro Monat. Limits und Bedingungen können sich ändern; den aktuellen Verbrauch im Vercel-Dashboard prüfen. Keine Dateien oder Passwörter werden in Git gespeichert.
