/** The #anchor for a chart on /size-guide: "Șèdá Dart Cargos" → "seda-dart-cargos".
 * Shared by the page that renders the chart and the product page that links to it. */
export function chartAnchor(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
