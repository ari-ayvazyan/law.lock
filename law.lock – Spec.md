# law.lock – Spec

Dec 18, 2026 · @Ari

**Dependabot überwacht Pakete. law.lock überwacht die Gesetze, von denen dein Code abhängt.**

- **Problem:** Gesetze ändern sich, Code merkt es nicht.
- **Nutzer:** Teams mit Software für Österreich, zuerst Webshops.
- **Unterschied:** Wir merken uns, welche Gesetze ein Projekt betreffen, und melden neue.

## Ablauf

*Diagram: law.lock verbindet Projekte und neue Gesetze (Ablauf: einmal scannen, dann laufend neue Gesetze abgleichen)*

## Zwei Eingänge, ein Ablauf

|  | GitHub-Repo | Website-Link |
| --- | --- | --- |
| Agent liest | Code | Seiten, wie Besucher sie sehen |
| Fundstelle | Datei und Zeile | Seite und Element |
| `law.lock` liegt | im Repo | bei uns |
| Ergebnis | Issue, ggf. PR | Bericht, mit verknüpftem Repo auch Issue |

Profil, Feedback, Prüfung und neue Gesetze laufen in beiden Fällen gleich.

## Key Decisions

| Thema | Entscheidung | Warum |
| --- | --- | --- |
| Eingabe | GitHub-Repo oder Website-Link | Gleicher Ablauf, zwei Eingänge |
| Gedächtnis | Datei `law.lock` im Repo | Sichtbar, versioniert |
| Gesetze | RISmax | Täglich aktuell, datierte Fassungen |
| Ausgabe | Immer Issue, bei eindeutiger Lösung auch PR | Rest löst der Nutzer mit eigenem Agenten |
| Feedback | Gilt bis zur Gesetzesänderung | Danach neu fragen |
| Unklar | „nicht entscheidbar“ | Besser als Fehlalarm |

## Beispiel: law.lock

```yaml
profil: [webshop, verbraucher, oesterreich]
gesetze:
  - norm: § 8 FAGG          # Bestellbutton
    fassung: 2026-09-27
    code: src/checkout.tsx
    quelle: rismax
  - norm: Art. 13 DSGVO     # Datenschutzhinweis
    quelle: rismax
feedback:
  - thema: Gewerbeberechtigung
    antwort: vorhanden
```

**Issue dazu:** „Widerrufsfunktion fehlt. § 13a FAGG, gilt seit 1. Oktober 2026.“

**Jedes Issue enthält:** Paragraf, Startdatum, Fundstelle im Code, Link zur Quelle, erwartetes Verhalten und das Label `law.lock`. So können Agenten es finden und bearbeiten.

**Ein PR kommt nur, wenn alles zutrifft:**

- Das Gesetz gibt Wert oder Wortlaut genau vor
- Die Stelle im Code ist klar
- Alle Tests laufen durch

Beispiel: Der Bestellbutton heißt „Weiter“. PR ändert ihn auf „zahlungspflichtig bestellen“ (§ 8 FAGG).

## Umfang heute

- **Drin:** Scan von Repo und Website, `law.lock`, Feedback, neues Gesetz prüfen, Issue, PR bei eindeutiger Lösung
- **Später:** weitere Länder
- **Nie:** selbst mergen, Rechtsberatung

## Demo

1. Webshop-Repo verbinden, `law.lock` entsteht
2. Nutzer gibt Feedback
3. Echtes Gesetz einspielen: BGBl. I Nr. 59/2026, offen als Wiederholung gezeigt
4. Issue erscheint in GitHub, bei eindeutiger Lösung samt PR
