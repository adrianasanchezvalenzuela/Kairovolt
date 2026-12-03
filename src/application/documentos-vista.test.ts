import { describe, expect, it } from 'vitest';
import { carteraDemo } from '../data/cartera-demo';
import { catalogoRequisitosBase } from '../data/catalogo-requisitos.mock';
import { FOLIO_DEMO_PREPARACION, leerExpedienteDemo } from '../demo/expediente-demo';
import { analizarProyecto } from './analizar-proyecto';
import { claveArchivo, detallesDemo, detallesRecepciones, diasVencido, hayArchivoRecibido, resumenExpedientes, situacionFila } from './documentos-vista';
import { enVista, filasDocumentos } from './panel';

const hoy = '2026-12-01';
const items = carteraDemo.map((proyecto) => ({ proyecto, analisis: analizarProyecto(proyecto, { hoy, requisitos: catalogoRequisitosBase }) }));
const filas = filasDocumentos(items);

describe('resumen por expediente', () => {
  const resumen = resumenExpedientes(items, filas, filas);
  it('el denominador son solo los obligatorios ya exigibles de cada proyecto', () => {
    for (const e of resumen) {
      const propias = filas.filter((f) => f.proyectoId === e.proyectoId);
      expect(e.exigibles).toBe(propias.filter((f) => f.obligatorio && !f.futuro).length);
      expect(e.cumplidos).toBeLessThanOrEqual(e.exigibles);
      expect(e.alertas.faltantes).toBe(propias.filter((f) => enVista(f, 'faltantes')).length);
    }
    expect(new Set(resumen.map((e) => e.exigibles)).size).toBeGreaterThan(1);
  });
  it('filtrar cambia las coincidencias, no el avance', () => {
    const solo = resumenExpedientes(items, filas, filas.filter((f) => f.compuerta === 'G0'));
    for (const e of solo) {
      const completo = resumen.find((x) => x.proyectoId === e.proyectoId)!;
      expect([e.exigibles, e.cumplidos]).toEqual([completo.exigibles, completo.cumplidos]);
      expect(e.filas.every((f) => f.compuerta === 'G0')).toBe(true);
    }
  });
});

describe('presentación de requisitos', () => {
  it('lo futuro no se presenta como faltante y un faltante no se dibuja como archivo', () => {
    const futuro = filas.find((f) => f.futuro && f.estado === 'faltante')!;
    expect(situacionFila(futuro)).toEqual({ texto: 'Aún no se exige', tono: 'neutro' });
    expect(enVista(futuro, 'faltantes')).toBe(false);
    expect(hayArchivoRecibido(futuro)).toBe(false);
  });
  it('la prevalidación digital no se llama aceptación', () => {
    expect(situacionFila({ ...filas[0]!, estado: 'prevalidado' }).texto).toBe('Prevalidado (digital)');
  });
  it('días vencidos solo con fecha pasada', () => {
    expect(diasVencido(null, '2026-12-02')).toBeNull();
    expect(diasVencido('2026-11-30', '2026-12-02')).toBe(2);
    expect(diasVencido('2026-12-10', '2026-12-02')).toBeNull();
  });
});

describe('detalle de archivos', () => {
  it('en demostración toma fecha, motivo y versiones del expediente compartido', () => {
    const d = detallesDemo([FOLIO_DEMO_PREPARACION], leerExpedienteDemo);
    expect(d.get(claveArchivo(FOLIO_DEMO_PREPARACION, 'carta_poder'))).toMatchObject({ versiones: 1, motivo: expect.stringContaining('testigo') });
    expect(d.get(claveArchivo(FOLIO_DEMO_PREPARACION, 'constancia_situacion_fiscal'))).toBeUndefined();
  });
  it('con recepciones usa la más reciente y no afirma versiones si la consulta viene cortada', () => {
    const recepciones = [
      { folio: 'KV-2026-001', documento_id: 'croquis', creado_en: '2026-11-01T18:00:00Z', estado: 'rechazado', motivo_rechazo: 'anterior' },
      { folio: 'KV-2026-001', documento_id: 'croquis', creado_en: '2026-11-05T18:00:00Z', estado: 'recibido' },
    ];
    expect(detallesRecepciones(recepciones, true).get('KV-2026-001:croquis')).toEqual({ recibido: '2026-11-05', motivo: null, versiones: 2 });
    expect(detallesRecepciones(recepciones, false).get('KV-2026-001:croquis')?.versiones).toBeNull();
  });
});
