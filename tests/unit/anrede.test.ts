import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Anreden schreiben wir gross: Du, Dich, Dir, Dein ... und Ihr, Euch, Euer ...
 * (Wunsch des Orga-Teams vom 29.11.2026). Gesucht wird in allen Quellen, aus
 * denen sichtbarer Text entsteht - auch in Meldungen, die erst ein Skript im
 * Browser setzt ("zu Eurem Programm hinzugefuegt").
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

const ANREDEN = [
  "du",
  "dich",
  "dir",
  "dein",
  "deine",
  "deinem",
  "deinen",
  "deiner",
  "deines",
  "ihr",
  "euch",
  "euer",
  "eure",
  "eurem",
  "euren",
  "eurer",
  "eures",
];

/**
 * "ihr" der dritten Person ist keine Anrede und bleibt klein: "Die
 * Teilnehmenden erklaeren mit der Anmeldung ihr Einverstaendnis".
 */
const DRITTE_PERSON = ["ihr Einverständnis"];

const kleineAnrede = new RegExp(
  `(?<![\\p{L}\\p{N}_])(${ANREDEN.join("|")})(?![\\p{L}\\p{N}_])`,
  "gu",
);

/** Durch Leerzeichen ersetzen, damit Zeilennummern stimmen. */
const leeren = (treffer: string) => treffer.replace(/[^\n]/g, " ");

/** Kommentare sind kein sichtbarer Text ("ihr HTML steht im Antwortkoerper"). */
function ohneKommentare(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, leeren)
    .replace(/\/\*[\s\S]*?\*\//g, leeren)
    .replace(
      /(^|\s)\/\/.*$/gm,
      (treffer, davor: string) => davor + leeren(treffer.slice(davor.length)),
    );
}

function dateien(verzeichnis: string): string[] {
  return readdirSync(join(wurzel, verzeichnis), { recursive: true, encoding: "utf8" })
    .filter((datei) => ENDUNGEN.some((endung) => datei.endsWith(endung)))
    .map((datei) => join(wurzel, verzeichnis, datei));
}

function kleineAnreden(pfad: string): string[] {
  let text = ohneKommentare(readFileSync(pfad, "utf8"));
  for (const ausnahme of DRITTE_PERSON) text = text.replaceAll(ausnahme, leeren);

  return text
    .split("\n")
    .flatMap((zeile, index) =>
      [...zeile.matchAll(kleineAnrede)].map(
        (treffer) => `${relative(wurzel, pfad)}:${index + 1}: „${treffer[0]}“ in „${zeile.trim()}“`,
      ),
    );
}

describe("Anrede", () => {
  it("findet Textquellen", () => {
    expect(QUELLEN.flatMap(dateien).length).toBeGreaterThan(30);
  });

  it("schreibt Du und Ihr in allen Texten groß", () => {
    expect(QUELLEN.flatMap(dateien).flatMap(kleineAnreden)).toEqual([]);
  });

  it("erkennt eine kleine Anrede, aber nicht das ihr der dritten Person", () => {
    const probe = (text: string) =>
      [...ohneKommentare(text).replaceAll(DRITTE_PERSON[0]!, leeren).matchAll(kleineAnrede)].map(
        (treffer) => treffer[0],
      );

    expect(probe("Hier findet ihr alles, was euch hilft.")).toEqual(["ihr", "euch"]);
    expect(probe("Hier findet Ihr alles, was Euch hilft.")).toEqual([]);
    expect(probe("Die Teilnehmenden erklären ihr Einverständnis.")).toEqual([]);
    expect(probe("Südufer, Durchgang, ihre Unterlagen")).toEqual([]);
    expect(probe("// ihr Kommentar\nconst a = 1; /* euch */ <!-- du -->")).toEqual([]);
    // "//" in einer Adresse beginnt keinen Kommentar.
    expect(probe('<a href="https://example.org">Hier findet ihr</a>')).toEqual(["ihr"]);
  });
});
