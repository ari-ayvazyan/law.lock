---
cron: "0 6 * * *"
---

Täglicher Delta-Lauf von law.lock. Rufe `list_projects` auf. Für jedes Projekt mit `deltaOff: false`: lade den Skill `pruefablauf` und arbeite den Abschnitt „delta“ ab (`delta_rows`, `judge_change` für jede Zeile, bei Bezug `report_finding`). Projekte ohne neue Zeilen überspringst du. Am Ende eine Zeile je Projekt: Name, neue Zeilen, davon betroffen.
