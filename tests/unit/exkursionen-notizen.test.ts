import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/** Exkursionen und Begrüßung nach den Notizen des Orga-Teams vom 16.12.2026. */

const inhalt = (datei: string) =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../src/content/${datei}`, import.meta.url)), "utf8"),
  );

const exkursionen = new Map(
  (
    inhalt("exkursionen.json") as {
      id: string;
      info?: string;
      treffpunkt?: string;
      ortId?: string;
    }[]
  ).map((e) => [e.id, e]),
);
const grussworte = inhalt("grussworte.json") as { id: string; absaetze: string[] }[];

describe("Exkursionen nach den Notizen vom 16.12.2026", () => {
  it("weist bei „Glaube, Werte, Europa“ zuletzt auf das Dommuseum auf eigene Kosten hin", () => {
    expect(exkursionen.get("exkursion-dom")?.info?.split("\n\n").at(-1)).toBe(
      "Anschließend ist ein Besuch (auf eigene Kosten) im Dommuseum möglich.",
    );
  });

  it.each(["exkursion-stadt", "exkursion-stadt-2"])(
    "%s trifft sich am Historischen Marktplatz an der Tourist-Information",
    (id) => {
      expect(exkursionen.get(id)?.treffpunkt).toBe("Historischer Marktplatz, Tourist-Information");
      expect(exkursionen.get(id)?.ortId).toBe("tourist-information");
    },
  );

  it("verspricht beim Landtag keine bestimmte Zahl von Abgeordneten", () => {
    expect(exkursionen.get("exkursion-landtag")?.info).not.toMatch(/Abgeordnete/);
  });
});

describe("Begrüßung vom Organisationsteam", () => {
  it("schreibt Altstipendiaten-Verein mit Bindestrich", () => {
    const text = grussworte.find((g) => g.id === "organisationsteam")?.absaetze.join(" ");

    expect(text).toContain("Austausch innerhalb des Altstipendiaten-Vereins");
    expect(text).not.toContain("Altstipendiaten Vereins");
  });
});
