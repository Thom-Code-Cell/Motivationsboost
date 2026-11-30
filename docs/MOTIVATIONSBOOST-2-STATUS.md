# Motivationsboost 2.0 – Entwicklungs- und Abnahmebericht

## In diesem Kandidaten enthalten

- Der Arbeitsbereich beginnt mit dem freien Karrierechat. Für CV/ATS, LinkedIn, Interview und Karriereplanung gibt es eigene Gesprächsmodi. LinkedIn-Antworten sind Entwürfe zur manuellen Übernahme. Das Interviewtraining stellt Fragen nacheinander und kann an frühere Antworten anknüpfen, wenn der Nutzer den Verlauf teilt.
- Ein strukturierter, manuell gepflegter Karrierebogen speichert Ziele, Erfahrung, Aus- und Weiterbildung, Kompetenzen, Sprachen, Arbeitspräferenzen, Region und Schreibstil pro Konto in IndexedDB. Das Chatfenster speichert höchstens 40 Nachrichten. Die derzeitige Nachricht ist der Standardkontext. Nutzer können höchstens vier gekürzte frühere Nachrichten, das gespeicherte Profil und den Schreibstil einzeln zuschalten. Ein vollständiger CV wird über den Chat nur verarbeitet, wenn der Nutzer ihn selbst in das Nachrichtenfeld eingibt. Die Nachricht ist auf 2400 Zeichen begrenzt.
- Die Karriere-Daten lassen sich über den bestehenden Arbeitsplatz-Export sichern und wiederherstellen, optional verschlüsselt. Ältere Sicherungen ohne Karrierefeld übernehmen die vorhandenen Datenformate und belassen ein inzwischen angelegtes Karriereprofil. Der Löschpfad im Browser schliesst Profil, Chat und Radar ein. Dateisicherungen auf anderen Geräten lassen sich über den aktuellen Browser nicht löschen.
- Die Stellensuche kann aus dem Chat ausgeführt werden. Ein einzelner reservierter OpenAI-Responses-Aufruf wählt höchstens das serverseitig erlaubte Nur-Lese-Werkzeug. Suchbegriffe bleiben beim anschliessenden Feedabruf innerhalb der App. Das Werkzeug kontaktiert ausschliesslich die bekannten Arbeitgeberfeeds, übermittelt keine Suchbegriffe an Greenhouse und liefert Original-Links direkt an das UI. Suche und Detailabruf teilen sich die bestehende Datenquelle. Der sichtbare Wert von 0 bis 100 misst die Abdeckung der Suchbegriffe. Feeds, deren Abruf scheitert, werden ausgewiesen.
- Das Radar wiederholt die Suche täglich oder wöchentlich im geöffneten Arbeitsbereich. Gespeichertes Profil und Region dienen als Filter. Bereits beobachtete Original-URLs werden für die Kennzeichnung neuer Ergebnisse lokal berücksichtigt.
- Das Bewerbungsjournal ergänzt Kontakte, Notizen, weitere Status und die letzten 100 Statuswechsel. Alte Browserdaten und Backups bleiben lesbar. Die bisherigen Datenbankstatus bleiben kompatibel. Die Sprache der erzeugten Bewerbungsunterlagen kann unabhängig von der Oberfläche gespeichert werden.
- Die vier Sprachvarianten der Landingpage erhalten die Karrierepositionierung, konkrete Beispiele und Open-Graph-Daten hinter `MOTIVATIONS_CAREER_LANDING_PUBLIC`. Der bestehende öffentliche Release-Schalter und die KI-Aktivierung sind zusätzliche Bedingungen.
- Die Stellenanalyse bewertet zitierbare Anforderungen als Muss, Wunsch oder unklar. Sie prüft, ob die vom Modell genannten Auszüge im Inserat und in den ausgewählten Nachweisen vorkommen. Ein unbelegter Auszug zählt als fehlender Nachweis. Der Punktwert zeigt die Belegabdeckung anhand der angezeigten Gewichtung.
- Die freiwillige Bitte um menschliche Bewerbungsprüfung ist im Karriereprofil und in den zugehörigen Editoren verfügbar. Hauptschalter, Dokumentauswahl, Sprache und eigene Textfassungen bleiben lokal pro Konto verfügbar. Die Vorschau und die PDF-/Word-Exporte verwenden dieselbe Textfunktion. Im FREE-Bereich sind Motivationsschreiben, Lebenslauf und E-Mail eingeschlossen. Die Bewerbungsmappe übernimmt dieselbe Einstellung. Der Hinweis löst keine KI-Anfrage aus.

## Menschliche Bewerbungsprüfung

PR #15 ist offen und wurde nicht gemergt. Seine Platform Checks endeten mit Fehler. Ein späterer Commit `97d6548` brachte die Kernfunktion in den aktuellen Produktionsstand `ddd1527`. Die dort ausgelieferte Oberfläche bietet einen übersetzten, nur für den Briefexport auswählbaren Hinweis mit temporärem Zustand. Die Erweiterung dieses Kandidaten ergänzt persistente Einstellungen, Textbearbeitung, Vorschau, E-Mail- und CV-Ausgabe sowie die Landingpage. [PR #15](https://github.com/Thom-Code-Cell/Motivationsboost/pull/15) und [Produktionsdeployment](https://vercel.com/thomas-hullins-projects/motivationsboost-preview/Hh3vaZJTcb1JYbS4Q2APGb4Ww7uM).

