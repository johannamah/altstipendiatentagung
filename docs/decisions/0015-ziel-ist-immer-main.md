# ADR-0015: Ziel ist immer `main`

- **Status:** Vorgeschlagen
- **Datum:** 2026-11-28
- **Beteiligt:** Torben Burdorf (Auftrag), Claude Code (Umsetzung); Zustimmung von Johanna Mahler steht aus
- **Bezug:** ADR-0013 (Produktion nur über den Workflow `Deployment` von `main`)

## Kontext

Nur `main` geht live. Mehrfach ist Arbeit trotzdem nicht oder verspätet dort angekommen:

- **Gestapelte PRs:** #25 und #26 zielten aufeinander statt auf `main`. #25 wurde
  zuerst gemergt, der Stadtplan fehlte danach in `main` (nachgeholt mit #27). Auch
  #17 bis #23 liefen über Zwischen-Branches.
- **Commit nach dem Merge:** `cb1cdca` landete auf `feat/teilnahme-exkursionen-faq`,
  nachdem #31 schon gemergt war. GitHub zeigte ihn in keinem PR (nachgeholt mit #32).
- **Produktion still ausgefallen:** Vom 23. bis 28.11.2026 brach der Workflow
  `Deployment` bei jedem Merge ab, weil im Environment `production` Token und
  Projektkennungen fehlen. Die Meldung der Vercel-CLI („`--token` … missing a
  value“) war nicht als Ursache erkennbar. Vercel zeigte weiter grüne Previews der
  Feature-Branches, die Produktion blieb auf `5f5213e`.

## Entscheidung

Jeder Branch entsteht vom aktuellen `origin/main`, jeder PR zielt auf `main`, und nach
dem Merge kommt auf einem Branch nichts mehr dazu. Der Check **Ziel ist main** in der
schnellen Prüfstufe (`.github/scripts/ziel-main.sh`) meldet beide Verstöße. Der
Workflow `Deployment` prüft als ersten Schritt, ob seine Zugangsdaten vorhanden sind,
und nennt fehlende Werte beim Namen.

## Konsequenzen

**Positiv:** Ein PR auf den falschen Branch und ein verwaister Commit fallen sofort
mit rotem Check auf, statt erst beim Blick auf die Live-Seite. Ein Ausfall des
Produktivdeployments nennt Ursache und Anleitung.

**Negativ:**

- Aufeinander aufbauende Änderungen warten auf den Merge des Vorgängers, statt
  parallel als Stapel zu laufen.
- Der Check fragt bei jedem Push die GitHub-API ab und braucht dafür die
  Berechtigung `pull-requests: read`.
- Ein Branchname lässt sich nach einem Merge nicht wiederverwenden, solange kein
  neuer PR offen ist.
- Der Check blockiert nichts, solange `main` nicht geschützt ist (siehe Offene Punkte).

## Verworfene Alternativen

- **Gestapelte PRs beibehalten und nur sorgfältig mergen:** Genau das ist zweimal
  schiefgegangen. Die Reihenfolge hängt an Menschen, die nicht wissen, dass es eine
  gibt.
- **Vercel `main` wieder selbst deployen lassen** (`git.deploymentEnabled.main`
  entfernen): Behebt den Ausfall ohne Zugangsdaten in GitHub. Es umgeht aber die
  Prüfung des live gehenden Commits, die Freigabe im Environment und die Kontrolle
  der Zugangssperre aus ADR-0013. Bleibt ein Notweg, wenn die Zugangsdaten nicht
  zeitnah eingerichtet werden können; das wäre dann ein eigener Nachtrag zu ADR-0013.

## Offene Punkte

Nur mit Admin-Rechten am Repository (Johanna Mahler) einstellbar:

- **Branch-Schutz für `main`** (AGENTS.md): PR verlangen und Status Checks
  erzwingen, darunter „Ziel ist main“.
- **„Automatically delete head branches“:** Gemergte Branches verschwinden dann,
  ein späterer Push fällt eher auf.
- **Zugangsdaten im Environment `production`:** Secret `VERCEL_TOKEN`, Variablen
  `VERCEL_ORG_ID` und `VERCEL_PROJECT_ID`.
