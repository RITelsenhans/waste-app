# ADR-0015: Kompakte Bürgerservices und lokale Fotoerkennung

- Status: angenommen
- Datum: 28. November 2026
- Auftrag: Weboberfläche verdichten, Beispiele vervollständigen und eigene Fotos ausschließlich im Browser auswerten.

## Entscheidung

Die bestehenden Next.js-Seiten bleiben erhalten. Der Kalender zeigt sofort drei Monate mit kurzen, vollständig lesbaren Abfallarten und einer aufklappbaren ausführlichen Liste. Gelbe Tonne öffnet die gefilterten Verpackungstermine; Gelber Sack öffnet den passenden ABC-Eintrag. Auf Mobilgeräten und bei Vergrößerung bleibt natürlicher Textumbruch und vertikales Scrollen erlaubt. Das Desktop-Ziel ist ein nutzbarer Erstzustand bei 1366 × 768 ohne unnötige Leerflächen.

Problemvorlagen befüllen weiterhin editierbare Felder. Sperrmüll erhält eine optionale, separat gespeicherte Abholadresse. Die gewählte Hauptadresse bleibt unverändert. Diese Demo-Freitexteingabe validiert Länge, aber keine tatsächliche Zuständigkeit oder Tourenzuordnung. Vor realem Betrieb muss die Adresse gegen das kommunale Adressverzeichnis aufgelöst und der Termin dafür neu geprüft werden.

Die drei Containerangebote teilen einen Katalog für Maße, Volumen und Materialien. Beispielpreise werden in Eurocent je Kommune über die vorhandene geschützte Pflege gespeichert und im bestehenden Pflegeprotokoll dokumentiert. Alte Clients ohne Preisfelder verändern vorhandene Preise nicht. Preisänderungen veröffentlichen unmittelbar wie die bestehende Kommunenkonfiguration. Es entstehen weder Bestellung noch Zahlungsforderung.

Der 24/7-Antrag, die digitale Zufahrtskarte und die Simulation erhalten drei getrennte Routen (Präzisierung durch D-076 vom 29. November 2026). Der synthetische Vorgang bleibt in der Sitzung derselben Kommune abrufbar. Vollständige Hochformat-Szenen ersetzen die abgeschnittenen Hintergrundbilder. Zugangsschein, Abgabeprotokoll und Beispielrechnung (5 Euro brutto) werden im Desktop neben dem Ablauf und mobil darunter aufgebaut. Dies ersetzt auf Nutzerwunsch das automatische Rechnungs-Popup. Die fertige Beispielrechnung erläutert RegioConnect → SAP FI als vorgesehenen Folgeprozess und kennzeichnet ausdrücklich, dass keine SAP-Buchung stattfindet. Keine neue SAP-, Zahlungs- oder Hardwareanbindung.

Ungültige gespeicherte Vorgänge werden nicht gerendert. Bei gesperrtem Sitzungsspeicher hält ein ausschließlich flüchtiger, nach Kommune getrennter Speicher den Ablauf bei interner Seitennavigation bedienbar; nach einem vollständigen Neuladen kann in diesem Fall ein neuer Demo-Zugang nötig sein. Tokens bleiben außerhalb von URLs. Anfragen brechen nach 15 Sekunden mit einer bedienbaren Fehlermeldung ab; explizite Wiederholungen derselben Anfrage behalten ihren Idempotenzschlüssel. Gezielte Safari/WebKit-iPhone-Prüfungen prüfen den vollständigen Ablauf, die Belege und die Fehlerfälle zusätzlich zu Chromium. Sie ersetzen keine Prüfung der installierten TestFlight-App auf einem realen Gerät.

## Ergänzung zur Bedienbarkeit vom 29. November 2026 (D-077)

Die Auswahl der Abholadresse erklärt direkt, dass sie Termine und örtliche Hinweise bestimmt. Der große Adresswechsel-Button entfällt auf der Startkarte; „Abholadresse ändern“ ist über den Footer erreichbar. Mobil bestimmt der Inhalt die Höhe der Startkarte, damit die vier Schnellaktionen früher sichtbar sind. Die Desktop-Gestaltung bleibt erhalten. Die mobile Hauptnavigation erhält 12 CSS-Pixel Mindestabstand nach unten und seitlich sowie zusätzliche Safe-Area-Abstände, soweit die WebView sie meldet. Der Seiteninhalt und der Scrollbereich für Tastaturfokus reservieren entsprechend Platz.

Auf der Zufahrtskarte ersetzt „Buchung abschließen“ den erneuten Antrag. Der Zugang ist bereits nach dem Antrag serverseitig gespeichert. Diese Aktion bestätigt den Abschluss in der Oberfläche und bietet den Rückweg zu den Services; sie erstellt keinen zweiten Zugang und simuliert keine Ein-/Ausfahrt. Die Simulation bleibt freiwillig zugänglich. Bei erneutem Öffnen bleibt die vorhandene Zufahrtskarte verfügbar. Die Abschlussanzeige selbst ist ein lokaler Anzeigezustand und kein zusätzlicher fachlicher Status.

Die Simulationsbilder werden vollständig, aber abhängig von der Bildschirmhöhe kleiner angezeigt. Die ersten beiden Belege stehen auf größeren Bildschirmen nebeneinander; der Rechnungsbetrag und der SAP-Hinweis bleiben sofort sichtbar, Preisdetails sind aufklappbar. Ziel ist die vollständige Standardansicht bei 1366 × 768 ohne Seitenscrollen. Bei kleinen Bildschirmen, vergrößertem Text und aufgeklappten Details bleibt natürliches Scrollen möglich; Inhalte werden nicht abgeschnitten.

