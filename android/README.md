# Motivationsboost für Android

Die Trusted Web Activity startet auf `https://motivationsboost.th-analytica.com/android`. Anmeldung, Bewerbungsentwürfe und vorhandene Credits nutzen das bestehende Konto. Die Android-Oberfläche enthält keine Kauf- oder Checkout-Links. Die Play-Fassung benötigt eine Internetverbindung.

## Build

Voraussetzungen sind Gradle 8.13, JDK 17 oder neuer sowie Android SDK 36 und Build Tools 36.0.0. Aus diesem Verzeichnis:

```sh
gradle :app:assembleDebug :app:bundleRelease
```

Die Debug-APK hat die Paket-ID `com.thanalytica.motivationsboost.debug`. Das Release-Bundle hat die Paket-ID `com.thanalytica.motivationsboost`. Das Release-Bundle wird ohne Signatur gebaut. Den Upload-Schlüssel über Android Studio unter dem Betreiberkonto erstellen und sicher verwahren. Danach das Release-Bundle mit diesem Schlüssel signieren und in die interne Testspur hochladen.

## Play Console

- App-Name: Motivationsboost
- Kurzbeschreibung: Erstelle ein persönliches Motivationsschreiben aus deinen Erfahrungen.
- Beschreibung: Motivationsboost hilft dir, deine eigenen Erfahrungen in ein Motivationsschreiben für eine konkrete Stelle zu verwandeln. Übernimm passende Stellen aus ausgewählten Arbeitgeberfeeds. Beschreibe eine konkrete Situation aus deinem Berufsalltag, erstelle einen Entwurf und passe ihn selbst an. Exportiere dein Schreiben als PDF oder Word-Datei.
- Datenschutzerklärung: `https://motivationsboost.th-analytica.com/android/datenschutz`
- Kontolöschung: `https://motivationsboost.th-analytica.com/android/konto-loeschen`
- Für die App-Prüfung ein separates Konto ohne persönliche Daten bereitstellen. Die bestehenden Entwürfe und der Export lassen sich ohne Kauf prüfen. Zugangsdaten nur in der Play Console hinterlegen.
- Aus **App-Integrität** den SHA-256-Fingerabdruck des **App-Signaturschlüssels** kopieren. In Vercel als `ANDROID_PLAY_SIGNING_SHA256` für Production setzen und neu bereitstellen. Danach `/.well-known/assetlinks.json` und die Vollbilddarstellung mit dem von Play installierten Build prüfen.
- Vor dem Produktionstrack Anmeldung, Passwort-Reset, Kontolöschungsseite, Entwurf und Downloads auf einem Android-Gerät prüfen. Die Datenschutzerklärung und das Datenschutzformular müssen die tatsächlich aktiven Dienste und Datenflüsse abbilden.


## Entwurf für Data Safety

| Datenfluss | Angaben für die Prüfung vor Einreichung |
| --- | --- |
| Konto und Anmeldung | Name, E-Mail und Nutzer-ID für Konto, Authentifizierung und Passwort-Reset. E-Mail-Dienst für Verifikation und Kontoverwaltung. |
| Bewerbungsarbeitsbereich | Entwürfe und Dateien werden im Browser auf dem Gerät gespeichert. Alte Serverdaten können im Arbeitsbereich abgerufen werden. |
| KI-Aktionen | Freiwillige Übermittlung vorbereiteter Texte, z. B. Lebenslauf- und Stellenbezüge, Belege oder Chat-Eingaben. Für die Mappe verarbeitet der Anwendungsserver auch den CV-Text. Der externe KI-Dienst erhält bei der Belegauswahl die aufbereiteten Belege und Stelleninformationen. |
| Stelle und Region | Die öffentlichen Inserate werden vom Anwendungsserver geholt. Profil, Suchregion und Trefferabgleich bleiben im Browser. |
| Bezahlung und Credits | Die Android-Oberfläche enthält keine Kaufaktion. Bereits über das Web erhaltene Berechtigungen und Credits sind demselben Konto zugeordnet. |
| Schutz und Löschung | HTTPS verwenden. Die Kontolöschung ist in der App erreichbar. Vor der Einreichung die aktiven Provider, Betriebsprotokolle, Aufbewahrung, Verschlüsselung und die Play-Angaben für Verarbeitung durch Dienstleister abgleichen. |

Für den internen Test die Debug-APK für die lokale Installation und für die Play-Testspur das mit dem Betreiber-Upload-Schlüssel signierte Bundle verwenden. Die Play-App-Signatur in der Console auslesen und mit dem auf dem Produktionshost veröffentlichten Fingerabdruck abgleichen. Für die Abnahme vom Play-Testlink installieren und mit dem Standardbrowser prüfen, ob die TWA ohne Adresszeile öffnet. Danach Konto anmelden, Passwort zurücksetzen, ein Inserat übernehmen, Entwurf erstellen und bearbeiten, PDF und Word öffnen und die Kontolöschung mit einem Testkonto prüfen.

[Google Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756) · [Google Play Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469) · [Interne Testspur](https://support.google.com/googleplay/android-developer/answer/9859348)
