import { readFileSync } from "node:fs";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { SEITENBEREICHE } from "../../src/daten/bereiche.ts";
import { erwarteKeinSeitenScroll } from "./hilfen.ts";

/** Kontakte aus den Inhaltsdaten - die Erwartung folgt dem, was dort freigegeben ist. */
const KONTAKTE = JSON.parse(
  readFileSync(new URL("../../src/content/kontakte.json", import.meta.url), "utf8"),
) as { name: string; telefon?: string; email?: string }[];

/**
 * Der Fehler, den diese Tests verhindern sollen: Acht Kacheln der Startseite
 * fuehrten ins Leere. Geprueft wird deshalb JEDE Kachel, nicht eine Auswahl.
 */

test.describe("alle Bereiche sind erreichbar", () => {
  for (const bereich of SEITENBEREICHE) {
    test(`${bereich.titel} öffnet sich von der Startseite aus`, async ({ page }) => {
      await page.goto("/");
      // Nur im Inhalt: Das Logo in der Kopfleiste heisst "Jahrestagung 2027 Hildesheim".
      await page
        .getByRole("main")
        .getByRole("link", { name: new RegExp(bereich.titel, "i") })
        .click();

      await expect(page).toHaveURL(new RegExp(`/${bereich.slug}/?$`));
      // Jede Seite hat genau eine Hauptüberschrift.
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }
});

test.describe("Zurück zur Übersicht", () => {
  for (const bereich of SEITENBEREICHE) {
    test(`${bereich.titel} hat einen Weg zurück`, async ({ page }) => {
      await page.goto(`/${bereich.slug}`);

      const zurueck = page.getByRole("link", { name: "Übersicht" });
      await expect(zurueck).toBeVisible();

      await zurueck.click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "Altstipendiatentagung 2027",
      );
    });
  }

  /**
   * Auf der Startseite waere ein Zurueck-Knopf sinnlos - er fuehrte auf die
   * Seite, auf der man schon steht.
   */
  test("die Startseite zeigt keinen Zurück-Knopf", async ({ page }) => {
    await page.goto("/");
    // exact: Die Kachel "Orte & Anfahrt" nennt eine "Übersichtskarte".
    await expect(page.getByRole("link", { name: "Übersicht", exact: true })).toHaveCount(0);
  });

  /**
   * Der Weg zurueck ist ein echter Link, kein history.back(): Wer die Seite
   * ueber einen geteilten Link geoeffnet hat, hat keine Vorgeschichte.
   */
  test("funktioniert auch ohne Vorgeschichte", async ({ page }) => {
    await page.goto("/unterbringung");
    await page.getByRole("link", { name: "Übersicht" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Altstipendiatentagung");
  });
});

test.describe("Inhalte aus dem ursprünglichen Entwurf", () => {
  test("Unterbringung zeigt Kontingente, Stichwort, Preise und Kontaktdaten zur Buchung", async ({
    page,
  }) => {
    await page.goto("/unterbringung");

    await expect(page.getByRole("heading", { level: 3 })).toHaveText([
      "B&B Hotel Hildesheim",
      "HeyLou Hotel Hildesheim",
      "Schlafladen Hildesheim",
      "Hotel Bürgermeisterkapelle Hildesheim",
      "Van der Valk Hotel Hildesheim",
    ]);
    await expect(
      page.getByText("„Abrufkontingent, Stichwort: Konrad-Adenauer-Stiftung“").first(),
    ).toBeVisible();
    await expect(page.getByText("77,68 € / Nacht")).toBeVisible();
    // Kein Abrufkontingent beim Van der Valk (Notiz vom 16.12.2026).
    await expect(
      page.getByRole("heading", { level: 2, name: "Weitere Übernachtungsempfehlungen" }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Zimmerkontingent Van der Valk Hotel Hildesheim" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("group", { name: "Zimmerkontingent Schlafladen Hildesheim" }),
    ).toBeVisible();
    // Für Teilnehmende ohne Belang: keine reservierten Zimmerzahlen, kein Verfallsdatum.
    await expect(page.getByRole("columnheader", { name: "Reserviert" })).toHaveCount(0);
    await expect(page.getByText(/verfällt/)).toHaveCount(0);
    // Gebucht wird per E-Mail oder Telefon, nicht über die Website (22.12.2026).
    await expect(page.getByRole("link", { name: /^Buchen/ })).toHaveCount(0);
    await expect(page.getByText(/^Buchung per E-Mail oder telefonisch/)).toHaveCount(4);
    // \s*: Chromium setzt vor die absolut positionierte .nur-vorlesen-Spanne
    // ein Leerzeichen in den Linknamen.
    await expect(
      page.getByRole("link", { name: /Website des Hotels\s*:\s*Schlafladen Hildesheim/ }),
    ).toHaveAttribute("href", "https://schlafladen.de/");
  });

  /** Auch das Van der Valk ohne Kontingent behält sein Foto (Wunsch vom 16.12.2026). */
  test("Unterbringung zeigt zu jedem Hotel ein Bild", async ({ page }) => {
    await page.goto("/unterbringung");

    for (const hotel of [
      "B&B Hotel",
      "HeyLou",
      "Schlafladen",
      "Bürgermeisterkapelle",
      "Van der Valk",
    ]) {
      await expect(page.getByRole("img", { name: new RegExp(hotel) })).toHaveCount(1);
    }
  });

  /**
   * Die Anmeldung laeuft ueber Microsoft Forms (ADR-0011). Geprueft wird der
   * Verweis, nicht das Formular selbst: Ein Test, der bei Microsoft anklopft,
   * haengt an deren Erreichbarkeit und erzeugt dort Aufrufe.
   */
  /** Die Datenschutzerklärung des Vereins gilt für das Formular und steht direkt daneben. */
  test("Anmeldung bietet die Datenschutzerklärung als PDF an", async ({ page, request }) => {
    await page.goto("/anmeldung");

    const link = page.getByRole("link", { name: "Datenschutzerklärung zur Anmeldung (PDF)" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      "download",
      "Datenschutzerklaerung-Anmeldung-Jahrestagung-2027.pdf",
    );
    const antwort = await request.get((await link.getAttribute("href")) ?? "");
    expect(antwort.ok()).toBe(true);
    expect(antwort.headers()["content-type"]).toContain("application/pdf");
  });

  test("Anmeldung zeigt die Teilnahmeoptionen und verlinkt das Formular", async ({ page }) => {
    await page.goto("/anmeldung");

    const formular = page.getByRole("link", { name: /Zum Anmeldeformular/ });
    await expect(formular).toHaveAttribute(
      "href",
      "https://forms.cloud.microsoft/pages/responsepage.aspx?id=zEenvU1aF0Kvp3sgiHQ_Ty2lBH7djVxCg-U9hGfwvOZUMUxISzhTTVRBSFU4SkNJV1U2VFRSSDNLWC4u&route=shorturl",
    );
    await expect(formular).toHaveAttribute("target", "_blank");

    const tabelle = page.getByRole("table", { name: "Teilnahmeoptionen" });
    await expect(
      tabelle.getByRole("columnheader", { name: "Mitglied", exact: true }),
    ).toBeVisible();
    await expect(tabelle.getByRole("columnheader", { name: "Nicht-Mitglied" })).toBeVisible();
    for (const option of [
      "Ganze Tagung",
      "Tagung ohne Festabend",
      "Stipendiaten | Stipendiatenbeirat",
      "Chor und Orchester",
    ]) {
      await expect(tabelle.getByText(option).first()).toBeVisible();
    }
  });

  test("Exkursionen stellt alle elf Angebote mit Übersicht vor", async ({ page }) => {
    await page.goto("/exkursionen");

    const uebersicht = page.getByRole("navigation", { name: "Übersicht der Exkursionen" });
    await expect(uebersicht.getByRole("link")).toHaveCount(11);
    await expect(page.getByRole("article")).toHaveCount(11);
    await expect(uebersicht.getByRole("link", { name: /Niedersächsischen Landtag/ })).toBeVisible();

    await uebersicht.getByRole("link", { name: /Willi Hennies/ }).click();
    const hennies = page.getByRole("article").filter({ hasText: "Willi Hennies" });
    await expect(hennies).toBeInViewport();
    await expect(hennies.getByText(/^Was für die einen Abfall ist/)).toBeVisible();
    await expect(
      page.getByText(/Exkursionswünsche gibst Du während der Anmeldung an/),
    ).toBeVisible();
  });

  /**
   * Hannover-Exkursionen starten am Tagungsort (Programmheft vom 28.11.2026),
   * die Stadtführungen seit 16.12.2026 an der Tourist-Information.
   */
  test("Exkursionen nennen die Treffpunkte", async ({ page }) => {
    await page.goto("/exkursionen");

    const stadtfuehrung = page.getByRole("article").filter({ hasText: "Stadtführung I:" });
    await expect(
      stadtfuehrung.getByText(
        /^Treffpunkt: an der Tourist-Information am Historischen Marktplatz\./,
      ),
    ).toBeVisible();

    const ndr = page.getByRole("article").filter({ hasText: "beim NDR" });
    await expect(
      ndr.getByText(/ÖPNV nach Hannover; die Exkursion endet in Hannover/),
    ).toBeVisible();
    await expect(ndr.getByText(/um Hannover zu entdecken/)).toBeVisible();
  });

  test("Essen & Trinken nennt die Empfehlungen mit Kartenlinks", async ({ page }) => {
    await page.goto("/essen-trinken");

    for (const lokal of ["Schlegel's Weinstube", "Sorgenfrei.BAR", "Villa Café", "Mr. Lecker"]) {
      await expect(page.getByText(lokal).first()).toBeVisible();
    }
    await expect(page.getByRole("link", { name: /Google Maps/ })).toHaveCount(18);
  });

  /**
   * Regression 13.12.2026: Mit dem neuen Link "Anrufen" las der Screenreader
   * beim Google-Maps-Link die Telefonnummer vor statt "öffnet in neuem Tab".
   */
  test("Kartenlinks kündigen den neuen Tab an, nicht die Telefonnummer", async ({ page }) => {
    await page.goto("/essen-trinken");

    const karten = page.getByRole("link", { name: /Google Maps/ });
    await expect(karten.first()).toBeVisible();
    for (const link of await karten.all()) {
      await expect(link).toHaveAccessibleName(/– öffnet in neuem Tab$/);
    }
  });

  test("Hildesheim führt die Restaurants nicht mehr doppelt", async ({ page }) => {
    await page.goto("/hildesheim");

    await expect(page.getByText("Zur Scharfen Ecke")).toHaveCount(0);
  });

  test("Die Fußzeile nennt nur den Verein", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText(/im Aufbau/)).toHaveCount(0);
  });

  test("Kontakt zeigt das Orga-Team in der festgelegten Reihenfolge", async ({ page }) => {
    await page.goto("/kontakt");

    const namen = page.locator(".personen").first().locator("h3");
    await expect(namen).toHaveCount(8);
    await expect(namen.nth(0)).toHaveText("Konstantin Gerbrich");
    await expect(namen.nth(1)).toHaveText("Torben Burdorf");
    await expect(namen.nth(7)).toHaveText("Ferdinand Meißner");
  });

  /** Die Geschäftsstelle gehört nicht zum Orga-Team und steht deshalb für sich. */
  test("Kontakt nennt die Geschäftsstelle mit Telefon und E-Mail", async ({ page }) => {
    await page.goto("/kontakt");

    await expect(page.getByRole("heading", { level: 2, name: "Geschäftsstelle" })).toBeVisible();
    const gergej = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Sergej Gergej" }) });
    await expect(gergej).toContainText("Leiter der Geschäftsstelle");
    await expect(gergej.getByRole("link", { name: "s.gergej@altstipendiaten.de" })).toHaveAttribute(
      "href",
      "mailto:s.gergej@altstipendiaten.de",
    );
    await expect(gergej.getByRole("link", { name: "030 23000-322" })).toHaveAttribute(
      "href",
      "tel:+493023000322",
    );
  });

  /** Wunsch vom 13.12.2026: ganz unten, mit Bild und Funktion, ohne Kontaktdaten. */
  test("Kontakt nennt ganz unten den Vorstand ohne Kontaktdaten", async ({ page }) => {
    await page.goto("/kontakt");

    await expect(page.getByRole("heading", { level: 2, name: "Vorstand" })).toBeVisible();
    await expect(page.locator(".personen h3").last()).toHaveText("Dr. Annette Dorn-Baltes");
    const dornBaltes = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Dr. Annette Dorn-Baltes" }) });
    await expect(dornBaltes).toContainText("Vorstand Tagungen und Überregionales");
    await expect(
      dornBaltes.getByRole("img", { name: "Porträt von Dr. Annette Dorn-Baltes" }),
    ).toBeVisible();
    await expect(dornBaltes.getByRole("link")).toHaveCount(0);
  });

  /** Der Hinweis ist Teil der Anmeldung - er steht dort und bei den Fotos. */
  for (const pfad of ["/anmeldung", "/fotos"]) {
    test(`${pfad} weist darauf hin, dass fotografiert wird`, async ({ page }) => {
      await page.goto(pfad);

      await expect(page.getByText(/Die Veranstaltung wird fotografisch begleitet\./)).toBeVisible();
    });
  }

  test("Kontakt verlinkt hinterlegte Telefonnummern und E-Mail-Adressen", async ({ page }) => {
    await page.goto("/kontakt");

    await expect(page.getByRole("link", { name: "+49 1515 6675547" })).toBeVisible();
    await expect(page.getByRole("link", { name: "t.burdorf@altstipendiaten.de" })).toBeVisible();
  });

  /**
   * Der Verweis auf die FAQ steht bewusst VOR den Ansprechpersonen: Jede Frage,
   * die gar nicht erst gestellt wird, entlastet ein ehrenamtliches Team.
   */
  test("Kontakt nennt die FAQ vor den Ansprechpersonen", async ({ page }) => {
    await page.goto("/kontakt");

    const faqHinweis = await page.locator(".zuerst").boundingBox();
    const erstePerson = await page.locator(".personen > li").first().boundingBox();

    expect(faqHinweis!.y).toBeLessThan(erstePerson!.y);
  });

  /** Seit 13.12.2026 liegt für das ganze Orga-Team ein Porträt vor. */
  test("Kontakt zeigt die hinterlegten Porträts", async ({ page }) => {
    await page.goto("/kontakt");

    for (const name of [
      "Konstantin Gerbrich",
      "Torben Burdorf",
      "Pia Gerbrich",
      "Johanna Mahler",
      "Marvin Pawelczyk",
      "Brit Fillies",
      "Sven Lüdiger",
      "Ferdinand Meißner",
      "Sergej Gergej",
    ]) {
      await expect(page.getByRole("img", { name: `Porträt von ${name}` })).toBeVisible();
    }
  });

  /**
   * Telefon und E-Mail stehen genau bei den Personen, die sie freigegeben
   * haben. Bei allen anderen steht nichts - kein "noch nicht hinterlegt", das
   * auf etwas warten ließe, das nicht kommt. Wer freigegeben hat, steht in
   * kontakte.json; Platzhalter in eckigen Klammern gelten als nicht hinterlegt.
   * (Seit 13.12.2026 hat z. B. auch Johanna Mahler ihre Daten eingetragen.)
   */
  test("Kontakt verlinkt Telefon und E-Mail genau dort, wo sie hinterlegt sind", async ({
    page,
  }) => {
    await page.goto("/kontakt");

    const hinterlegt = (wert?: string) => wert !== undefined && !wert.startsWith("[");
    const person = (name: string) =>
      page.getByRole("listitem").filter({ has: page.getByRole("heading", { name }) });
    const mitDaten = KONTAKTE.filter((k) => hinterlegt(k.telefon) || hinterlegt(k.email));
    // Ohne diese Grenze prüfte der Test bei leeren Daten nichts mehr.
    expect(mitDaten.length).toBeGreaterThanOrEqual(3);

    for (const { name, telefon, email } of KONTAKTE) {
      const links = person(name).getByRole("link");
      await expect(links.and(page.locator('[href^="tel:"]')), name).toHaveCount(
        hinterlegt(telefon) ? 1 : 0,
      );
      await expect(links.and(page.locator('[href^="mailto:"]')), name).toHaveCount(
        hinterlegt(email) ? 1 : 0,
      );
    }
  });

  test("Kontakt zeigt den Tagungsort", async ({ page }) => {
    await page.goto("/kontakt");

    await expect(page.getByRole("heading", { name: "Tagungsort" })).toBeVisible();
    await expect(page.getByText("Mariano-Josephinum").first()).toBeVisible();
  });

  test("FAQ beginnt mit der Anleitung für den Startbildschirm", async ({ page }) => {
    await page.goto("/faq");

    const fragen = page.locator("summary");
    await expect(fragen.nth(0)).toContainText("Startbildschirm? (Android)");
    await expect(fragen.nth(1)).toContainText("Home-Bildschirm? (iPhone, iPad)");
  });

  test("FAQ verlinkt Anmeldeformular und Orga-Team", async ({ page }) => {
    await page.goto("/faq");

    await page.getByText("Wie melde ich mich an?").click();
    await expect(page.getByRole("link", { name: /Zum Anmeldeformular/ })).toHaveAttribute(
      "href",
      "https://forms.cloud.microsoft/pages/responsepage.aspx?id=zEenvU1aF0Kvp3sgiHQ_Ty2lBH7djVxCg-U9hGfwvOZUMUxISzhTTVRBSFU4SkNJV1U2VFRSSDNLWC4u&route=shorturl",
    );

    await page.getByText("An wen wende ich mich bei kurzfristigen Fragen vor Ort?").click();
    await expect(page.getByRole("link", { name: /Orga-Team/ }).first()).toHaveAttribute(
      "href",
      "/kontakt",
    );
  });

  test("FAQ lässt sich ohne JavaScript auf- und zuklappen", async ({ page }) => {
    await page.goto("/faq");

    const frage = page.getByRole("group").filter({ hasText: "Wie melde ich mich an?" });
    await expect(frage).not.toHaveAttribute("open", "");

    await page.getByText("Wie melde ich mich an?").click();
    await expect(frage).toHaveAttribute("open", "");
  });

  test("Hildesheim zeigt alle Abschnitte in fester Reihenfolge", async ({ page }) => {
    await page.goto("/hildesheim");

    const ueberschriften = page.getByRole("heading", { level: 2 });
    await expect(ueberschriften.nth(0)).toContainText("Eine Stadt mit mehr als 1.200 Jahren");
    await expect(ueberschriften.nth(1)).toContainText("Zerstörung und Wiederaufbau");
    await expect(ueberschriften.nth(2)).toContainText("UNESCO-Welterbe");
    await expect(ueberschriften.nth(3)).toContainText("Hildesheim heute");
    await expect(ueberschriften.nth(4)).toContainText("hiApp");
    await expect(ueberschriften.nth(5)).toContainText("Lauschtour");
    await expect(page.getByRole("heading", { level: 2, name: /Essen & Trinken/ })).toHaveCount(0);
  });

  test("Hildesheim zeigt die Eckdaten als Wert-Erklärung-Paare", async ({ page }) => {
    await page.goto("/hildesheim");

    await expect(page.locator(".zahlen dt")).toHaveCount(9);
    await expect(page.getByText("104.712", { exact: true })).toBeVisible();
    await expect(page.getByText("92,19 km²")).toBeVisible();
  });

  test("Hildesheim verlinkt die weiterführenden Quellen", async ({ page }) => {
    await page.goto("/hildesheim");

    const links = page.locator(".links a");
    await expect(links).toHaveCount(4);
    // Verweise auf die Stadt und die UNESCO, ohne Nachverfolgungsparameter.
    for (const ziel of await links.evaluateAll((a) => a.map((e) => e.getAttribute("href")))) {
      expect(ziel).not.toContain("utm_source");
    }
  });

  test("Hildesheim nennt Geschichte und Wahrzeichen aus der Vorlage", async ({ page }) => {
    await page.goto("/hildesheim");

    await expect(page.getByText(/Tausendjährige Rosenstock/)).toBeVisible();
    await expect(page.getByText("Marktplatz mit Knochenhauer-Amtshaus")).toBeVisible();
    await expect(page.getByText(/22. März 1945/)).toBeVisible();
  });

  /** Die Empfehlungen stehen seit dem 28.11.2026 auf einer eigenen Seite. */
  test("Essen & Trinken listet die Lokale mit Weiterleitung an Karten-Apps", async ({ page }) => {
    await page.goto("/essen-trinken");

    const lokale = page.locator(".lokale > li");
    await expect(lokale).toHaveCount(18);
    await expect(lokale.first().getByRole("link", { name: /Google Maps/ })).toBeVisible();
    await expect(lokale.first().getByRole("link", { name: /Apple Karten/ })).toBeVisible();
  });

  /** Die Lokale stehen nach Art gruppiert; Telefon und Website sind verlinkt. */
  test("Essen & Trinken gruppiert die Lokale und zeigt Anruf- und Website-Link", async ({
    page,
  }) => {
    await page.goto("/essen-trinken");

    const gruppen = page.getByRole("heading", { level: 2 });
    await expect(gruppen).toHaveText(["Restaurants", "Bars", "Cafés", "Für den schnellen Hunger"]);

    const weinstube = page.locator(".lokale > li", { hasText: "Schlegel's Weinstube" });
    await expect(weinstube.getByText(/fachwerkhaus/i)).toBeVisible();
    await expect(weinstube.getByRole("link", { name: /Anrufen/ })).toHaveAttribute(
      "href",
      "tel:+49512133133",
    );
    await expect(weinstube.getByRole("link", { name: /Website/ })).toHaveAttribute(
      "href",
      /schlegels-weinstuben\.de/,
    );
  });

  /** Reihenfolge wie im Programmheft 2027: zuerst das Orga-Team, dann die Grußworte. */
  test("Begrüßung zeigt erst das Orga-Team, dann drei Grußworte", async ({ page }) => {
    await page.goto("/begruessung");

    const namen = page.getByRole("heading", { level: 2 });
    await expect(namen).toHaveCount(4);
    await expect(namen.nth(0)).toContainText("Vom Organisationsteam");
    await expect(namen.nth(1)).toContainText("Matthias Wilkes");
    await expect(namen.nth(2)).toContainText("Annegret Kramp-Karrenbauer");
    await expect(namen.nth(3)).toContainText("Ingo Meyer");
    await expect(page.getByText(/führt die Jahrestagung 2027 nach Hildesheim/)).toBeVisible();
  });

  const grusswortVon = (page: Page, name: string) =>
    page.getByRole("article").filter({ has: page.getByRole("heading", { name }) });

  /** Seit 13.12.2026 liegt der Wortlaut vor; vorher stand dort "folgt in Kürze". */
  test("Begrüßung zeigt das Grußwort von Annegret Kramp-Karrenbauer", async ({ page }) => {
    await page.goto("/begruessung");

    const grusswort = grusswortVon(page, "Annegret Kramp-Karrenbauer");
    await expect(grusswort).toContainText("Bundesministerin a. D.");
    await expect(grusswort).toContainText(
      "Ihre Jahrestagung führt Sie in diesem Jahr nach Hildesheim.",
    );
    await expect(page.getByText(/folgt in Kürze|Lorem ipsum|Beispieltext/)).toHaveCount(0);
  });

  /** Urhebervermerk unter jedem Porträt; ein Platzhalter ("[...]") erscheint nie. */
  test("Begrüßung nennt die Bildnachweise", async ({ page }) => {
    await page.goto("/begruessung");

    await expect(grusswortVon(page, "Annegret Kramp-Karrenbauer")).toContainText(
      "Bild: © Tobias Koch",
    );
    await expect(grusswortVon(page, "Dr. Matthias Wilkes")).toContainText(
      "Bild: © Altstipendiaten der Konrad-Adenauer-Stiftung e. V.",
    );
    await expect(grusswortVon(page, "Dr. Ingo Meyer")).toContainText("Bild: © Stadt Hildesheim");
    await expect(page.getByText(/^Bild: © \[/)).toHaveCount(0);
  });

  /** Das Orga-Team steht ohne Bild, die drei Grußworte mit Porträt. */
  test("Begrüßung zeigt die Porträts der drei Gastredner", async ({ page }) => {
    await page.goto("/begruessung");

    for (const name of ["Dr. Matthias Wilkes", "Annegret Kramp-Karrenbauer", "Dr. Ingo Meyer"]) {
      await expect(page.getByRole("img", { name: `Porträt von ${name}` })).toBeVisible();
    }
  });

  /**
   * Solange kein Album verknuepft ist, darf dort kein Knopf stehen, der ins
   * Leere fuehrt - dieselbe Regel wie bei den Bedienelementen im Programm.
   */
  test("Fotos bietet keinen Link ins Leere", async ({ page }) => {
    await page.goto("/fotos");

    await expect(page.getByRole("link", { name: /Fotos ansehen/ })).toHaveCount(0);
    await expect(page.getByText(/Passwort/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Vor dem Hochladen/ })).toHaveCount(0);
  });
});

/**
 * Hinweise an das Orga-Team ("Platzhalter", "Beispieltext", "noch nicht
 * abgestimmt") gehören nicht in die veröffentlichte App. Was noch fehlt, steht
 * im Backlog, nicht auf der Seite.
 */
test.describe("keine Entwurfshinweise", () => {
  const ENTWURF =
    /Platzhalter|Beispieltext|noch nicht abgestimmt|noch nicht hinterlegt|Zuständigkeit noch offen|Das Orga-Team hinterlegt|nicht vom Orga-Team geprüft|vom Vorstand vor der Veröffentlichung zu prüfen/;

  for (const pfad of [...SEITENBEREICHE.map((bereich) => `/${bereich.slug}`), "/datenschutz"]) {
    test(`${pfad} zeigt keine Entwurfshinweise`, async ({ page }) => {
      await page.goto(pfad);

      await expect(page.getByText(ENTWURF)).toHaveCount(0);
    });
  }
});

test.describe("Barrierefreiheit aller Bereiche", () => {
  for (const bereich of SEITENBEREICHE) {
    for (const darstellung of ["hell", "dunkel"] as const) {
      test(`${bereich.titel} ist in der ${darstellung}en Darstellung frei von axe-Befunden`, async ({
        page,
      }) => {
        await page.goto(`/${bereich.slug}`);
        await page.evaluate((wert) => {
          document.documentElement.dataset.theme = wert;
        }, darstellung);

        const ergebnis = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();

        expect(ergebnis.violations).toEqual([]);
      });
    }
  }
});

test.describe("schmale Geräte", () => {
  for (const bereich of SEITENBEREICHE) {
    test(`${bereich.titel} läuft ab 320px ohne horizontales Scrollen`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`/${bereich.slug}`);

      await erwarteKeinSeitenScroll(page);
    });
  }
});

test.describe("Pflichtangaben", () => {
  /* Von einer Unterseite aus, nicht nur von der Startseite: Die Angaben muessen
     ueberall erreichbar sein. */
  for (const titel of ["Impressum", "Datenschutzerklärung"]) {
    test(`${titel} ist aus der Fußzeile erreichbar`, async ({ page }) => {
      await page.goto("/programm");
      await page
        .getByRole("navigation", { name: "Rechtliches" })
        .getByRole("link", { name: titel })
        .click();

      await expect(page.getByRole("heading", { level: 1, name: titel })).toBeVisible();
    });
  }
});
