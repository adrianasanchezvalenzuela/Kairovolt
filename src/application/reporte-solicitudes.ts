/** PDF del reporte comercial (KairóVolt · IDC). Se genera en el navegador con los datos ya cargados; no envía nada. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { SeccionReporte } from './solicitudes-vista';

const NAVY = rgb(0.063, 0.169, 0.251), TEAL = rgb(0.09, 0.42, 0.44), AMBAR = rgb(0.95, 0.74, 0.33), SUAVE = rgb(0.32, 0.4, 0.47), LINEA = rgb(0.87, 0.906, 0.92), BLANCO = rgb(1, 1, 1);
const ANCHO = 595, ALTO = 842, MARGEN = 48;

export interface DatosReporte { periodo: string; generado: string; demostracion: boolean; destacados: [string, string][]; secciones: SeccionReporte[] }

/** Las fuentes estándar del PDF solo cubren WinAnsi: lo demás se sustituye para no romper la descarga. */
export const aWinAnsi = (t: string): string => t.replace(/→/g, '->').replace(/\s+/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF•–—‘’“”…]/gu, '?');

function partir(texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] {
  const lineas: string[] = [];
  let actual = '';
  for (let palabra of aWinAnsi(texto).split(' ')) {
    while (fuente.widthOfTextAtSize(palabra, tamano) > ancho) { // palabra más larga que la línea
      let n = palabra.length - 1;
      while (n > 1 && fuente.widthOfTextAtSize(palabra.slice(0, n), tamano) > ancho) n--;
      if (actual) { lineas.push(actual); actual = ''; }
      lineas.push(palabra.slice(0, n)); palabra = palabra.slice(n);
    }
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(prueba, tamano) > ancho) { lineas.push(actual); actual = palabra; } else actual = prueba;
  }
  if (actual) lineas.push(actual);
  return lineas;
}

export async function pdfReporteSolicitudes(d: DatosReporte): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Reporte de solicitudes comerciales · KairóVolt');
  pdf.setAuthor('IDC Sistemas Eléctricos');
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let p: PDFPage = pdf.addPage([ANCHO, ALTO]);
  let y = ALTO;
  const texto = (t: string, x: number, yy: number, tamano = 10, fuente = sans, color = NAVY) => p.drawText(aWinAnsi(t), { x, y: yy, size: tamano, font: fuente, color });

  p.drawRectangle({ x: 0, y: ALTO - 112, width: ANCHO, height: 112, color: NAVY });
  p.drawRectangle({ x: 0, y: ALTO - 116, width: ANCHO, height: 4, color: AMBAR });
  texto('KairóVolt', MARGEN, ALTO - 48, 22, bold, BLANCO);
  texto('IDC Sistemas Eléctricos · Hermosillo, Sonora', MARGEN, ALTO - 66, 10, sans, BLANCO);
  texto('Reporte de solicitudes comerciales', MARGEN, ALTO - 94, 13, bold, AMBAR);
  y = ALTO - 142;
  texto(d.periodo, MARGEN, y, 10, bold);
  texto(`Generado el ${d.generado}`, MARGEN, y - 15, 9, sans, SUAVE);
  if (d.demostracion) texto('DEMOSTRACIÓN · datos ficticios', ANCHO - MARGEN - 160, y, 9, bold, TEAL);
  y -= 82;

  const hueco = 8, n = d.destacados.length || 1;
  const w = (ANCHO - MARGEN * 2 - hueco * (n - 1)) / n;
  d.destacados.forEach(([etiqueta, valor], i) => {
    const x = MARGEN + i * (w + hueco);
    p.drawRectangle({ x, y, width: w, height: 50, color: rgb(0.914, 0.937, 0.949) });
    texto(valor, x + 10, y + 26, valor.length > 12 ? 10 : 17, bold);
    partir(etiqueta, sans, 8, w - 16).slice(0, 2).forEach((l, k) => texto(l, x + 10, y + 14 - k * 9, 8, sans, SUAVE));
  });
  y -= 28;

  const asegurar = (alto: number) => { if (y - alto < 62) { p = pdf.addPage([ANCHO, ALTO]); y = ALTO - 60; } };
  for (const s of d.secciones) {
    asegurar(50);
    texto(s.titulo, MARGEN, y, 12, bold, TEAL);
    p.drawLine({ start: { x: MARGEN, y: y - 6 }, end: { x: ANCHO - MARGEN, y: y - 6 }, thickness: 1, color: LINEA });
    y -= 22;
    if (s.filas.length === 0) { texto(s.vacio ?? 'Sin datos suficientes', MARGEN, y, 10, sans, SUAVE); y -= 18; }
    for (const [a, b] of s.filas) {
      const viñeta = a === '•';
      const x = viñeta ? MARGEN + 12 : 300;
      const lineas = partir(b, sans, 10, ANCHO - MARGEN - x);
      asegurar(lineas.length * 13 + 4);
      texto(a, MARGEN, y, 10, sans, viñeta ? TEAL : SUAVE);
      lineas.forEach((l, i) => texto(l, x, y - i * 13, 10, viñeta ? sans : bold));
      y -= lineas.length * 13 + 4;
    }
    y -= 12;
  }
  const paginas = pdf.getPages();
  paginas.forEach((pg, i) => pg.drawText(aWinAnsi(`Cifras calculadas con los registros disponibles. No constituyen un dictamen técnico.   ${i + 1} / ${paginas.length}`), { x: MARGEN, y: 34, size: 8, font: sans, color: SUAVE }));
  return pdf.save();
}
