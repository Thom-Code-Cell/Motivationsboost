# KI-Startcredits und Monatsbudget

## Freigabe und Betrieb

- Migration `017_free_start_credits.sql` baut auf den bestehenden Zahlungen, Entitlements und Kostenbuchungen auf. Die Prüfung der Migration erfolgt mit synthetischen Daten. Für den Web-Release zuerst die Migration auf der Produktionsdatenbank freigeben und ausführen, dann die Web-Version freigeben und veröffentlichen.
- `MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS=10000000` entspricht dem Grundbudget von CHF 10 im Zürcher Kalendermonat. Ein leerer Wert pausiert KI und neue bezahlte Credit-Verpflichtungen. Der Umsatzanteil bleibt ohne explizite Freigabeeinstellung bei 0.
- Für eine spätere Freigabe `MOTIVATIONS_AI_SCALING_APPROVED=true`, `MOTIVATIONS_AI_APPROVED_REVENUE_BPS` und `MOTIVATIONS_AI_APPROVED_CEILING_MICROS` zusammen konfigurieren. Der Betreiber entscheidet auch über die passende Erlösquelle. Unterhalb der genehmigten Gesamtobergrenze wirken bestätigte Nettoerlöse mit dem freigegebenen Anteil automatisch.
- `GET /api/ops/ai-budget` mit der bestehenden Cron-Authentifizierung zeigt Monat, Grundbudget, Erlösbasis, Obergrenze, belastete und ausstehende KI-Kosten je Aktion, offene bezahlte Credits und den Spielraum für weitere FREE-Aktionen. Fehlgeschlagene Antworten geben Credits transaktional einmal zurück. Bis zur Klärung eines Timeouts bleibt der reservierte Kostenbetrag im Monatsbudget sichtbar.

## Nettoerlöse

In den Erlös laufen nur Beträge, deren Zahlung, Gebühren und Rückzahlungen abgeglichen wurden. Buchungsmonat ist der Monat des dokumentierten Geldflusses. Eine spätere Rückzahlung gehört in ihren eigenen Buchungsmonat.

- Die bestehende Buchhaltungsquelle kann mit `node scripts/import-product-economics.mjs DATEI --verified-ai-budget` abgeglichene Buchungen für die Budgetberechnung kennzeichnen. Guthaben und Kaufstatus kommen aus der bestehenden Zahlungsdatenbank. Gleichlautende Quellenreferenzen sind wiederholbar. Verbuchungen für Korrekturen verwenden eine eigene Referenz und die passende Erlöskategorie.
- `MOTIVATIONS_AI_NET_REVENUE_SOURCE=payrexx` verwendet die per REST gelesenen CHF-Auszahlungen. Der bestehende stündliche Abrechnungslauf und bestätigte Zahlungsvorgänge stossen den Abgleich an. Die Summe einer Auszahlung fliesst ein, wenn ihre Detailtransfers vollständig dem Produkt zugeordnet werden können. Bei einem gemischten Sammelbetrag oder fehlenden Details braucht der Betreiber den abgeglichenen Buchhaltungsbeleg. Ein veralteter oder durch eine neue Rückerstattung überholter Abgleich fällt auf das Grundbudget zurück. Die Quellen werden exklusiv verwendet, damit derselbe Erlös einmal zählt.
- Die bezahlten Credits und offenen Bestellungen werden mit CHF 0.01 pro Credit gedeckt. Checkout und Verlängerung stützen die Zusage auf das Grundbudget, weil Credits über einen Wechsel des Monats oder der Erlösbasis hinaus nutzbar sein können. Laufende KI-Reservierungen und offene Verpflichtungen werden in der Freigabe gemeinsam berücksichtigt. Ist der verbleibende Spielraum ausgeschöpft, pausieren neue FREE-Aktionen oder Verkäufe.
- Die Payrexx-Abnahme braucht einen Beleg mit konkreter Zuordnung und Gebühren, im Fall eines gemischten Auszahlungsbetrags einen abgeglichenen Buchhaltungsexport. Beispielwerte 10 % und CHF 100 sind ausschliesslich Testwerte.

[Payrexx-Auszahlungsdetails](https://developers.payrexx.com/reference/retrieve-payout-with-details) · [Payrexx-Transaktionsfelder](https://developers.payrexx.com/docs/transaction)
