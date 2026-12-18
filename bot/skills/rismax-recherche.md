---
description: Wie man in RISmax sucht, Normtexte liest und Fassungen vergleicht. Laden vor der ersten RISmax-Abfrage eines Laufs.
---

# RISmax-Recherche

RISmax ist das österreichische Rechtsinformationssystem als JSON, täglich abgeglichen, dazu rund 50 EU-Rechtsakte (DSGVO, DSA, KI-VO, VRRL …) in der Sammlung `Eu`.

## Suchen

- `rismax_search` mit 2–4 Begriffen in der Sprache des Gesetzes, nicht der Website: „Bestellung Zahlungsverpflichtung Schaltfläche“, nicht „Kaufen-Button“.
- Normen: `type=n`, `coll=Bundesnormen` oder `coll=Eu`. Landesrecht nur, wenn die Seite an ein Bundesland gebunden ist (`Landesnormen`).
- Judikatur, wenn der Wortlaut offen lässt, wie weit eine Pflicht reicht: `coll=Justiz,Vwgh,Vfgh`, `type=r` für Rechtssätze, `coll=Dsk` für die Datenschutzbehörde.
- Phrasen in Anführungszeichen mit `mode=bm25`.
- Kein Treffer heißt nicht, dass es keine Norm gibt. Formuliere um, bevor du aufgibst.

## Lesen

- `rismax_norm` mit dem Zitat („§ 5 ECG“, „Art. 13 DSGVO“) liefert die heute geltende Fassung: `id` (Dokumentnummer), `ikra` (in Kraft seit), `text`, `prev`.
- Lies immer den ganzen Paragrafen, nicht nur den Absatz mit dem Stichwort. Anwendungsbereich, Ausnahmen und Verweise stehen oft in anderen Absätzen oder in § 1.
- Verweist die Norm auf eine andere („die in § 4 Abs. 1 Z 1 genannten Informationen“), lies die andere auch.
- Gekürzte Texte mit `rismax_doc` und `offset` weiterlesen.

## Fassungen

- `rismax_norm_diff` zeigt wortgenau, was sich seit einem Datum geändert hat.
- Eine Antwort des Betreibers hängt an der Fassung (`ikra`). Ändert sich die Fassung, gilt die Antwort nicht mehr.

## Zitieren

- Zitat und Dokumentnummer aus derselben Antwort. Nie eine Nummer aus dem Gedächtnis oder aus einer anderen Abfrage.
- Wörtlich heißt wörtlich: kopiere den Satz aus `text`, ändere keine Satzzeichen.
