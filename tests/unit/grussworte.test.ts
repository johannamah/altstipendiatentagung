import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Grussworte zur Eroeffnung (Begruessung). Geprueft wird der Datenbestand: Die
 * Seite zeigt, was hier steht, und blendet nur Platzhalter ("[...]") aus.
 */

const datei = (pfad: string) => fileURLToPath(new URL(`../../src/${pfad}`, import.meta.url));

interface Grusswort {
  id: string;
  name: string;
  rolle: string;
  bild?: string;
  bildnachweis?: string;
  status?: string;
  absaetze: string[];
}

const grussworte = JSON.parse(
  readFileSync(datei("content/grussworte.json"), "utf8"),
) as Grusswort[];
const grusswort = (id: string) => grussworte.find((g) => g.id === id);

describe("Grußwort von Annegret Kramp-Karrenbauer", () => {
  const akk = grusswort("annegret-kramp-karrenbauer");

  it("liegt im Wortlaut vor und ist kein Platzhalter mehr", () => {
    expect(akk?.status).toBe("bestaetigt");
    expect(akk?.absaetze[0]).toBe("Liebe Altstipendiatinnen und Altstipendiaten,");
    expect(akk?.absaetze[1]).toMatch(
      /^Ihre Jahrestagung führt Sie in diesem Jahr nach Hildesheim\./,
    );
    expect(akk?.absaetze.at(-1)).toMatch(
      /Jahrestagung in Hildesheim mit interessanten Begegnungen/,
    );
    expect(akk?.absaetze.join(" ")).not.toMatch(/folgt in Kürze/);
  });

  it("nennt sie mit ihren Funktionen laut Grußwort", () => {
    expect(akk?.rolle).toBe("Vorsitzende der Konrad-Adenauer-Stiftung, Bundesministerin a. D.");
  });
});

/**
 * Bildnachweise laut den Grusswort-Texten vom 13.12.2026, fuer Ingo Meyer laut
 * Programmheft vom 15.12.2026 ("© Stadt Hildesheim"). Beim Portraet von
 * Annegret Kramp-Karrenbauer verlangt der Fotograf den Urhebervermerk
 * ausdruecklich (Paragraf 13 UrhG, so in den Metadaten des Fotos).
 */
describe("Bildnachweise der Grußworte", () => {
  it.each([
    ["annegret-kramp-karrenbauer", "Tobias Koch"],
    ["matthias-wilkes", "Altstipendiaten der Konrad-Adenauer-Stiftung e. V."],
    ["ingo-meyer", "Stadt Hildesheim"],
  ])("%s: %s", (id, nachweis) => {
    expect(grusswort(id)?.bildnachweis).toBe(nachweis);
  });

  it("kein gezeigtes Porträt steht ohne Bildnachweis da", () => {
    const ohne = grussworte
      .filter((g) => g.bild && g.status === "bestaetigt")
      .filter((g) => !g.bildnachweis || g.bildnachweis.startsWith("["))
      .map((g) => g.id);
    expect(ohne).toEqual([]);
  });

  /**
   * Das Repository ist oeffentlich und waechst mit jeder Fassung eines Bildes.
   * Das Portraet kam mit 22 MB (5420 x 8126 Pixel); gezeigt wird es mit
   * hoechstens 320 x 400 Pixeln.
   */
  it.each(grussworte.filter((g) => g.bild).map((g) => [g.id, g.bild!] as const))(
    "%s: Ausgangsbild ist höchstens 1 MB groß",
    (_id, bild) => {
      expect(statSync(datei(`content/${bild}`)).size).toBeLessThanOrEqual(1_000_000);
    },
  );
});
