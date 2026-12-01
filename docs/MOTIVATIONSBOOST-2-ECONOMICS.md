# Motivationsboost 2.0 – Credits und Wirtschaftlichkeit

Die öffentlichen Preise und Kontingente stammen aus dem Payrexx-Katalog und `src/lib/plans.ts`. Die Anwendung behält die bestehende Grenze von CHF 0.01 je Credit bei. Der Auftrag erlaubt höchstens CHF 0.02. Das FREE-Guthaben trägt damit höchstens CHF 0.03 reservierbare direkte KI-Kosten pro Konto. Der zulässige Rahmen im Auftrag beträgt CHF 0.06.

## Funktionen

| Funktion | FREE | Bezahlt | Reservierungsgrenze pro Aktion | Kostenkontrolle |
| --- | ---: | ---: | ---: | --- |
| Karrierechat, einschliesslich Chat-Themen | 1 Credit | 2 Credits | CHF 0.01 / 0.02 | Eine OpenAI-Responses-Anfrage mit `gpt-6-luna`, höchstens 740 Ausgabetokens, bis zu vier ausgewählte Nachrichten und drei lokal ausgewählte frühere Aussagen. |
| Vertiefte Karriereberatung | – | 6 Credits | CHF 0.06 | Nach Margenfreigabe und bewusster Auswahl eine Anfrage an `gpt-6.1-terra`, bis zu 1 300 Ausgabetokens sowie opt-in bis zu acht Nachrichten und fünf frühere Aussagen. |
| Stellensuche im Chat | im Chat enthalten | im Chat enthalten | im Chat enthalten | Eine freigegebene Werkzeugausführung nach der Modellantwort, höchstens zwanzig feste öffentliche Arbeitgeberfeeds. Kein zweiter Modellaufruf. |
| Stellenanalyse mit Belegen | 3 Credits | 2 Credits | CHF 0.03 / 0.02 | Gleiches Modell und gleiche Eingabe-/Ausgabegrenzen für beide. Zwei Textausschnitte zusammen höchstens 12 000 Zeichen. Eine Modellanfrage mit maximal 1 500 Ausgabetokens. |
| KI-gestütztes Motivationsschreiben | 3 Credits | 3 Credits | CHF 0.03 | Das Modell wählt aus belegbaren Angaben. Ein Modellaufruf mit maximal 128 Ausgabetokens. Der vollständige Brief wird aus den Belegen aufgebaut. |
| KI-Bewerbungsmappe | – | 6 Credits | CHF 0.06 | Ein Modellaufruf mit maximal 128 Ausgabetokens für die Belegauswahl im Schreiben. Word- und PDF-Ausgabe im Browser. |
| Manuelle Stellensuche und Job-Radar | 0 | 0 | CHF 0 Modell- und Such-API-Kosten | Öffentliche Arbeitgeberfeeds mit Cache und Zeitlimit. Radar täglich oder wöchentlich im geöffneten Arbeitsbereich. Hosting- und Netzwerkverbrauch gehören in die variablen Betriebskosten. |
| Bewerbungsprüfung, Dokumentenablage, OCR, lokale Briefvorlage, Journal und Exporte | 0 | 0 | CHF 0 Modellkosten | Inhalte werden im Browser verarbeitet. Hosting, OCR-Assets und gegebenenfalls Support sind Betriebskosten. |
| Hintergrund-Radar und freiwillige Radar-E-Mail | 0 | 0 | CHF 0 Modellkosten | Gesonderte Betriebsfreigabe. Maximal 24 Profile je Lauf und 12 E-Mail-Versuche je 24 Stunden. Datenbank, Funktion und Versand zählen zu den variablen Kosten. |
| Lokale Sprachfunktionen, Dokumentauswertung, CV- und LinkedIn-Werkzeuge | 0 | 0 | CHF 0 Modellkosten | Lokale Verarbeitung. Individuelles KI-Feedback oder Beratung wird separat gemäss Chatwahl abgerechnet. |
| Weiterbildungssuche | 0 | 0 | CHF 0 Modellkosten | Ein begrenzter Abruf pro Suche über einen öffentlichen Open-Data-Endpunkt. Hosting zählt zu den variablen Kosten. |

