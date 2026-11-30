# Motivationsboost 2.0 – Entwicklungs- und Abnahmebericht

## In diesem Kandidaten enthalten

- Der Arbeitsbereich beginnt mit dem freien Karrierechat. Für CV/ATS, LinkedIn, Interview und Karriereplanung gibt es eigene Gesprächsmodi. LinkedIn-Antworten sind Entwürfe zur manuellen Übernahme. Das Interviewtraining stellt Fragen nacheinander und kann an frühere Antworten anknüpfen, wenn der Nutzer den Verlauf teilt.
- Ein strukturierter, manuell gepflegter Karrierebogen speichert Ziele, Erfahrung, Aus- und Weiterbildung, Kompetenzen, Sprachen, Arbeitspräferenzen, Region und Schreibstil pro Konto in IndexedDB. Das Chatfenster speichert höchstens 40 Nachrichten. Die derzeitige Nachricht ist der Standardkontext. Nutzer können höchstens vier gekürzte frühere Nachrichten, das gespeicherte Profil und den Schreibstil einzeln zuschalten. Ein vollständiger CV wird über den Chat nur verarbeitet, wenn der Nutzer ihn selbst in das Nachrichtenfeld eingibt. Die Nachricht ist auf 2400 Zeichen begrenzt.
- Die Karriere-Daten lassen sich über den bestehenden Arbeitsplatz-Export sichern und wiederherstellen, optional verschlüsselt. Ältere Sicherungen ohne Karrierefeld übernehmen die vorhandenen Datenformate und belassen ein inzwischen angelegtes Karriereprofil. Der Löschpfad im Browser schliesst Profil, Chat und Radar ein. Dateisicherungen auf anderen Geräten lassen sich über den aktuellen Browser nicht löschen.
- Die Stellensuche kann aus dem Chat ausgeführt werden. Ein einzelner reservierter OpenAI-Responses-Aufruf wählt höchstens das serverseitig erlaubte Nur-Lese-Werkzeug. Suchbegriffe bleiben beim anschliessenden Feedabruf innerhalb der App. Das Werkzeug kontaktiert ausschliesslich die bekannten Arbeitgeberfeeds, übermittelt keine Suchbegriffe an Greenhouse und liefert Original-Links direkt an das UI. Suche und Detailabruf teilen sich die bestehende Datenquelle. Der sichtbare Wert von 0 bis 100 misst die Abdeckung der Suchbegriffe. Feeds, deren Abruf scheitert, werden ausgewiesen.
- Das Radar wiederholt die Suche täglich oder wöchentlich im geöffneten Arbeitsbereich. Gespeichertes Profil und Region dienen als Filter. Bereits beobachtete Original-URLs werden für die Kennzeichnung neuer Ergebnisse lokal berücksichtigt.
- Das Bewerbungsjournal ergänzt Kontakte, Notizen, weitere Status und die letzten 100 Statuswechsel. Alte Browserdaten und Backups bleiben lesbar. Die bisherigen Datenbankstatus bleiben kompatibel. Die Sprache der erzeugten Bewerbungsunterlagen kann unabhängig von der Oberfläche gespeichert werden.
- Die vier Sprachvarianten der Landingpage erhalten die Karrierepositionierung, konkrete Beispiele und Open-Graph-Daten hinter `MOTIVATIONS_CAREER_LANDING_PUBLIC`. Der bestehende öffentliche Release-Schalter und die KI-Aktivierung sind zusätzliche Bedingungen.

## Wirtschaftlichkeit

Die neue Chataktion verwendet die vorhandenen Berechtigungen und reserviert vor dem Provideraufruf zwei Credits. Die Bewerbungsmappe verwendet sechs Credits und die Belegauswahl für das einzelne Schreiben weiterhin drei. Der Tarifcode reserviert höchstens CHF 0.01 pro eingesetztem Credit für KI; der effektive, anhand der Token berechnete Betrag kann tiefer sein. Bei unklarem Providerverbrauch bleibt die Reserve offen. Die Suche selbst nutzt keine kostenpflichtige Such-API. Datenbank-, Hosting-, Support- und Zahlungsgebühren sind in der folgenden Modellrechnung offen.

