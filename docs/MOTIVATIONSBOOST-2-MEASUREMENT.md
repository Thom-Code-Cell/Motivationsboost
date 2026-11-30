# Erfolgsmessung und interne Kennzahlen

Der produktive Aktivierungs- und Dateneingangsnachweis steht im [Abnahmeprotokoll](MOTIVATIONSBOOST-2-ABNAHME-20261130.md). Dieses Dokument beschreibt die Architektur und den Stand vor der Produktivabnahme.

## Website-Messung

Der Browser lädt Vercel Web Analytics und Speed Insights nur auf freigegebenen öffentlichen Seiten, nur in der Produktionsumgebung und nur nach der optionalen Einwilligung. Die Schaltfläche am Seitenende speichert oder widerruft die Auswahl im Browser. Der technische Filter verwirft private Pfade, bereinigt URL-Parameter und Fragmente und lässt bei fremden Referrern ausschliesslich die Herkunft auf Origin-Ebene zu. Der HTTP-Referrer wird ebenfalls auf die Origin reduziert. Speed Insights verwendet eine Stichprobe von 10 %. Die SDKs empfangen keine Konto-, Bewerbungs-, Dokument-, Chat- oder Zahlungspayloads. [Vercel Web Analytics](https://vercel.com/docs/analytics).

Das bestehende Vercel-Team läuft auf Pro. Im Projekt zeigte Web Analytics die Aktion «Disable Web Analytics» und noch keine Messdaten im ausgewählten Fenster. Der Speed-Insights-Bereich zeigte ebenfalls keine Daten und bot separat ein Upgrade auf Plus an. Die aktuelle Vercel-Preisliste weist Standard-Speed-Insights mit 10'000 Ereignissen pro Team in 30 rollierenden Tagen aus. Speed Insights Plus kostet USD 10 je Projekt und Monat, dazu USD 0.65 je 10'000 Ereignisse. Pro Web Analytics rechnet USD 3 je 100'000 Ereignisse ab, Plus ist eine separate monatliche Option. Abrechnung, Steuern und der gemeinsame Vercel-Verbrauch sind zusätzlich zu betrachten. [Vercel-Preisliste](https://vercel.com/pricing), [Web-Analytics-Abrechnung](https://vercel.com/docs/analytics/limits-and-pricing).

Die Produktivschalter sind standardmässig aus. Die vorhandene Vercel-Projektkonfiguration wurde bei der Prüfung weder erweitert noch abgeschaltet. Für die Einführung des SDK-Trackings auf der öffentlichen Domain ist ein freigegebenes Deployment erforderlich. Für kostenpflichtige Erfassung ist zuvor die Kostenfreigabe erforderlich.

## Internes Dashboard

`/admin` und `/api/admin-stats` erfordern eine verifizierte Better-Auth-Sitzung und eine serverseitig freigegebene Konto-ID. Sie verwenden private, ungecachte Antworten und sind von der Indexierung ausgeschlossen. Das Dashboard zeigt Betriebskennzahlen des laufenden Monats in der Zeitzone Europe/Zurich. Vercel-Daten werden über die offizielle Aggregat-API eingelesen. Fehlende Zugangsdaten oder Providerantworten erscheinen als nicht verfügbar. [Vercel Web Analytics API](https://vercel.com/docs/analytics/web-analytics-api).

Registrierungen, verifizierte Registrierungen, bestätigte Käufe, Wechsel zwischen bezahlten Aboankern, FREE-Credits und KI-Kosten stammen aus dem bestehenden Konto-, Payrexx- und KI-Buch. Wiederholte Webhooks erzeugen dadurch keine zusätzlichen Kaufereignisse. MRR verwendet den Bruttowert der aktiven, erneuerbaren bezahlten Abos, geteilt durch zwölf bei Jahresabos. Kohorten-Conversion verwendet verifizierte Registrierungen des Monats als Nenner. Das Dashboard zeigt periodengerecht gebuchte Nettoerlöse zusätzlich getrennt nach Tarif.

Aktivität verwendet nur einen pseudonymisierten Tages-Schlüssel innerhalb der Datenbank. Die Antwort enthält ausschliesslich aggregierte Werte. Feste Kategorien zählen abgeschlossene lokale Funktionen, technische Oberflächenfehler und KI-Fehler. Gateway-Fehler stammen aus bestehenden Statusdaten. Die Eingabeschnittstelle verweigert unbekannte Felder und beschränkt ihre Ereignisse auf verifizierte Konten. Es wird kein stack trace an einen Analytics-Dienst geschickt.

Bei einem gemessenen Deckungsbeitrag unter 80 % markiert das Dashboard die betroffenen Tarife und das Portfolio. Die vorhandene stündliche Betriebsaufgabe speichert bei aktivierter interner Telemetrie höchstens eine aggregierte Unterschreitungsbeobachtung je Tag. Es gibt keine zusätzliche Benachrichtigungs- oder E-Mail-Infrastruktur.

## Abnahme

Migration 019 wurde ausschliesslich für synthetische Tests vorbereitet. Für die betriebliche Aktivierung sind eine verifizierte Admin-ID, der Telemetrieschalter und für Vercel-Besuche ein separat autorisierter Projekt-Lesezugang erforderlich. Tokens stehen ausschliesslich in der Serverumgebung. Nach der Freigabe und einem Testaufruf mit Einwilligung müssen neue nicht-synthetische Daten im Vercel-Dashboard und ihre aggregierte Anzeige im internen Dashboard bestätigt werden. Ohne diese Bestätigung gilt der Dateneingang als offen.
