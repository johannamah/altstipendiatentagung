# ADR-0015: Ziel ist immer `main`, und `main` ist Produktion

- **Status:** Vorgeschlagen
- **Datum:** 2026-11-28
- **Beteiligt:** Torben Burdorf (Entscheidung), Claude Code (Umsetzung); Zustimmung von Johanna Mahler steht aus
- **Bezug:** ADR-0013 (Punkt 3 wird ersetzt), ADR-0010 (Zugangsabfrage)

## Kontext

Nur `main` soll live gehen. Mehrfach ist Arbeit trotzdem nicht oder verspätet dort angekommen:

- **Gestapelte PRs:** #25 und #26 zielten aufeinander statt auf `main`. #25 wurde
  zuerst gemergt, der Stadtplan fehlte danach in `main` (nachgeholt mit #27). Auch
  #17 bis #23 liefen über Zwischen-Branches.
- **Commit nach dem Merge:** `cb1cdca` landete auf `feat/teilnahme-exkursionen-faq`,
  nachdem #31 schon gemergt war. GitHub zeigte ihn in keinem PR (nachgeholt mit #32).
- **Produktion still ausgefallen:** Laut ADR-0013 deployte nur der Workflow
  `Deployment` die Produktion, die Git-Anbindung von Vercel war für `main` abgeschaltet.
  Im Environment `production` fehlten Token und Projektkennungen. Vom 23. bis
  28.11.2026 brach der Workflow deshalb bei jedem Merge ab, mit einer nicht als Ursache
  erkennbaren Meldung der Vercel-CLI. Vercel zeigte weiter grüne Previews der
  Feature-Branches, die Produktion blieb auf `5f5213e`. 27 gemergte PRs gingen nicht
  live.

## Entscheidung

1. **Ziel ist immer `main`:** Jeder Branch entsteht vom aktuellen `origin/main`, jeder
   PR zielt auf `main`, nach dem Merge kommt auf einem Branch nichts mehr dazu. Der Check
   **Ziel ist main** (`.github/scripts/ziel-main.sh`, schnelle Prüfstufe) meldet beide
   Verstöße.
2. **Ein Push auf `main` ist ein Produktivdeployment:** Die Git-Anbindung von Vercel baut
   `main` selbst als Produktion (`vercel.json` schaltet `main` nicht mehr ab). Der
   Workflow `Deployment` deployt nicht. Er startet auf den Deployment-Status von Vercel,
   meldet ein gescheitertes Produktivdeployment und prüft danach die echte Adresse.

## Konsequenzen

**Positiv:**

- Was auf `main` ist, ist live. Es gibt keinen zweiten Schritt, der vergessen werden
  oder an fehlenden Zugangsdaten scheitern kann, und GitHub braucht kein Vercel-Token.
- Ein PR auf den falschen Branch und ein verwaister Commit fallen sofort mit rotem
  Check auf, statt erst beim Blick auf die Live-Seite.

**Negativ:**

- **Keine eigene Freigabe vor der Produktion:** Der Merge ist die Freigabe. Das trägt
  nur mit Branch-Schutz und erforderlichen Checks auf `main` (siehe Offene Punkte).
  Bis dahin geht auch ein direkter Push auf `main` sofort live.
- **Keine Prüfung genau des live gehenden Commits vor dem Deployment:** Die schnelle
  Prüfstufe läuft auf `main` parallel zum Vercel-Build, nicht davor. Ein roter Check
  dort heißt: Der Stand ist schon live. Abhilfe ist dann ein Instant Rollback in
  Vercel.
- **Zugangsabfrage hängt an Vercel:** Fehlt `ZUGANGSWORT` in den Vercel-Variablen
  (Production), ist die Seite nach dem nächsten Push ohne Abfrage erreichbar. Der
  Workflow meldet das, aber erst danach.
- Ein Branchname lässt sich nach einem Merge nicht wiederverwenden, solange kein
  neuer PR offen ist. Aufeinander aufbauende Änderungen warten auf den Merge des
  Vorgängers.

## Verworfene Alternativen

- **Produktion weiter über GitHub Actions** (ADR-0013, Punkt 3), mit Token und
  Kennungen im Environment `production`: Erfüllt „Push auf main = Produktion“ ebenso,
  sobald die Zugangsdaten eingerichtet sind. Es bleibt aber ein zweiter Weg mit eigenem
  Token, das ablaufen kann, und Admin-Rechte sind für die Einrichtung nötig. Fehlen die
  Zugangsdaten, fällt die Produktion still aus, wie vom 23. bis 28.11. geschehen.
- **Gestapelte PRs beibehalten und nur sorgfältig mergen:** Genau das ist zweimal
  schiefgegangen. Die Reihenfolge hängt an Menschen, die nicht wissen, dass es eine
  gibt.

## Offene Punkte

Nur mit Admin-Rechten am Repository (Johanna Mahler) einstellbar:

- **Branch-Schutz für `main`** (AGENTS.md): PR mit Freigabe verlangen, Status Checks
  erzwingen (`pruefen`, `Ziel ist main`, `End-to-End und Barrierefreiheit`,
  `Lighthouse`), Force-Pushes sperren. Mit dieser Entscheidung ist das die einzige
  Hürde vor der Produktion.
- **„Automatically delete head branches“:** Gemergte Branches verschwinden dann,
  ein späterer Push fällt eher auf.
- **`ZUGANGSWORT` in Vercel (Production)** prüfen, bevor dieser Stand gemergt wird.
- Ein Environment `production` mit Secrets und ein Vercel-Token für GitHub werden nicht
  mehr gebraucht und können gelöscht werden.
