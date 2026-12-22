import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { SPUR_EINLEITUNG } from "../../src/lib/programm.ts";

/**
 * Prueft den Datenbestand selbst, nicht die Logik.
 *
 * Das Schema in src/content.config.ts faengt Formfehler ab. Was es NICHT sieht,
 * sind inhaltlich unsinnige, aber formal gueltige Werte - genau davon gab es in
 * der Vorlage welche: Die zwoelf Slots des Studium Generale trugen die Jahre
 * 2031 bis 2042 statt 2027. Jede dieser Zeilen war ein gueltiges Datum.
 */

const inhalt = (datei: string) =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../src/content/${datei}`, import.meta.url)), "utf8"),
  );

interface Eintrag {
  id: string;
  titel: string;
  beginn?: string;
  ende?: string;
  zeitHinweis?: string;
  ortId?: string;
  spur?: string;
  hinweis?: string;
  beschreibung?: string;
  personen?: { name: string; rolle?: string }[];
}

const punkte = inhalt("programm.json") as (Eintrag & { status?: string })[];
const orte = inhalt("orte.json") as {
  id: string;
  name: string;
  adresse?: string;
  plz?: string;
  hinweis?: string;
}[];
const ortIds = new Set(orte.map((o) => o.id));
const exkursionen = new Map(
  (inhalt("exkursionen.json") as { id: string; titel: string; info?: string }[]).map((e) => [
    e.id,
    e,
  ]),
);

/**
 * Die Tagung laeuft vom 6. bis 9. Mai 2027; am 5. Mai liegt nur das optionale Get
 * Together. Das Programm beginnt deshalb am 5. Der Festabend endet am 9. um 03:00 Uhr.
 */
const ERSTER_TAG = "2027-05-05";
const LETZTER_TAG = "2027-05-09";

describe("Programmdaten", () => {
  it("enthalten Punkte", () => {
    expect(punkte.length).toBeGreaterThan(0);
  });

  it("haben eindeutige Kennungen", () => {
    const ids = punkte.map((p) => p.id);
    const doppelte = ids.filter((id, i) => ids.indexOf(id) !== i);

    expect(doppelte, `doppelte Kennungen: ${doppelte.join(", ")}`).toEqual([]);
  });

  /**
   * Die Kennung wird in "Mein Programm" gespeichert und landet in
   * Kalendereintraegen. Ein Leerzeichen oder Umlaut darin faellt erst auf,
   * wenn jemandes gespeicherte Auswahl nicht mehr passt.
   */
  it.each(punkte.map((p) => p.id))(
    "Kennung %s ist klein geschrieben und ohne Sonderzeichen",
    (id) => {
      expect(id).toMatch(/^[a-z0-9-]+$/);
    },
  );

  it.each(punkte.map((p) => [p.id, p] as const))("%s liegt im Tagungszeitraum", (_id, punkt) => {
    for (const zeitpunkt of [punkt.beginn, punkt.ende]) {
      if (zeitpunkt === undefined) continue;

      const tag = zeitpunkt.slice(0, 10);
      expect(tag >= ERSTER_TAG, `${zeitpunkt} liegt vor dem ${ERSTER_TAG}`).toBe(true);
      expect(tag <= LETZTER_TAG, `${zeitpunkt} liegt nach dem ${LETZTER_TAG}`).toBe(true);
    }
  });

  it.each(punkte.map((p) => [p.id, p] as const))("%s endet nach seinem Beginn", (_id, punkt) => {
    if (punkt.beginn === undefined || punkt.ende === undefined) return;
    expect(punkt.ende > punkt.beginn).toBe(true);
  });

  it.each(punkte.map((p) => [p.id, p] as const))("%s hat eine Zeitangabe", (_id, punkt) => {
    expect(punkt.beginn !== undefined || punkt.zeitHinweis !== undefined).toBe(true);
  });

  it.each(punkte.filter((p) => p.ortId).map((p) => [p.id, p.ortId] as const))(
    "%s verweist auf einen gepflegten Ort",
    (_id, ortId) => {
      expect(ortIds.has(ortId!), `${ortId} fehlt in orte.json`).toBe(true);
    },
  );

  /** Anschriften der Veranstaltungsorte laut Programmheft 2027 (Abschnitt "Tagungsorte"). */
  it.each([
    ["deseo", "Hindenburgplatz 3", "31134"],
    ["mariano-josephinum", "Domhof 7", "31134"],
    ["knochenhaueramtshaus", "Markt 7", "31134"],
    ["halle39", "Schinkelstraße 7", "31137"],
    ["marktplatz", "Markt 1", "31134"],
    ["dom", "Domhof 3", "31134"],
  ])("Ort %s hat die Anschrift %s, %s Hildesheim", (id, adresse, plz) => {
    const ort = orte.find((o) => o.id === id);
    expect(ort?.adresse).toBe(adresse);
    expect(ort?.plz).toBe(plz);
  });

  /** Die Beschreibung einer Exkursion steht in exkursionen.json (programm.astro). */
  it.each(punkte.filter((p) => p.spur === "exkursion").map((p) => p.id))(
    "Exkursion %s hat eine Beschreibung",
    (id) => {
      expect(exkursionen.get(id)?.info, `${id} fehlt in exkursionen.json`).toBeTruthy();
    },
  );

  /**
   * Programm und Exkursionsseite nennen eine Exkursion gleich - sonst sucht man
   * im Programm einen Titel, der auf der Detailansicht anders lautet.
   */
  it.each(punkte.filter((p) => p.spur === "exkursion").map((p) => [p.id, p.titel] as const))(
    "Exkursion %s heißt in Programm und Beschreibung gleich",
    (id, titel) => {
      expect(exkursionen.get(id)?.titel).toBe(titel);
    },
  );

  /** Titel laut Programmheft 2027: Beide Stadtführungen heißen "Hildesheim entdecken". */
  it.each([
    ["exkursion-stadt", "Stadtführung I: Hildesheim entdecken – Bräuche, Rituale und Traditionen"],
    [
      "exkursion-stadt-2",
      "Stadtführung II: Hildesheim entdecken – Sagenhaftes Fachwerkviertel: Vom Kesselflicker zum Domprobst",
    ],
  ])("Exkursion %s trägt den Titel aus dem Programmheft", (id, titel) => {
    expect(punkte.find((p) => p.id === id)?.titel).toBe(titel);
  });

  /** Entscheidung des Orga-Teams vom 28.11.2026: Alle Punkte gelten als bestätigt. */
  it("führt keinen Programmpunkt als vorläufig", () => {
    const vorlaeufig = punkte.filter((p) => p.status && p.status !== "bestaetigt").map((p) => p.id);

    expect(vorlaeufig).toEqual([]);
  });

  /** Zeiten und Orte laut Programm-Arbeitsfassung vom 25.10.2026 (src/assets/programm/). */
  it.each([
    ["pause-donnerstag", "2027-05-06T17:00", "2027-05-06T19:00", undefined],
    ["ankommen-freitag", "2027-05-07T09:30", "2027-05-07T10:00", "mariano-josephinum"],
    ["ankommen-samstag", "2027-05-08T08:45", "2027-05-08T09:15", "mariano-josephinum"],
    ["studium-generale", "2027-05-08T09:15", "2027-05-08T12:00", "mariano-josephinum"],
    ["mittagsimbiss-samstag", "2027-05-08T12:00", "2027-05-08T13:30", "mariano-josephinum"],
    ["panel-nie-wieder", "2027-05-08T13:30", "2027-05-08T15:00", "mariano-josephinum"],
    ["transfer-dom", "2027-05-08T15:00", "2027-05-08T15:30", undefined],
    // Konzert seit 16.12.2026 in der Basilika St. Godehard (Notiz des Orga-Teams).
    ["konzert", "2027-05-08T15:30", "2027-05-08T17:00", "basilika-st-godehard"],
    ["ankommen-sonntag", "2027-05-09T10:00", "2027-05-09T10:30", "mariano-josephinum"],
    // Gottesdienst seit dem Programmheft vom 22.12.2026 wieder im Dom Mariä Himmelfahrt.
    ["gottesdienst", "2027-05-09T12:15", "2027-05-09T13:15", "dom"],
  ])("%s läuft von %s bis %s", (id, beginn, ende, ortId) => {
    const punkt = punkte.find((p) => p.id === id);

    expect(punkt, `${id} fehlt`).toBeDefined();
    expect([punkt?.beginn, punkt?.ende, punkt?.ortId]).toEqual([beginn, ende, ortId]);
  });

  /** Entscheidung des Orga-Teams vom 28.11.2026: Die Landtagsexkursion findet statt. */
  it("führt elf Exkursionen einschließlich des Landtags", () => {
    const exkursionenIds = punkte.filter((p) => p.spur === "exkursion").map((p) => p.id);

    expect(exkursionenIds).toHaveLength(11);
    expect(exkursionenIds).toContain("exkursion-landtag");
    expect(punkte.find((p) => p.id === "exkursion-landtag")?.titel).not.toMatch(/bestätigt/);
  });

  /** Der Einleitungstext nennt die Zahl in Worten - sie muss zu den Daten passen. */
  it("nennt in der Einleitung die richtige Zahl der Exkursionen", () => {
    expect(SPUR_EINLEITUNG.exkursion).toMatch(/\belf Exkursionen\b/);
  });

  it("verabschiedet ab 13:15 Uhr", () => {
    const punkt = punkte.find((p) => p.id === "verabschiedung");

    expect([punkt?.beginn, punkt?.zeitHinweis]).toEqual(["2027-05-09T13:15", "ab 13:15 Uhr"]);
  });

  /**
   * Das Repository ist oeffentlich, und was hier steht, ist mit dem Commit
   * veroeffentlicht. Die Namen aus dem Programmheft 2027 sind freigegeben -
   * ausser denen mit Vorbehalt ("unverbindlich zugesagt", "angefragt") und den
   * Platzhaltern fuer noch offene Gaeste. Die duerfen nie als Person erscheinen.
   */
  it("veroeffentlichen keine Person mit Vorbehalt und keinen Platzhalter als Namen", () => {
    const vorbehalt = /angefragt|unverbindlich|zugesagt|\[|\]|podiumsgast/i;
    const betroffen = punkte.flatMap((p) =>
      (p.personen ?? [])
        .filter((person) => vorbehalt.test(`${person.name} ${person.rolle ?? ""}`))
        .map((person) => `${p.id}: ${person.name}`),
    );

    expect(betroffen).toEqual([]);
  });
});

/** Überarbeiteter Beschreibungstext vom 13.12.2026; der Hannover-Hinweis bleibt. */
describe("Exkursion in den Niedersächsischen Landtag", () => {
  it("beschreibt Führung und Gespräch mit CDU-Abgeordneten im neuen Wortlaut", () => {
    expect(exkursionen.get("exkursion-landtag")?.info?.split("\n\n")).toEqual([
      "Wie entstehen politische Mehrheiten, wo verlaufen die Grenzen zwischen Kompromiss und Überzeugung und welchen Einfluss hat Europa auf die Landespolitik? Im Niedersächsischen Landtag blicken wir hinter die Kulissen parlamentarischer Entscheidungsprozesse und kommen mit CDU-Abgeordneten ins Gespräch.",
      "Bei einer Führung durch das historische Leineschloss und den modernen Plenarsaal lernen wir die Arbeitsweise des Landesparlaments kennen. Anschließend diskutieren wir mit den Abgeordneten über aktuelle politische Herausforderungen, das Zusammenspiel von Landes-, Bundes- und Europapolitik sowie die Rolle der Opposition. Dabei stehen auch Fragen nach politischen Gestaltungsspielräumen, demokratischer Streitkultur und der Suche nach tragfähigen Kompromissen im Mittelpunkt.",
      "Wer möchte, kann den späteren Nachmittag und Abend nutzen, um Hannover zu entdecken.",
    ]);
  });
});

/**
 * Programmheft vom 28.11.2026: Treffpunkte und Transfers stehen jetzt fest, wo
 * das Heft sie nennt. Was noch fehlt, kündigt der Hinweis weiter an.
 */
describe("Treffpunkte laut Programmheft vom 28.11.2026", () => {
  const punkt = (id: string) => punkte.find((p) => p.id === id);

  it.each(["exkursion-ndr", "exkursion-sprengel", "exkursion-landtag", "exkursion-continental"])(
    "%s fährt gemeinsam vom Mariano-Josephinum nach Hannover",
    (id) => {
      expect(punkt(id)?.hinweis).toMatch(/Mariano-Josephinum/);
      expect(punkt(id)?.hinweis).toMatch(/ÖPNV nach Hannover/);
    },
  );

  it.each(["exkursion-ndr", "exkursion-sprengel", "exkursion-landtag"])(
    "%s sagt, dass die Exkursion in Hannover endet",
    (id) => {
      expect(punkt(id)?.hinweis).toMatch(/endet in Hannover/);
    },
  );

  it("nennt die Landtagsexkursion mit dem neuen Titel", () => {
    expect(punkt("exkursion-landtag")?.titel).toBe(
      "Politik & Debatten im Niedersächsischen Landtag – Demokratie hautnah erleben",
    );
  });

  it("trifft sich zum Museumsbesuch des Partnerprogramms direkt am Museum", () => {
    expect(punkt("partnerprogramm")?.ortId).toBe("roemer-pelizaeus");
    expect(punkt("partnerprogramm")?.beschreibung).toMatch(
      /Treffpunkt: am Roemer- und Pelizaeus-Museum/,
    );
  });

  it("trifft sich zum Weinfest-Spaziergang am Mariano-Josephinum", () => {
    expect(punkt("partnerprogramm-weinfest")?.beschreibung).toMatch(
      /Treffpunkt: vor dem Eingang des Mariano-Josephinums/,
    );
  });
});

/** Position nachgetragen am 29.11.2026; das Programmheft nennt nur „MdEP“. */
describe("Podium „Nie wieder?“", () => {
  it("nennt David McAllister mit seiner Position im Europäischen Parlament", () => {
    const personen = punkte.find((p) => p.id === "panel-nie-wieder")?.personen ?? [];

    expect(personen).toContainEqual({
      name: "David McAllister",
      rolle: "MdEP (Vorsitzender des Ausschusses für auswärtige Angelegenheiten)",
    });
  });
});

/** Änderungen vom 14.12.2026 (Programmheft vom selben Tag und Vorgaben des Orga-Teams). */
describe("Programm und Exkursionen vom 14.12.2026", () => {
  const punkt = (id: string) => punkte.find((p) => p.id === id);
  const MJ = /^Treffpunkt: vor dem Eingang des Mariano-Josephinums\./;

  it("führt am Sonntag zu Fuß zum Gottesdienst", () => {
    const weg = punkt("fussweg-dom-sonntag");

    expect(weg).toMatchObject({
      beginn: "2027-05-09T12:00",
      ende: "2027-05-09T12:15",
      spur: "rahmen",
    });
    expect(punkt("gottesdienst")?.beginn).toBe(weg?.ende);
  });

  it("nennt bei helo sports Treffpunkt und gemeinsamen Transfer", () => {
    expect(punkt("exkursion-mittelstand")?.hinweis).toMatch(MJ);
    expect(punkt("exkursion-mittelstand")?.hinweis).toMatch(/Gemeinsamer Transfer/);
  });

  it("nennt bei Stadtführung I die Dauer neben dem Treffpunkt", () => {
    expect(punkt("exkursion-stadt")?.hinweis).toMatch(/^Treffpunkt: /);
    expect(punkt("exkursion-stadt")?.hinweis).toMatch(/Dauer: 90 Minuten\./);
  });

  /** 120 Minuten wie im Programmheft vom 14.12.2026 (Rückfrage beim Orga-Team). */
  it("nennt bei Stadtführung II die Dauer neben dem Treffpunkt", () => {
    expect(punkt("exkursion-stadt-2")?.hinweis).toMatch(/^Treffpunkt: /);
    expect(punkt("exkursion-stadt-2")?.hinweis).toMatch(/Dauer: 120 Minuten\./);
  });

  it("nennt beim Hof Riepl-Bauer den Treffpunkt am Mariano-Josephinum", () => {
    expect(punkt("exkursion-landwirtschaft")?.hinweis).toMatch(MJ);
  });

  it("nennt bei Bosch Treffpunkt und gemeinsamen Transfer mit dem ÖPNV", () => {
    expect(punkt("exkursion-bosch")?.hinweis).toMatch(MJ);
    expect(punkt("exkursion-bosch")?.hinweis).toMatch(/Gemeinsamer Transfer mit dem ÖPNV/);
  });

  /** Format wie bei den anderen Exkursionen: Treffpunkt im Hinweis, nicht im Text. */
  it("nennt bei „Glaube, Werte, Europa“ den Treffpunkt im Hinweis", () => {
    expect(punkt("exkursion-dom")?.hinweis).toMatch(/^Treffpunkt: am Domhof\./);
  });

  it("nennt Treffpunkt und Dauer nirgends doppelt im Beschreibungstext", () => {
    const doppelt = [...exkursionen.values()]
      .filter((e) => /Treffpunkt|Dauer:/.test(e.info ?? ""))
      .map((e) => e.id);

    expect(doppelt).toEqual([]);
  });
});

/** Handschriftliche Notizen des Orga-Teams vom 16.12.2026. */
describe("Programm nach den Notizen vom 16.12.2026", () => {
  const punkt = (id: string) => punkte.find((p) => p.id === id);
  const ort = (id: string) => orte.find((o) => o.id === id);

  it("nennt das Get Together sächlich", () => {
    expect(punkt("get-together")?.beschreibung).toMatch(/^Das Get Together am Vorabend /);
  });

  it.each(["exkursion-stadt", "exkursion-stadt-2"])(
    "%s beginnt an der Tourist-Information am Historischen Marktplatz",
    (id) => {
      expect(punkt(id)?.ortId).toBe("tourist-information");
      expect(punkt(id)?.hinweis).toMatch(
        /^Treffpunkt: an der Tourist-Information am Historischen Marktplatz\./,
      );
      expect(punkt(id)?.hinweis).not.toMatch(/Mariano-Josephinum/);
    },
  );

  it("führt die Tourist-Information wieder als Ort mit Adresse", () => {
    expect(ort("tourist-information")).toMatchObject({
      name: "Tourist-Information am Marktplatz",
      adresse: "Rathausstraße 20",
      plz: "31134",
    });
  });

  it("findet das Konzert in der Basilika St. Godehard statt, der Weg führt dorthin", () => {
    expect(ort("basilika-st-godehard")).toMatchObject({
      name: "Basilika St. Godehard",
      adresse: "Godehardsplatz 3",
      plz: "31134",
    });
    expect(punkt("konzert")?.beschreibung).toMatch(/Basilika St\. Godehard/);
    expect(punkt("konzert")?.beschreibung).not.toMatch(/Dom/);
    expect(punkt("transfer-dom")?.titel).toBe("Transfer zu Fuß zur Basilika St. Godehard");
    expect(punkt("transfer-dom")?.beschreibung).not.toMatch(/Dom/);
  });

  it("nennt den Transfer zur Halle39 beim Festabend", () => {
    expect(punkt("festabend")?.hinweis).toMatch(/^Transfer zur Halle39: /);
    expect(punkt("festabend")?.hinweis).toMatch(/Abholort wird noch bekannt gegeben/);
  });

  it("lässt die Zeit zum Umziehen am Samstag ohne Text", () => {
    const umziehen = punkt("zeit-zum-umziehen") as Eintrag & { ohneBeschreibung?: boolean };

    expect(umziehen).toMatchObject({
      titel: "Zeit zum Umziehen",
      beginn: "2027-05-08T17:00",
      ende: "2027-05-08T19:00",
      ohneBeschreibung: true,
    });
    expect(umziehen.beschreibung).toBeUndefined();
  });

  /**
   * George Augustine hat noch nicht zugesagt und erscheint nicht (F14). Die
   * Mitwirkenden stehen so im korrigierten Programmheft vom 16.12.2026.
   */
  it("nennt beim Gottesdienst Marcus Scheiermann und Dirk Gogan", () => {
    expect(punkt("gottesdienst")?.personen).toEqual([
      { name: "Marcus Scheiermann", rolle: "Stadtdechant von Hildesheim" },
      { name: "Dirk Gogan", rolle: "evangelisch" },
    ]);
  });

  /**
   * Programmheft vom 22.12.2026: Der Gottesdienst am Sonntag ist wieder im Dom
   * Mariä Himmelfahrt. Das Konzert am Samstag bleibt in der Basilika St. Godehard.
   */
  it("führt den Gottesdienst und den Weg dorthin zum Dom Mariä Himmelfahrt", () => {
    expect(punkt("gottesdienst")?.ortId).toBe("dom");
    expect(punkt("gottesdienst")?.beschreibung).toMatch(/im Dom Mariä Himmelfahrt/);
    expect(punkt("fussweg-dom-sonntag")?.titel).toBe("Zu Fuß zum Dom Mariä Himmelfahrt");
    expect(punkt("fussweg-dom-sonntag")?.beschreibung).toMatch(/zum Dom Mariä Himmelfahrt/);
  });

  it("nutzt St. Godehard nur noch am Samstag, den Dom bei Exkursion und Gottesdienst", () => {
    const an = (ortId: string) =>
      punkte
        .filter((p) => p.ortId === ortId)
        .map((p) => p.id)
        .sort();

    expect(an("basilika-st-godehard")).toEqual(["konzert"]);
    expect(an("dom")).toEqual(["exkursion-dom", "gottesdienst"]);
    expect(JSON.stringify(punkt("fussweg-dom-sonntag"))).not.toMatch(/Godehard/);
    expect(JSON.stringify(punkt("gottesdienst"))).not.toMatch(/Godehard/);
  });
});

/** Wünsche des Orga-Teams und Programmheft vom 17.12.2026. */
describe("Programm und Tagungsort vom 17.12.2026", () => {
  it("nennt bei der Begrüßung Dr. Matthias Wilkes und Dr. Annette Dorn-Baltes", () => {
    const begruessung = punkte.find((p) => p.id === "begruessung");

    expect(begruessung?.personen).toEqual([
      {
        name: "Dr. Matthias Wilkes",
        rolle: "Vorsitzender der Altstipendiaten der Konrad-Adenauer-Stiftung e. V.",
      },
      { name: "Dr. Annette Dorn-Baltes", rolle: "Vorstand Tagungen und Überregionales" },
    ]);
    expect(begruessung?.beschreibung).toMatch(
      /^Dr\. Matthias Wilkes und Dr\. Annette Dorn-Baltes eröffnen /,
    );
  });

  /** Es gilt allein die Anschrift Domhof 7, ohne Brühl 1–3 und Kreuzstraße 22. */
  it("gibt für den Hauptveranstaltungsort nur die Anschrift Domhof 7 an", () => {
    const ort = orte.find((o) => o.id === "mariano-josephinum");

    expect([ort?.adresse, ort?.plz]).toEqual(["Domhof 7", "31134"]);
    expect(ort?.hinweis).toBe("Hauptveranstaltungsort der Jahrestagung.");
    expect(JSON.stringify(orte)).not.toMatch(/Brühl 1|Kreuzstraße 22/);
  });
});
