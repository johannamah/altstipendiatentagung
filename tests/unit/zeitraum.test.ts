import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Die Tagung laeuft vom 6. bis 9. Mai 2027 und steht ueberall gleich als
 * "6.–9. Mai 2027" da (Wunsch vom 15.12.2026). Der 5. Mai gehoert nicht zum
 * Hauptzeitraum: Dort liegt nur das optionale Get Together am Vorabend, das
 * im Programm weiterhin unter "Mittwoch, 5. Mai 2027" steht.
 *
 * Ausgenommen sind die Grussworte: Sie stehen im Wortlaut der Verfasser
 * ("vom 6. bis 9. Mai 2027").
 */

const wurzel = fileURLToPath(new URL("../../", import.meta.url));

const QUELLEN = [
  "src/content",
  "src/pages",
  "src/components",
  "src/layouts",
  "src/daten",
  "src/lib",
];
const ENDUNGEN = [".astro", ".ts", ".json", ".md"];
const WORTLAUT = ["src/content/grussworte.json"];

const ZEITRAUM = "6.–9. Mai 2027";

/** Jede Angabe eines Zeitraums, der am 9. Mai endet: "5.–9. Mai", "6. bis 9. Mai 2027" ... */
const zeitraum = /\d{1,2}\.\s*(?:–|-|bis)\s*9\.\s*Mai(?:\s+2027)?/gu;

function dateien(ordner: string): string[] {
  return readdirSync(join(wurzel, ordner), { withFileTypes: true }).flatMap((eintrag) => {
    const pfad = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return dateien(pfad);
    return ENDUNGEN.some((endung) => eintrag.name.endsWith(endung)) ? [pfad] : [];
  });
}

const fundstellen = QUELLEN.flatMap(dateien)
  .filter((pfad) => !WORTLAUT.includes(pfad.replaceAll("\\", "/")))
  .flatMap((pfad) =>
    [...readFileSync(join(wurzel, pfad), "utf8").matchAll(zeitraum)].map((treffer) => ({
      datei: relative(wurzel, join(wurzel, pfad)).replaceAll("\\", "/"),
      text: treffer[0],
    })),
  );

const quelle = (pfad: string) => readFileSync(join(wurzel, pfad), "utf8");

describe(`Tagungszeitraum: überall „${ZEITRAUM}“`, () => {
  it("jede Zeitraumangabe lautet gleich", () => {
    expect(fundstellen.filter((f) => f.text !== ZEITRAUM)).toEqual([]);
  });

  it("die Startseite und die Kopfzeile jeder Seite nennen den Zeitraum", () => {
    expect(quelle("src/pages/index.astro")).toContain(`${ZEITRAUM} · Hildesheim`);
    expect(quelle("src/layouts/Basis.astro")).toContain(`Hildesheim · ${ZEITRAUM}`);
  });

  it("die Beschreibung der Programmseite nennt den Zeitraum", () => {
    expect(quelle("src/pages/programm.astro")).toMatch(
      new RegExp(`beschreibung="[^"]*${ZEITRAUM.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
    );
  });

  it("das Get Together am 5. Mai bleibt als optionaler Programmpunkt im Programm", () => {
    const programm = JSON.parse(quelle("src/content/programm.json")) as {
      id: string;
      beginn: string;
      optional?: boolean;
    }[];
    const vorabend = programm.filter((p) => p.beginn.startsWith("2027-05-05"));
    expect(vorabend.map((p) => p.id)).toEqual(["get-together"]);
    expect(vorabend.every((p) => p.optional)).toBe(true);
  });
});
