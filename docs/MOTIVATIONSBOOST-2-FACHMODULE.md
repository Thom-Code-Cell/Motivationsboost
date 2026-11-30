# Motivationsboost 2.0 – Ausbau der Fachmodule

## Stellenquellen

Die vier bestehenden Greenhouse-Feeds bleiben enthalten. Ergänzt wurden zwölf Schweizer Arbeitgeberfeeds über die öffentliche SmartRecruiters Posting API. Abgefragt werden ausschliesslich veröffentlichte Inserate in der Schweiz. Suchbegriffe und Lebenslauf bleiben im Arbeitsbereich. Der Abruf ist auf feste HTTPS-Endpunkte mit Zeitlimit und Cache begrenzt. Treffer verweisen auf das jeweilige Originalinserat. Ein Detailabruf erfolgt erst bei Auswahl.

Die öffentlichen Endpunkte lieferten bei der Prüfung am 30. November 2026 25 Treffer bei Swissquote, 43 bei Sika, 1 bei Inter IKEA Group, 1 bei SGS, 24 bei Eurofins, 52 bei AFRY, 30 bei Accor, 10 bei MET Group, 33 bei Bosch, 6 bei Wüest Partner, 3 bei Syntegon und 60 bei CERN. Das ist ein Anbieter-Schnappschuss und keine Marktstatistik. Der Radius basiert auf Koordinaten aus den Quellen oder dem bekannten Schweizer Stadtzentrum und misst Luftlinie. Für flächendeckende Portale, Job-Room und EURES fehlt eine für dieses Produkt bestätigte Zugriffsmöglichkeit. [SmartRecruiters Posting API](https://developers.smartrecruiters.com/docs/posting-api) · [SECO Job-Room](https://www.arbeit.swiss/en/employers/faq-on-the-job-registration-requirement)

## Gesprächskontext

Aus dem Verlauf fallende Nutzeraussagen bleiben als lokale, gekürzte Auszüge mit maximal 100 Einträgen erhalten. Die Auswahl berücksichtigt passende Stichwörter und neuere Aussagen. Nutzende können gespeicherte Auszüge löschen und den ausgewählten Kontext vor der Freigabe ansehen. Das System setzt keine Antwort des Assistenten mit einer bestätigten Tatsache gleich. Sicherung und Löschfunktion verwenden das bestehende Karriereformat mit optionalen Erweiterungsfeldern.

Die bisherigen 480 Ausgabetokens waren eine starre Obergrenze für alle Aufgaben. Der reguläre Chat nutzt nun 740 Tokens und die bisherigen Preise und Startcredits. Die optional vertiefte Beratung verwendet für 6 Credits ein stärkeres Modell und höchstens 1'300 Ausgabetokens nach ausdrücklicher Auswahl. Sie bleibt bis zur vorhandenen Wirtschaftlichkeitsfreigabe gesperrt. Die höheren Grenzen erlauben ausführlichere Antworten. Die vergleichende Ergebnisqualität mit dem produktiven Modellkonto bleibt zu messen.

## Dokumentierte Angaben

Die strukturierte Auswertung extrahiert aus Lebensläufen, Arbeitszeugnissen, Diplomen und Zertifikaten lokal Hinweise auf Erfahrung, Ausbildung, Kompetenzen und Sprachen. Sie zeigt wörtliche Textauszüge, Datei und Zeile, unterscheidet CV-Angaben von Nachweisdokumenten und markiert unterschiedliche Zeitangaben derselben normalisierten Tätigkeitszeile. Nur bestätigte Auszüge werden für die Bewerbung übernommen. Die Erkennung arbeitet mit Abschnittstiteln, Stichwörtern und Datumsformaten. Uneinheitliche Bezeichnungen, stark abweichende Formulierungen und fehlendes OCR-Material benötigen menschliche Prüfung.

## Separater Payrexx-Preview

Der Vercel-Fehler Resource provisioning failed entsteht beim Vorbereiten der Ressourcen. Der zugehörige Neon-Free-Plan stellt zehn Datenbankzweige bereit und alle zehn waren belegt. Auf einem bereits angelegten isolierten Git-/Datenbankzweig steht ein älterer funktionierender Deployment-Build bereit. Das erneute Provisionieren neuer Zweige bleibt solange eingeschränkt, bis ein vorhandener Testzweig freigegeben oder eine isolierte kostenlose Preview-Verbindung eingerichtet ist. Der produktive Payrexx-Zahlungsverkehr ist von dieser Änderung getrennt. [Neon Free](https://neon.com/blog/neon-free-plan-1-gb-per-project)
