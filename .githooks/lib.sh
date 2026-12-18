#!/bin/sh
# Gemeinsame Regeln für alle Hooks in diesem Ordner.
#
# Das gesperrte Wort steht hier absichtlich als [c]laude.
# So findet die Prüfung diese Datei nicht selbst.

GESPERRT='[c]laude'

# Bricht ab, wenn der Text im ersten Argument das gesperrte Wort enthält.
# $1 = Text, $2 = Wo der Text herkommt (für die Fehlermeldung)
pruefe_text() {
  if printf '%s\n' "$1" | grep -qi -- "$GESPERRT"; then
    melde "$2" "$(printf '%s\n' "$1" | grep -i -- "$GESPERRT" | head -n 5)"
    exit 1
  fi
}

# Zeigt eine Fehlermeldung in klarer Sprache.
melde() {
  {
    echo ""
    echo "Abgebrochen: Das gesperrte Wort kommt vor in: $1"
    echo ""
    printf '%s\n' "$2" | sed 's/^/    /'
    echo ""
    echo "Bitte entferne das Wort und versuche es noch einmal."
    echo ""
  } >&2
}

# Prüft Autor und Committer, so wie Git sie für den nächsten Commit setzt.
pruefe_identitaet() {
  pruefe_text "$(git var GIT_AUTHOR_IDENT)" "Autor"
  pruefe_text "$(git var GIT_COMMITTER_IDENT)" "Committer"
}

# Prüft den Namen des aktuellen Branches.
pruefe_aktuellen_branch() {
  branch=$(git symbolic-ref --quiet --short HEAD 2>/dev/null || true)
  [ -n "$branch" ] && pruefe_text "$branch" "Branch-Name"
  return 0
}

# Prüft einen fertigen Commit: Autor, Committer, Nachricht, Dateinamen und neue Zeilen.
# Gelöschte Zeilen sind erlaubt. So kann man das Wort auch wieder entfernen.
pruefe_commit() {
  c=$1
  kurz=$(git rev-parse --short "$c")
  pruefe_text "$(git log -1 --format='%an <%ae>' "$c")" "Autor von Commit $kurz"
  pruefe_text "$(git log -1 --format='%cn <%ce>' "$c")" "Committer von Commit $kurz"
  pruefe_text "$(git log -1 --format='%B' "$c")" "Nachricht von Commit $kurz"
  pruefe_text "$(git diff-tree --root -r -M -p -U0 --no-color --no-commit-id "$c" \
    | grep -E '^(\+|rename to )' || true)" "Inhalt von Commit $kurz"
}
