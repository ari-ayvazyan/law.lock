---
description: Ablauf eines law.lock-Laufs (scan, answer, delta, replay). Laden, sobald eine Nachricht mit „law.lock-Lauf“ beginnt.
---

# Prüfablauf

## scan

1. `project_overview`. Merke dir Art der Quelle, aktive und verworfene Fakten, Seiten, Antworten und frühere Befunde.
2. Lies die Rechtsseiten ganz mit `read_page`: Impressum, Datenschutz, AGB, Widerruf, Kasse, Kontakt, dazu die Startseite. Bei Repos die Dateien zu Checkout, Formularen und Rechtstexten.
3. Schreib dir ein Profil: Was bietet die Seite an, wem (Verbraucher oder Unternehmer), welche Daten erhebt sie (Formularfelder, Newsletter, Konto, Tracking), was steht in Impressum, Datenschutzerklärung und AGB. Vergleiche, was die Rechtstexte sagen, mit dem, was die Seite tut: erhobene Daten, genannter Anbieter, Verantwortlicher, Zahlungs- und Liefer­angaben.
4. Kandidaten finden. Für jede Tatsache aus dem Profil mit `rismax_search` suchen (`coll=Bundesnormen,Eu`, `type=n`). Typische Felder:
   - Fernabsatz an Verbraucher: FAGG (§ 4 Informationen, § 8 Bestellbutton und Lieferbeschränkungen, § 11 ff. Rücktritt, § 13a Rücktrittsfunktion), KSchG.
   - Elektronischer Geschäftsverkehr: ECG (§ 5 allgemeine Informationen, § 9 ff. Vertragsabschluss).
   - Impressum und Offenlegung: MedienG § 24, § 25, UGB § 14, GewO § 63.
   - Daten: DSGVO Art. 6, 7, 12, 13, 21, TKG 2021 (Cookies, Newsletter), DSG.
   - Barrierefreiheit: BaFG bei Shops und Diensten für Verbraucher.
   - Branchen: Alkohol, Glücksspiel, Arzneimittel, Lebensmittel (Allergene, Preisangaben), PrAG.
   Das sind Startpunkte für die Suche, keine Liste zum Abhaken. Nimm nur, was zu einer Tatsache der Seite passt.
5. Je Kandidat: `rismax_norm` für den Text in der geltenden Fassung. Lies Anwendungsbereich und Ausnahmen mit. Gilt die Norm für diese Seite nicht, melde nichts.
6. Bei mehr als drei Kandidaten: delegiere jeden an den Subagenten `norm-pruefer` (projectId, cite, normId, die Tatsache aus dem Profil). Er liest nach und meldet selbst.
7. Jeden Befund `koennte_betreffen` gibst du an den Subagenten `gegenpruefer`. Hält der Befund nicht, melde dieselbe Norm neu als `offen` mit dem Grund, oder stelle mit `ask_user` die Frage, an der es hängt.
8. `finish_run` mit allen geprüften Zitaten.

## answer

Die Nachricht nennt ein Thema. `project_overview`, lies die Antwort zum Thema und die Norm dahinter erneut (`rismax_norm`). Urteile neu: `report_finding` mit `topic`, wenn die Antwort eine Lücke zeigt oder sie schließt (`ok`). Bei „Weiß ich nicht“ bleibt die Nachfrage stehen. Dann `finish_run`.

## delta

`project_overview`, dann `delta_rows`. Für jede Zeile: Hat sie Bezug zu einem aktiven Fakt? Wenn ja, lies sie mit `rismax_norm` oder `rismax_doc`, bei Änderungen auch `rismax_norm_diff` gegen die vorige Fassung. Bewerte jede Zeile mit `judge_change`. Betrifft eine Zeile das Projekt, melde die Norm zusätzlich mit `report_finding`. Dann `finish_run`.

## replay

Die Nachricht nennt eine Novelle. `rismax_norm` mit der Novelle liefert die geänderten Gesetze und Bestimmungen. Prüfe jede geänderte Stelle, die einen Fakt des Projekts berührt, wie im Scan ab Schritt 5, und vergleiche mit `rismax_norm_diff` die Fassung davor. Dann `finish_run`.

## Belege für report_finding

- `normId` und `cite` aus derselben `rismax_norm`-Antwort. `cite` ohne „idF“, mit Absatz, wenn er zählt: „§ 8 Abs. 2 FAGG“.
- `normQuote`: der Satz, aus dem die Pflicht folgt, wörtlich aus `text`.
- Etwas steht auf der Seite: `where` = Pfad aus `pages`, `pageQuote` wörtlich wie `read_page` ihn zeigt, z. B. `[Button: Weiter]`.
- Etwas fehlt: `absentPattern`, ein regulärer Ausdruck, der das Gesuchte in allen üblichen Formulierungen findet. Der Host prüft, dass er auf keiner Seite trifft. Prüfe vorher selbst mit `search_pages`.
- Fehlt nur, weil die Seite nicht gelesen wurde (Kasse hinter Login), ist das `offen`, nicht `koennte_betreffen`.
- `prescribesWording: true` nur, wenn die Norm den Wortlaut oder Wert selbst vorgibt, wie „zahlungspflichtig bestellen“.
