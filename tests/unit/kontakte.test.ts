import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/** Kontakte auf "Kontakt & Orga-Team". Geprueft wird der Datenbestand. */

interface Kontakt {
  id: string;
  name: string;
  reihenfolge: number;
  gruppe?: string;
  bereich?: string;
  telefon?: string;
  email?: string;
  bild?: string;
}

const kontakte = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../src/content/kontakte.json", import.meta.url)), "utf8"),
) as Kontakt[];

/**
 * Wunsch vom 13.12.2026: Dr. Annette Dorn-Baltes aus dem Vorstand steht ganz
 * unten, mit Bild und Funktion, aber ohne Kontaktdaten.
 */
describe("Dr. Annette Dorn-Baltes", () => {
  const dornBaltes = kontakte.find((k) => k.id === "annette-dorn-baltes");

  it("steht als Vorstand mit ihrer Funktion und Bild", () => {
    expect(dornBaltes).toMatchObject({
      name: "Dr. Annette Dorn-Baltes",
      gruppe: "vorstand",
      bereich: "Vorstand Tagungen und Überregionales",
      bild: "../assets/kontakte/annette-dorn-baltes.jpg",
    });
  });

  it("hat keine Kontaktdaten", () => {
    expect(dornBaltes?.telefon).toBeUndefined();
    expect(dornBaltes?.email).toBeUndefined();
  });

  it("ist die einzige im Vorstand und kommt zuletzt", () => {
    expect(kontakte.filter((k) => k.gruppe === "vorstand").map((k) => k.id)).toEqual([
      "annette-dorn-baltes",
    ]);
    expect(Math.max(...kontakte.map((k) => k.reihenfolge))).toBe(dornBaltes?.reihenfolge);
  });
});

/** Seit dem Porträt von Ferdinand Meißner (13.12.2026) zeigt niemand im Orga-Team mehr Initialen. */
describe("Orga-Team", () => {
  it("hat für jede Person ein Porträt", () => {
    const ohneBild = kontakte
      .filter((k) => (k.gruppe ?? "orga") === "orga" && !k.bild)
      .map((k) => k.name);

    expect(ohneBild).toEqual([]);
  });
});