### Kontrast der mobilen Navigation (D-078)

Die untere mobile Hauptnavigation erhält eine gemeinsame blaue Fläche mit weißen Symbolen und Beschriftungen. Der aktive Bereich besitzt eine helle Fläche und blauen Inhalt. Innen liegende, kontrastreiche Fokusringe bleiben sichtbar; die bestehende Höhe und der Abstand zu den Geräteecken bleiben erhalten. Die Farbwerte liegen in den Design Tokens und gelten für beide Demo-Kommunen unabhängig von deren übrigen Markenfarben. Die Desktopnavigation bleibt unverändert.

## Fotoerkennung und Datenschutz

Die vom Nutzer gewählte Richtung ist ausdrücklich **lokal im Browser, ohne Versand der Fotos**. Eigene Fotos und die drei festen Demo-Zuordnungen sind getrennt wählbar. Eigene Bilder werden mit `@huggingface/transformers` 4.3.2 und dem quantisierten CLIP-Modell `Xenova/clip-vit-base-patch32` verarbeitet. Die Modellrevision ist auf `6b7c523703ae26e39be4b03774966f8571c7f523` festgelegt. Ein Web Worker mit einthreadigem WASM hält die Oberfläche bedienbar; WebGPU und native Node-Ausführung sind nicht erforderlich.

Vor der ersten Auswertung wird auf den Download von ungefähr 180 MB Modell-/Laufzeitdaten und Browser-Cache hingewiesen. Der Download beginnt erst mit „Foto lokal erkennen“. Externe Modell-/Runtime-Anbieter sehen dabei übliche Verbindungsdaten, aber keine Bilder. Für eine produktive Kommune bleiben Selbsthosting, CSP, Cachebudget, Lieferkettenprüfung und organisatorische Datenschutzfreigabe offen. Der gepinnte Modellstand vermeidet stillen Wechsel der Modellgewichte; er ist keine vollständige Lieferkettengarantie.

Zugelassen sind JPEG, PNG und WebP bis 8 MB, maximal 24 Megapixel. Nach lokaler Dekodierung wird auf maximal 1024 Pixel Kantenlänge verkleinert und als JPEG neu erzeugt; eingebettete Metadaten werden nicht übernommen. Bild und Vorschau existieren nur im Arbeitsspeicher. Entfernen, Moduswechsel und Verlassen beenden den Worker und geben Vorschau-URLs frei. Es gibt keine Foto-API, Uploadspeicherung, Bildtelemetrie oder serverseitige Bilderkennung. Nur nach bewusster Bestätigung wird ein fest zugeordneter Sachbegriff beim kommunalen ABC abgefragt.

Das Modell vergleicht begrenzte Gegenstandskategorien inklusive Negativklassen für Personen, Tiere und unklare Motive. Niedrige oder dicht beieinanderliegende Scores führen zu „nicht eindeutig erkannt“. Scores sind keine kalibrierten Wahrscheinlichkeiten und werden nicht als Trefferquote ausgewiesen. Jede Erkennung bleibt ein zu bestätigender Vorschlag. Materialinhalt, Schadstoffe und baurechtliche Herkunft sind aus einem Foto nicht sicher ableitbar. Mehrere ABC-Treffer werden vollständig angezeigt, insbesondere Verpackungsstyropor versus Dämmplatten. Ausfall, Abbruch und unpassende Dateien haben verständliche Meldungen; die Textsuche bleibt verfügbar.

## Daten, Nachweise und Grenzen

Flyway V14 ergänzt Preise, Abholadresse und ausschließlich synthetische ABC-Einträge. Bestehende Datensätze und angewandte Migrationen bleiben erhalten. Tests prüfen Validierung und Rückwärtskompatibilität der Preise, kommunale Trennung, gespeicherte Abholadresse, negative Erkennungsfälle, Bedienwege, kleine Bildschirme und automatisierte WCAG-Prüfungen einschließlich Rechnung. Zusätzlich wurde tatsächliche lokale Inferenz mit einem Toasterbild geprüft: Vorschlag Elektrogerät, keine Nicht-GET-Netzwerkanfrage und anschließende ABC-Zuordnung. Ein veränderter Bildausschnitt wurde beim zweiten Durchlauf als nicht eindeutig erkannt zurückgewiesen; auch dabei wurde kein Foto versendet. Das ist ein Funktionsnachweis, keine allgemeine Erkennungsgüte- oder Sicherheitszertifizierung.

Schadstoffmobil wird als nächster fachlicher Ausbau vorgeschlagen: kommunale Haltestellen mit Datum, Zeitfenster, Annahmebedingungen und Verknüpfung aus Kalender/Standorten/ABC. Aachen verknüpft das Angebot bereits mit dem Abfallkalender; München zeigt Haltestellen und Termine für das Giftmobil. Reale Termine werden nicht erfunden. In diesem Auftrag entsteht nur ein entsprechend gekennzeichneter ABC-Beispielhinweis.

Quellen: [Aachen Schadstoffmobil](https://serviceportal.aachen.de/de/suche/-/vr-bis-detail/dienstleistung/2780/show), [München Giftmobil](https://www.awm-muenchen.de/abfall-entsorgen/abgabestellen/giftmobil), [Modell und Lizenz](https://huggingface.co/Xenova/clip-vit-base-patch32), [Transformers.js](https://huggingface.co/docs/transformers.js/index).
