# Mitarbeiten

Arbeitsweise, Reviewpflicht und Definition of Done stehen in [AGENTS.md](AGENTS.md).
Hier stehen nur die Befehle und der technische Aufbau.

## Einrichten

```bash
npm install
```

Node ab Version 22. CI und Dev-Container nutzen 24 (siehe `.nvmrc`). Einmalig empfohlen, damit Astro keine
Nutzungsdaten sendet — passend zu Produktprinzip 4:

```bash
npx astro telemetry disable
```

In der CI übernimmt das die Umgebungsvariable `ASTRO_TELEMETRY_DISABLED=1`.
Lässt sich das Benutzerverzeichnis nicht beschreiben (etwa in manchen
Containern), setzt man dieselbe Variable auch lokal vor den Befehl.

## Befehle

| Befehl                 | Zweck                                                       |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Entwicklungsserver auf <http://localhost:4321>              |
| `npm run build`        | Erzeugt den statischen Stand nach `dist/`                   |
| `npm run preview`      | Liefert den gebauten Stand aus — das, was Nutzende bekommen |
| `npm run format`       | Formatiert alle Dateien mit Prettier                        |
| `npm run format:check` | Prüft die Formatierung, ohne zu ändern                      |
| `npm run lint`         | ESLint über Projekt und Astro-Dateien                       |
| `npm run typecheck`    | `astro check` — Typprüfung inklusive der `.astro`-Dateien   |
| `npm run test`         | Unit- und Integrationstests (Vitest)                        |
| `npm run test:watch`   | Dieselben Tests im Beobachtungsmodus                        |
| `npm run test:e2e`     | End-to-End-Tests (Playwright, baut und startet selbst)      |
| `npm run pruefen`      | Alles aus der schnellen Prüfstufe hintereinander            |

### Zugangsabfrage

Ohne gesetztes `ZUGANGSWORT` gibt es keine Sperre — so laufen Entwicklung und Tests.
Für einen Stand, der auf einer erreichbaren Adresse liegt ([ADR-0010](docs/decisions/0010-zugangssperre.md)):

```bash
ZUGANGSWORT='…' npm run build
```

Das Wort gehört **nicht** ins Repository: Es wird beim Bauen gelesen, und nur sein
Hashwert landet im Ergebnis. In GitHub Actions gehört es in ein Repository-Secret.
Die Sperre hält Suchmaschinen und weitergereichte Links ab, ersetzt aber keine
Zugriffskontrolle — das HTML steht trotzdem im Antwortkörper.

Vor dem ersten `npm run test:e2e` einmalig:

```bash
npx playwright install --with-deps chromium
```

## Branches und Pull Requests

Alles muss in `main` ankommen — nur `main` geht live. Deshalb:

```bash
git switch main && git pull --ff-only     # immer vom aktuellen Stand
git switch -c feat/kurzer-name
# ... arbeiten, committen ...
git push -u origin feat/kurzer-name
gh pr create --base main
```

- Ein PR zielt immer auf `main`, nie auf einen anderen Feature-Branch. Baut eine
  Änderung auf einem offenen PR auf, wartet sie auf dessen Merge.
- Vor jedem weiteren Push prüfen, ob der PR noch offen ist (`gh pr view`). Ist er
  gemergt, gehört der Nachtrag auf einen neuen Branch von `main`.
- Der Check **Ziel ist main** (schnelle Prüfstufe) schlägt fehl, wenn ein PR nicht auf
  `main` zielt oder ein Commit auf einem Branch mit bereits gemergtem PR landet.

## Deployment

**Ein Push auf `main` ist ein Produktivdeployment**
([ADR-0015](docs/decisions/0015-ziel-ist-immer-main.md)). Die Git-Anbindung von Vercel
baut `main` als Produktion und jeden anderen Branch als Vorschau. Danach prüft der
Workflow `Deployment` die echte Adresse, darunter die Zugangsabfrage. Er deployt selbst
nicht.

Kopfzeilen für Caching und Sicherheit sowie die Weiterleitung auf Adressen mit `/` am
Ende stehen in `vercel.json`. `astro preview` wertet die Datei nicht aus —
Abweichungen zwischen lokaler Vorschau und Vercel haben oft dort ihre Ursache.