| Angebot | Öffentlicher Preis | KI-Reservierungsobergrenze aus dem vollen Kontingent |
| --- | ---: | ---: |
| FREE mit bewilligtem Startguthaben | CHF 0 | CHF 0.03 einmalig |
| Wochenpass | CHF 8.90 | CHF 0.20 pro Pass |
| Monat | CHF 19.90 | CHF 0.60 je Monat |
| Jahr | CHF 119.00 | CHF 0.60 je Kontingentmonat, höchstens CHF 7.20 je Vertragsjahr |
| PLUS | CHF 34.90 | CHF 1.60 je Monat |
| Zusatzpaket klein | CHF 9.90 | CHF 0.40 je Paket |
| Zusatzpaket gross | CHF 19.90 | CHF 1.00 je Paket |

Das Jahr mit vollständigem Verbrauch, PLUS mit vollständigem Verbrauch, hohe FREE-Nutzung und wiederholte fehlgeschlagene Anfragen sind gesondert zu prüfen. Die 80-%-Marge erfordert einen Nettoerlös nach den anwendbaren Abzügen und vollständige variable Kosten je Szenario. Anbieterabrechnung, Schweizer Steuerbehandlung, Payrexx-Auszahlungen und Infrastrukturverbrauch fehlen als Belege. Die Produktivmarge bleibt offen. [OpenAI API Preise](https://developers.openai.com/api/docs/pricing)

## Nachweise und verbleibende Abnahme

- **Quellen live erreichbar:** Vier öffentliche Greenhouse-Feeds antworteten am 30. November 2026. Die Antworten enthielten 41, 131, 9 und 893 veröffentlichte Einträge für Proton, On, Scandit und Databricks. Diese Prüfung erfasst die Anbieterendpunkte. Sie belegt keine OpenAI-Werkzeugausführung mit dem Produktionskonto. [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html)
- **Produktionsreferenz:** Die öffentliche Domain wurde vor Umsetzung dem Commit `ddd1527` zugeordnet. /android und das Android-Manifest sind erreichbar. Die öffentliche Asset-Links-Antwort enthielt eine leere Liste. Signierung, Google Play und ein physisches Android-Gerät sind offen.
- **Datenschutztext zur Freigabe:** Der Karrierebereich speichert Profil, Chatverlauf und Job-Radar pro Browserkonto. Ein beauftragter KI-Chat übermittelt die aktuelle Nachricht und die ausgewählten Textfelder. Zeitpunkt, Aufbewahrung beim Anbieter, Rechtsgrundlage und Betreiberzusagen müssen vor einer öffentlichen Freigabe mit den tatsächlichen Vertrags- und Betriebsdaten abgeglichen werden.
- **Funktional noch offen:** Beleggebundene Extraktion mit Widerspruchsprüfung, qualifizierte Stellenanalyse nach Muss- und Wunschkriterien, geografische Radius- und breitere Portalsuche, dedizierte CV-Änderungsvorschläge mit einzelnem Annehmen und Ablehnen, vollständige CV-PDF-Ausgabe, LinkedIn-Datenexportanalyse, aktuelle Weiterbildungssuche und Sprachmodus.
- **Betrieblich noch offen:** Server-Radar bei geschlossenem Browser, Push und E-Mail, Dokumentenzuordnung und Bewerbungsanalysen, endgültige Rechtstexte, öffentliche Anwendungsseiten, Suchindexierung nach Freigabe, Provider- und Marginabnahme, Release und anschliessende Aktualisierung der Referenz auf TH Analytica.

Den Ausgangsstand dokumentiert der [Soll-Ist-Abgleich](./MOTIVATIONSBOOST-2-AUDIT.md).
