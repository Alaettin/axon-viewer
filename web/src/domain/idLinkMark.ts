/**
 * Zeichenanweisungen für einen QR-Code im Rahmen des Identification Link (IEC 61406).
 *
 * Der Rahmen umschließt den Code, die Ecke unten rechts ist abgeschrägt. Dort sitzt kein
 * Suchmuster des QR-Codes, daher stört die Abschrägung das Lesen nicht. Bei einem einzelnen
 * Exemplar (assetKind `Instance`) ist die abgeschrägte Ecke gefüllt, bei einem Typ (`Type`)
 * bleibt sie leer. Andere assetKind-Werte (Role, NotApplicable, fehlend) werden wie ein
 * Exemplar gezeichnet, weil der Viewer immer ein konkretes Asset zeigt.
 *
 * Die genauen Maße stehen im kostenpflichtigen Normtext (IEC 61406-1, 2D-10, und
 * IEC 61406-2, Bild 1). Die Proportionen hier sind angenähert: Ruhezone 2 Module,
 * Rahmen 1 Modul, Schenkel der Abschrägung 4 Module.
 */

export interface ModuleMatrix {
  size: number;
  /** true für ein dunkles Modul */
  get(row: number, col: number): boolean | number;
}

export interface IdLinkMarkParts {
  /** Kantenlänge in Moduleinheiten, für die viewBox */
  units: number;
  /** dunkle Module als ein Pfad, je Zeile zu Läufen zusammengefasst */
  modulesPath: string;
  /** Rahmen mit abgeschrägter Ecke, zu füllen mit fill-rule="evenodd" */
  framePath: string;
  /** gefüllte Ecke, nur bei einem Exemplar */
  cornerPath: string | null;
  /** Zahl der dunklen Module, für Prüfungen */
  dark: number;
}

export const QUIET = 2;
export const FRAME = 1;
export const BEVEL = 4;

export function isFilledCorner(assetKind: string | undefined): boolean {
  return assetKind !== 'Type';
}

const r = (n: number) => Math.round(n * 1000) / 1000;

export function idLinkMarkParts(matrix: ModuleMatrix, assetKind: string | undefined): IdLinkMarkParts {
  const n = matrix.size;
  const off = FRAME + QUIET;
  const U = n + 2 * off;

  let modulesPath = '';
  let dark = 0;
  for (let row = 0; row < n; row++) {
    let col = 0;
    while (col < n) {
      if (!matrix.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < n && matrix.get(row, col)) col++;
      const len = col - start;
      dark += len;
      modulesPath += `M${start + off} ${row + off}h${len}v1h${-len}z`;
    }
  }

  // Innenkante der Abschrägung liegt um die Rahmenbreite senkrecht versetzt.
  const inset = BEVEL + FRAME * (Math.SQRT2 - 1);
  const outer = `M0 0H${U}V${U - BEVEL}L${U - BEVEL} ${U}H0Z`;
  const inner = `M${FRAME} ${FRAME}V${U - FRAME}H${r(U - inset)}L${U - FRAME} ${r(U - inset)}V${FRAME}Z`;
  const cornerPath = isFilledCorner(assetKind) ? `M${U} ${U - BEVEL}V${U}H${U - BEVEL}Z` : null;

  return { units: U, modulesPath, framePath: outer + inner, cornerPath, dark };
}
