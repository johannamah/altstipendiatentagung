import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";

import Programmpunkt from "../../src/components/Programmpunkt.astro";
import type { Programmpunkt as Punkt } from "../../src/lib/programm.ts";

/**
 * Darstellung eines Programmpunkts mit eigenen Testdaten. Seit dem 13.12.2026
 * hat jeder echte Punkt eine Beschreibung - der Fall "ohne" laesst sich im
 * Programm also nicht mehr beobachten, die Regel gilt trotzdem (Regel 23).
 */

const testpunkt = (teil: Partial<Punkt> = {}): Punkt => ({
  id: "testpunkt",
  titel: "Testpunkt",
  beginn: "2027-05-06T14:30",
  ende: "2027-05-06T15:00",
  spur: "haupt",
  status: "bestaetigt",
  optional: false,
  personen: [],
  ...teil,
});

async function darstellung(punkt: Punkt): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Programmpunkt, { props: { punkt } });
}

describe("Programmpunkt", () => {
  /** Eine leere Fläche lässt offen, ob der Text fehlt oder die App kaputt ist. */
  it("benennt eine fehlende Beschreibung", async () => {
    expect(await darstellung(testpunkt())).toContain(
      "Zu diesem Punkt liegt noch keine Beschreibung vor.",
    );
  });

  /** Wunsch vom 16.12.2026: Die Zeit zum Umziehen braucht keinen Text. */
  it("zeigt bei einem Punkt, der bewusst ohne Text ist, keinen Hinweis", async () => {
    const html = await darstellung(testpunkt({ ohneBeschreibung: true }));

    expect(html).not.toContain("noch keine Beschreibung");
  });

  it("zeigt eine vorhandene Beschreibung statt des Hinweises", async () => {
    const html = await darstellung(testpunkt({ beschreibung: "Kurze Pause bei Kaffee." }));

    expect(html).toContain("Kurze Pause bei Kaffee.");
    expect(html).not.toContain("noch keine Beschreibung");
  });
});