Art. 21 des Schweizer DSG regelt bei ausschliesslich automatisierten Einzelentscheidungen mit Rechtsfolge oder erheblicher Beeinträchtigung grundsätzlich die Information der betroffenen Person. Sie kann grundsätzlich ihren Standpunkt darlegen und die Überprüfung durch eine natürliche Person verlangen. Das Gesetz enthält Ausnahmen. [Schweizer DSG, Art. 21](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_21) und [Erläuterung des EDÖB](https://www.edoeb.admin.ch/de/meine-rechte-kennen-und-durchsetzen).

In der EU bestimmt Art. 22 DSGVO, unter welchen Voraussetzungen ausschliesslich automatisierte Entscheidungen mit rechtlicher oder vergleichbar erheblicher Wirkung zulässig sind. Bei den Ausnahmen für Vertragserforderlichkeit und ausdrückliche Einwilligung nennt die Vorschrift insbesondere menschliches Eingreifen, das Darlegen des Standpunkts und die Anfechtung. Die sichtbare Bitte im Dokument löst diese Voraussetzungen nicht automatisch aus. [DSGVO, Art. 22](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX%3A32016R0679).

## Wirtschaftlichkeit

Die aktuelle Funktions- und Tarifmatrix, die FREE-Verbrauchsregeln und der Prüfpfad für die Freigabe stehen in der [Wirtschaftlichkeitsmatrix](./MOTIVATIONSBOOST-2-ECONOMICS.md).

Für zahlende Nutzer reservieren Chat und Stellenanalyse je zwei Credits vor dem Provideraufruf. Verifizierte FREE-Konten erhalten einmalig drei Credits. Ein FREE-Chat kostet einen Credit, eine Stellenanalyse oder ein vollständiges Motivationsschreiben drei. Die Bewerbungsmappe verwendet sechs Credits und die Belegauswahl für das einzelne Schreiben weiterhin drei. Der Tarifcode reserviert höchstens CHF 0.01 pro eingesetztem Credit für KI. Der effektive, anhand der Token berechnete Betrag kann tiefer sein. Bei unklarem Providerverbrauch bleibt die Reserve offen. Die Suche selbst nutzt keine kostenpflichtige Such-API. Datenbank-, Hosting-, Support- und Zahlungsgebühren sind in der folgenden Modellrechnung offen.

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

## Erfolgsmessung

Die [Mess- und Abnahmedokumentation](./MOTIVATIONSBOOST-2-MEASUREMENT.md) beschreibt die Einwilligung für öffentliche Seiten, aggregierte Produktkennzahlen, den Admin-Zugriff, die Margenwarnung und die Voraussetzungen für die produktive Messung.

## Weiterentwickelte Fachmodule

Der spätere [Fachmodulbericht](./MOTIVATIONSBOOST-2-FACHMODULE.md) beschreibt den Ausbau der Stellenquellen, des Gesprächskontexts und der Dokumentanalyse, die Lebenslauf- und LinkedIn-Werkzeuge, Interviewtraining, Planung, Weiterbildung, lokale Sprache und den Hintergrund-Radar. Er ersetzt die früheren Detailaussagen über deren Entwicklungsstand. Die produktive Verfügbarkeit wird je Release separat nachgewiesen.

## Nachweise und verbleibende Abnahme

- **Quellen live erreichbar:** Vier öffentliche Greenhouse-Feeds antworteten am 30. November 2026. Die Antworten enthielten 41, 131, 9 und 893 veröffentlichte Einträge für Proton, On, Scandit und Databricks. Diese Prüfung erfasst die Anbieterendpunkte. Sie belegt keine OpenAI-Werkzeugausführung mit dem Produktionskonto. [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html)
- **Produktionsreferenz:** Die öffentliche Domain wurde vor Umsetzung dem Commit `ddd1527` zugeordnet. /android und das Android-Manifest sind erreichbar. Die öffentliche Asset-Links-Antwort enthielt eine leere Liste. Signierung, Google Play und ein physisches Android-Gerät sind offen.
- **Datenschutztext zur Freigabe:** Der Karrierebereich speichert Profil, Chatverlauf und Job-Radar pro Browserkonto. Ein beauftragter KI-Chat übermittelt die aktuelle Nachricht und die ausgewählten Textfelder. Zeitpunkt, Aufbewahrung beim Anbieter, Rechtsgrundlage und Betreiberzusagen müssen vor einer öffentlichen Freigabe mit den tatsächlichen Vertrags- und Betriebsdaten abgeglichen werden.
- **Funktional weiterhin begrenzt:** Breite Schweizer Portal- und Weiterbildungsabdeckung, semantische Widerspruchsprüfung für alle Dokumenttypen, herstellerspezifische ATS-Erkennung und Sprachunterstützung auf Geräten ohne lokale Funktionen.
- **Betrieblich noch offen:** Provider-Abnahme des Radar-Zeitplans und der E-Mail-Zustellung, Push, Dokumentenzuordnung und Bewerbungsanalysen, endgültige Rechtstexte, öffentliche Anwendungsseiten, Suchindexierung nach Freigabe, Provider- und Marginabnahme, Release und anschliessende Aktualisierung der Referenz auf TH Analytica.

Den Ausgangsstand dokumentiert der [Soll-Ist-Abgleich](./MOTIVATIONSBOOST-2-AUDIT.md).
