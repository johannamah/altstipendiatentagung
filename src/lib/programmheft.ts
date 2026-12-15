/**
 * Das Programmheft als PDF - sobald eine veroeffentlichungsreife Fassung unter
 * src/dokumente/programmheft-2027.pdf liegt. Bis dahin gibt es weder die Links
 * (Programm, Anmeldung) noch die FAQ-Antwort dazu: kein Verweis ins Leere.
 *
 * Seit 28.11.2026 liegt dort das Programmheft, auf Wunsch des Orga-Teams schon
 * vor der Endfassung; aktuell die Fassung vom 15.12.2026. Die privaten
 * Mobilnummern der beiden Gaestebegleiterinnen sind daraus entfernt (echte
 * Schwaerzung, nicht nur ueberdeckt) - das Repository ist oeffentlich. Bei
 * jeder neuen Fassung aus src/assets/programm/ ist das zu wiederholen.
 */
const dateien = import.meta.glob<string>("../dokumente/programmheft-2027.pdf", {
  // no-inline: auch eine kleine Datei bleibt eine eigene Datei, nie eine data:-Adresse.
  query: "?url&no-inline",
  import: "default",
  eager: true,
});

export const PROGRAMMHEFT_URL: string | undefined = Object.values(dateien)[0];

/** Dateiname beim Herunterladen - lesbar statt des Hashes aus dem Build. */
export const PROGRAMMHEFT_DATEINAME = "Programmheft-Jahrestagung-2027.pdf";