Umgebungsvariablen der App (`PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY`,
`ZUGANGSWORT`) werden in Vercel gepflegt, nicht in GitHub. Lokal stehen sie in einer
`.env`, die nie ins Repository gehört.

Geht `main` nicht live, in Vercel unter _Deployments_ nach einem
**Production**-Deployment des Commits suchen; grüne Previews der Feature-Branches sagen
darüber nichts. Ein bei Vercel gescheitertes Produktivdeployment meldet auch der
Workflow `Deployment` mit Link zum Protokoll. Einrichtung und Fehlerbehebung:
`docs/betrieb/einrichtung-vercel.html`.

Zurück auf einen früheren Stand: im Vercel-Dashboard unter Deployments bei der
gewünschten Version **Instant Rollback**. Das nächste Deployment von `main`
überschreibt den Rollback.

## Ankündigungen und Supabase

Ankündigungen lädt der Browser zur Laufzeit aus Supabase
([ADR-0014](docs/decisions/0014-ankuendigungen-aus-supabase.md)). Lokal ohne `.env`
zeigt die Seite „noch nicht mit der Datenbank verbunden". Mit eigener Verbindung:
`.env.example` nach `.env` kopieren und Projektadresse sowie den
**veröffentlichbaren** Schlüssel eintragen, nie den geheimen.

Die Datenbankstruktur steht in `supabase/migrations/`. Eine Änderung daran ist eine
Datenmodelländerung: früh abstimmen, neue Migrationsdatei statt die alte ändern, und
im SQL Editor von Supabase ausführen (siehe
[docs/betrieb/einrichtung-supabase.html](docs/betrieb/einrichtung-supabase.html)). In
Tests wird Supabase nie angefragt; die E2E-Tests fangen die Anfragen ab.

Zwei Admins pflegen die Ankündigungen auf `/verwaltung`. Was sie dürfen, regelt allein
Row Level Security. `tests/unit/datenbank.test.ts` spielt dazu alle Migrationen in ein
echtes Postgres im Prozess (PGlite) und probiert aus, was Besucher, angemeldete Konten
und Admins lesen und schreiben können. Wer eine Migration ändert, sieht dort sofort,
ob sich Rechte verschieben.

## Aufbau

```
src/
├── daten/        Inhaltsdaten, getrennt vom Markup (ADR-0006)
├── lib/          Reine, testbare Logik ohne DOM-Bezug
├── styles/       tokens.css (Designtokens) und basis.css (Grundstile)
├── components/   Wiederverwendbare Bausteine
├── layouts/      Seitengerüste
└── pages/        Je Datei eine Adresse
public/           Wird unverändert ausgeliefert (Icons, Manifest)
tests/
├── unit/         Vitest
└── e2e/          Playwright
docs/             Vision, offene Fragen, ADRs, Designregeln
```

`src/daten/` enthält strukturelle Daten der Anwendung, etwa die Navigation.
Redaktionelle Inhalte mit Schema — Programm, FAQ, Hotels — gehören nach
`src/content/` ([ADR-0006](docs/decisions/0006-inhalte-als-daten.md)).

## Zwei Prüfstufen

Beide blockieren den Merge, laufen aber getrennt ([ADR-0008](docs/decisions/0008-teststrategie.md)):

1. **Schnell**, bei jedem Push: Formatierung, Linting, Typprüfung, Unit-Tests, Build.
2. **Gründlich**, bei Pull Requests: Playwright bei schmalem und breitem Viewport
   inklusive axe-Prüfung, dazu Lighthouse CI.

## Bevor du eine Farbe änderst

Farben kommen ausschließlich aus `src/styles/tokens.css`, benannt nach ihrer
**Rolle** ([ADR-0007](docs/decisions/0007-designsystem.md)). Ein `#` in einer
Komponentendatei ist ein Review-Befund.

`tests/unit/farbtokens.test.ts` prüft jede Farbänderung automatisch gegen
WCAG 2.2 AA — in heller **und** dunkler Darstellung. Schlägt der Test fehl, ist
nicht der Test das Problem.

## Bei UI-Änderungen

Die Prüfliste am Ende von [docs/ui-ux-designregeln.md](docs/ui-ux-designregeln.md)
gehört abgehakt in den Pull Request, dazu Screenshots in beiden Darstellungen bei
schmalem und breitem Viewport.
