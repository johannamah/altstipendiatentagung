import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Datenschutzerklaerung zur Anmeldung (Verein, Stand 09.12.2026): Sie gilt fuer
 * das Anmeldeformular bei Microsoft Forms und steht seit 13.12.2026 auf der
 * Seite "Anmeldung" zum Herunterladen.
 */

const datei = (pfad: string) => fileURLToPath(new URL(`../../src/${pfad}`, import.meta.url));
const PDF = "dokumente/datenschutzerklaerung-anmeldung-2027.pdf";

describe("Datenschutzerklärung zur Anmeldung", () => {
  it("liegt als PDF bei den Dokumenten", () => {
    expect(existsSync(datei(PDF))).toBe(true);
    expect(readFileSync(datei(PDF)).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(statSync(datei(PDF)).size).toBeLessThanOrEqual(1_000_000);
  });

  it("wird auf der Seite Anmeldung angeboten", () => {
    expect(readFileSync(datei("pages/anmeldung.astro"), "utf8")).toContain(`../${PDF}`);
  });
});
