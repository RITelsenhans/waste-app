# ADR-0014: Kommunenprofile und Funktionsschalter im synthetischen Piloten

- Status: angenommen
- Datum: 28. November 2026
- Auftrag: zwei Demo-Kommunen mit getrennten Funktionen, Farben und Logos durchgängig einrichten und prüfen.

## Entscheidung

Aachen (`demo`) bleibt erhalten. `lindenstadt` ist eine vollständig erfundene zweite Kommune mit eigenen Adressen, Terminen, Standorten, Hinweisen und Regeln. Flyway V12 ergänzt die vorhandene PostgreSQL-Pflege um Logo und Funktionsschalter. Die Registrierung von Kommunen bleibt dateibasiert; Branding und Schalter werden zur Laufzeit aus der Datenbank darübergelegt. Dies konkretisiert ADR-0002 für den bereits bestehenden Datenbankpiloten.

Die geschützte Kommunenpflege kann neun Angebote schalten. Speichern veröffentlicht sofort; die Oberfläche benennt diese Wirkung. Nicht übergebene Felder bleiben erhalten, damit ältere Clients keine Schalter zurücksetzen. SortierKompass benötigt das Abfall-ABC. Die Startseite und Adressauswahl bleiben immer erreichbar. Für Aachen werden bei der Migration keine Funktionswerte erzwungen: bestehende Datei- oder Umgebungswerte gelten bis zur ersten bewussten Änderung in der Pflege weiter.

Die öffentlichen Content-/Vorgangsdienste prüfen die aktuelle Konfiguration vor Lesezugriffen bzw. neuen Anträgen. Ausgeschaltete Angebote liefern 404. Bereits angelegte Vorgänge bleiben mit ihrem Zugangsschlüssel abrufbar; begonnene synthetische Zufahrten dürfen abgeschlossen werden. Die geschützte Redaktion darf deaktivierte Inhalte weiter vorbereiten. Der gemeinsame Pilotzugang erlaubt weiterhin die Pflege aller Demo-Kommunen; dies ist keine Berechtigungstrennung zwischen produktiven kommunalen Redaktionen.

Logos stammen aus einem begrenzten lokalen Katalog. Es gibt keine externen Logo-URLs, SVG-Uploads oder neue Dateiannahme. Neue echte Kommunenlogos können später geprüft in den Katalog aufgenommen werden. Beide Farben werden serverseitig gegen Weiß mit mindestens 4,5:1 geprüft, da sie weiße Beschriftungen tragen. Nur das unveränderte bisherige Standard-Türkis wird geringfügig abgedunkelt. Dies ist ein Teilnachweis, keine vollständige WCAG-Zertifizierung.

Web-Routen, Navigation, Startseitenkarten und Datenabrufe berücksichtigen dieselben Schalter. Ein Kommunenwechsel verwirft den bisherigen Oberflächenzustand; lokale Adress-/Filterwerte bleiben pro Kommune getrennt. Der getrennte Vite-/Capacitor-Technikpilot erhält Auswahl, Logo, Farben und getrennte Adresseinstellungen sowie die Kalendersperre. Die gehostete TestFlight-Vorführungsvariante übernimmt die Webansicht; eine neue native Binärdatei wird in diesem Auftrag nicht verteilt.

## Grenzen und Anschluss

Die bereits in der Railway-Vorschau angewandte V12 bleibt unverändert. V13 entfernt ausschließlich die initialen Aachen-Funktionswerte, solange noch keine Kommunenpflege protokolliert ist. Bewusst gespeicherte Einstellungen und Lindenstadt bleiben erhalten. Damit funktionieren frische Installationen und Updates bestehender Vorschauen ohne Eingriff in die Migrationshistorie.

Änderungen erzeugen einen Eintrag im bestehenden Pflegeprotokoll. Dieser nennt Kommune, Zeitpunkt und den gemeinsamen Pilotzugang, speichert jedoch noch keine revisionsfähigen Vorher-/Nachher-Versionen. Mehrstufige Freigabe, Konfigurationsversionen, Rollback und persönliche Rollen bleiben für den produktiven Ausbau offen. Neue Pakete und produktive Daten werden nicht eingeführt.

Tests prüfen getrennte Adressen, API-Sperren unabhängig von der Oberfläche, Rückwärtskompatibilität, Validierung von Farben/Logos/Schaltern, gespeicherte Änderungen und automatisierte Barrierefreiheit auf Desktop und Mobilgerät. Echte Geräte und assistive Technologien benötigen weiterhin eine eigene Abnahme.