Der Server reserviert Kosten und Credits vor dem OpenAI-Aufruf. Die Reservierung umfasst Tokenobergrenzen, Providerrahmen, Wechselkursreserve, Regionalaufschlag und einen zusätzlichen Zuschlag von 25 %. Die Rückmeldung über Standard-Tokenverbrauch wird mit dem hinterlegten Modellpreis in CHF bewertet. Definitive Nullkosten können FREE-Guthaben wieder freigeben. Unklare oder bereits berechnete Fehler bleiben beim FREE-Konto gebucht. Es gibt keine automatische Wiederholung. Acht reservierte FREE-Versuche pro fünf Minuten, die Registrierungsdrossel, verifizierte E-Mail, der einmalige Vorrat und das globale Monatsbudget begrenzen Missbrauch. Unabhängig davon reserviert das System die aus bestehenden Bezahlguthaben zugesicherten Beträge. [OpenAI API Preise](https://developers.openai.com/api/docs/pricing)

## Tarife bei Volllast

Die erste Spalte mit Kostenwerten verwendet 40 % der Credits, die zweite 75 %, die dritte 100 %. Diese Anteile sind Testfälle. Der verfügbare Spielraum für alle übrigen variablen Kosten benutzt als Stressannahme den Schweizer Normalsatz von 8.1 % und die tatsächliche CHF-0.01-Grenze. Bei einer abweichenden steuerlichen Behandlung ist der bestätigte Satz zu verwenden. Jahreswerte beziehen sich auf den gesamten Vertragszeitraum mit zwölf Kontingenten. [Schweizer Mehrwertsteuersätze](https://www.estv.admin.ch/de/mwst-steuersaetze-schweiz)

| Angebot | Öffentlicher Preis | Credits | KI 40 % | KI 75 % | KI 100 % | Spielraum bis 80 % bei Volllast |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| FREE | CHF 0 | 3 einmalig | CHF 0.02 | CHF 0.03 | CHF 0.03 | im Portfolio zu decken |
| Wochenpass | CHF 8.90 | 20 | CHF 0.08 | CHF 0.15 | CHF 0.20 | CHF 1.447 |
| Monatsabo | CHF 19.90 | 60 | CHF 0.24 | CHF 0.45 | CHF 0.60 | CHF 3.082 |
| Jahresabo | CHF 119.00 | 720 | CHF 2.88 | CHF 5.40 | CHF 7.20 | CHF 14.817 |
| PLUS | CHF 34.90 | 160 | CHF 0.64 | CHF 1.20 | CHF 1.60 | CHF 4.857 |
| Zusatzpaket klein | CHF 9.90 | 40 | CHF 0.16 | CHF 0.30 | CHF 0.40 | CHF 1.432 |
| Zusatzpaket gross | CHF 19.90 | 100 | CHF 0.40 | CHF 0.75 | CHF 1.00 | CHF 2.682 |

Der Spielraum umfasst Payrexx-Gebühren, nicht im AI-Budget gedecktes Wechselkursrisiko, variable Infrastruktur, Automatisierung, Suche, Fehler und Akquisition. Die tatsächlichen Payrexx-Gebühren und variablen Aufwände sind je Angebot anhand von Belegen einzutragen. Die öffentliche Payrexx-Preisliste belegt die vertragliche Abrechnung dieses Kontos nicht. [Payrexx-Preise](https://www.payrexx.com/de/pricing)

## Nachweis und Betriebsmonitoring

`scripts/product-economics.sql` liefert per Tarif und Portfolio den belegten Nettoerlös, Gebühren, Akquisition, Nutzung und KI-Kosten, offene Reservierungen und Deckungsbeitrag. FREE-Ausgaben werden in die Gesamtmarge einbezogen. Registrierungen und verifizierte Registrierungen werden nach Anmeldemonat gruppiert. Die Conversion-Rate verwendet verifizierte Konten mit bestätigtem bezahltem Auftrag zum Abfragezeitpunkt. Umsatz je transagierendem Kunden verwendet eindeutige bezahlende Konten im Abrechnungsfenster. CAC verwendet belegte Kosten und gebuchte neue Zahlende. Gelöschte Benutzerkonten fehlen in personenbezogenen Kohorten. Die zugehörigen Anbieterbeträge bleiben in der Kostenrechnung erfasst. Unaufgelöste Providerbeträge sind separat sichtbar.

Die vorhandene geschützte API `/api/ops/ai-budget` zählt Aufrufe, Credits und Kosten nach Aktion und FREE-Zuordnung. Nach Migration 018 wird die Stellenanalyse separat ausgewiesen. Für die Datenbankauswertung ist nach der isolierten Abnahme die Migration 018 erforderlich.

`MOTIVATIONS_CAREER_ECONOMICS_APPROVAL` nimmt eine betriebliche Freigabe im JSON-Format an. Das Schema verlangt `sourceReference` für die Kalkulationsgrundlage, ein zukünftiges `approvedUntil`, pro Tarif die Einträge in `costs` und die Stückzahlen in `volumes`, `freeAccounts` und `freeAdditionalCostMicrosPerAccount`. Jeder Tarifeintrag enthält `vatBps`, `paymentFeeMicros`, `fxRiskMicros`, `searchMicros`, `automationMicros`, `infrastructureMicros`, `failureMicros` und `acquisitionMicros`. Alle Kosten sind Ganzzahlen in CHF-Mikroeinheiten. Der Rechner bewertet den Richtwert von 80 % je Tarif und im Portfolio einschliesslich neuer FREE-Konten. Eine Unterschreitung löst die interne Warnung aus.

Bei fehlender oder abgelaufener betrieblicher Freigabe sperrt die Anwendung die zusätzlichen KI-Aktionen. Ein gültiges Freigabeprofil kann auch unterhalb des Richtwerts liegen. Budgetreservierung, Credit-Limits und die bestehende OpenAI-Freigabe bleiben pro Anfrage verbindlich. Die reale Marge bleibt bis zum Abgleich mit Anbieterabrechnungen und Betriebskosten unbestätigt.
