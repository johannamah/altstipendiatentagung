#!/usr/bin/env bash
# Alle Arbeit muss in main ankommen (AGENTS.md: "Ziel ist immer main").
#
# Prueft zwei Fehler, die beide schon passiert sind:
#  1. Ein Pull Request zielt auf einen anderen Feature-Branch (gestapelter PR).
#     Wird der obere zuerst gemergt, haengt der untere Inhalt ausserhalb von
#     main fest (#25/#26, behoben mit #27).
#  2. Ein Commit landet auf einem Branch, dessen PR schon gemergt ist. GitHub
#     zeigt ihn in keinem PR, und er erreicht main nie (#31, behoben mit #32).
#
# Erwartet die Umgebungsvariablen von GitHub Actions: GITHUB_EVENT_NAME,
# GITHUB_BASE_REF, GITHUB_REF_NAME, GITHUB_SHA, GITHUB_REPOSITORY und GH_TOKEN.
set -euo pipefail

ZIEL=main

case "${GITHUB_EVENT_NAME:-}" in
  pull_request)
    if [ "${GITHUB_BASE_REF:-}" != "$ZIEL" ]; then
      echo "::error::Dieser Pull Request zielt auf '${GITHUB_BASE_REF:-?}' statt auf '$ZIEL'. Bitte das Ziel ändern: gh pr edit --base $ZIEL"
      exit 1
    fi
    echo "Der Pull Request zielt auf $ZIEL."
    ;;

  push)
    branch="${GITHUB_REF_NAME:?}"
    if [ "$branch" = "$ZIEL" ]; then
      echo "Push auf $ZIEL."
      exit 0
    fi

    offen=$(gh pr list --repo "$GITHUB_REPOSITORY" --head "$branch" --state open \
      --json number --jq length)
    # Der gemergte Stand selbst ist in Ordnung - nur was danach kommt, geht verloren.
    gemergt=$(gh pr list --repo "$GITHUB_REPOSITORY" --head "$branch" --state merged \
      --json number,headRefOid \
      --jq 'map(select(.headRefOid != $ENV.GITHUB_SHA)) | map("#\(.number)") | join(", ")')

    if [ "$offen" -eq 0 ] && [ -n "$gemergt" ]; then
      echo "::error::Der Pull Request zu '$branch' ($gemergt) ist schon gemergt. Dieser Commit erreicht $ZIEL so nie. Bitte einen neuen Branch vom aktuellen $ZIEL anlegen, den Commit dorthin übernehmen (git cherry-pick) und einen neuen Pull Request auf $ZIEL öffnen."
      exit 1
    fi
    echo "Branch '$branch': kein bereits gemergter Pull Request, der diesen Commit verschlucken würde."
    ;;

  *)
    echo "Ereignis '${GITHUB_EVENT_NAME:-}' wird nicht geprüft."
    ;;
esac
