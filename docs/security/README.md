# Sicherheits-Baseline

- Keine Geheimnisse oder produktiven Daten im Repository.
- Tenant-Schlüssel werden ausschließlich gegen konfigurierte Einträge aufgelöst.
- Unbekannte Mandanten liefern Problem Details ohne interne Schlüssel.
- Die Web-App lädt Konfiguration serverseitig.
- GitHub Actions verwendet SHA-gepinnte Actions, Minimalrechte und kein
  `pull_request_target`.
- `pnpm security:audit` blockiert bekannte npm-Advisories ab Schweregrad `high`.
- CodeQL analysiert JavaScript/TypeScript und Java/Kotlin mit den erweiterten
  Security Queries.
- Dependency Review prüft neu eingeführte Abhängigkeiten und die vorläufige
  Lizenz-Deny-Liste.
- Dependabot beobachtet npm/pnpm, Gradle und GitHub Actions wöchentlich.
- Der Qualitätsagent besitzt zusätzlich ausschließlich lesende Rechte für Actions,
  Pull Requests und Dependabot-Meldungen (`vulnerability-alerts: read`). Er zeigt einen veralteten Security-/CodeQL-Lauf,
  offene hohe oder kritische Dependabot-Alerts und reguläre Updatevorschläge getrennt
  an; normale Updates sind kein Sicherheitsfund.
- Der einzige produktionsnahe Schreibtest verwendet ein zufälliges synthetisches
  `DEMO-QA-`-Kennzeichen. Die token-geschützte Selbstbereinigung akzeptiert nur den
  Demo-Mandanten, exakt passende Referenz und Kennung sowie höchstens eine Stunde
  alte Vorgänge und löscht Kinddatensätze vor dem Antrag in einer Transaktion.
- Der temporäre Codespaces-Freigabemodus schützt Seiten und gleichursprüngliche API mit
  einem HMAC-signierten, maximal acht Stunden gültigen HttpOnly-/Secure-Cookie. Er
  startet keine Pflegeoberfläche und deaktiviert administrative API-Endpunkte.

Secret Scanning und Push Protection sind im öffentlichen GitHub-Repository aktiv.
Dependabot Alerts und automatische Security Updates sind ebenfalls eingeschaltet.
CodeQL-, Secret-Scanning- und Dependabot-Alerts werden vor jeder Übergabe geprüft.

Threat Modeling, Container-Scans, SBOM, Header-Policy, Rate Limits, WAF und produktive
Secret-Verwaltung sind nach Wahl der Betriebsplattform umzusetzen. Dependency Audit und
CodeQL ersetzen keine Datenschutz-, Penetrations- oder Betriebsfreigabe.

## Sicherheitsneustart vom 28. November 2026

Der veröffentlichte Pilotstand `36b51e4` wurde mit dem vorhandenen iOS-Stand
`17f0057` zusammengeführt. Der letzte Abhängigkeitsscan des aktualisierten Stands
meldet **0 kritische, 0 hohe und 3 mittlere Advisories**. Die verbleibenden
Tooling-Pfade und ihre Nacharbeit sind in
[Abhängigkeiten und Lizenzen](../architecture/dependencies.md) dokumentiert.
Die geltenden Audit- und Merge-Grenzwerte wurden nicht abgesenkt.

Frozen Install, Formatierung, Lint, Typprüfung, Vertrags-, Unit- und
API-Integrationstests sowie Builds für Bürgeransicht, Admin, Mobile und API wurden
lokal erfolgreich ausgeführt. Zusätzlich bestanden 60 Desktop-/Mobil-Browserprüfungen
einschließlich automatisierter Barrierefreiheitschecks und 7 Anmeldeprüfungen.
GitHub-Nachweise und Veröffentlichung werden im [Sicherheits-Pull-Request](https://github.com/RITelsenhans/waste-app/pull/81)
nachgeführt. Dieser Nachweis ist auf bekannte Abhängigkeitsschwächen und die
bestehenden Pilotprüfungen begrenzt und ersetzt keine Produktivfreigabe.
