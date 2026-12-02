import { describe, expect, it } from 'vitest';
import { analizarProyecto } from '../application/analizar-proyecto';
import { compuertaActual } from '../application/cartera';
import { ORDEN_COMPUERTAS } from '../domain/compuertas/compuerta';
import { carteraDemo } from './cartera-demo';
import { catalogoRequisitosBase } from './catalogo-requisitos.mock';

const hoy = '2026-12-01';
const casos = carteraDemo.map((p) => ({ p, a: analizarProyecto(p, { hoy, requisitos: catalogoRequisitosBase }) }));

describe('coherencia de la cartera de demostración', () => {
  it.each(casos)('$p.folio: las compuertas liberadas tienen su expediente y actividades completos', ({ p, a }) => {
    for (const c of p.compuertas.filter((x) => x.estado === 'liberada')) {
      expect(a.checklist.find((r) => r.compuerta === c.id)?.faltantes.map((f) => f.requisito.tipo)).toEqual([]);
      expect(p.cronograma.filter((x) => x.compuerta === c.id && x.finReal === null)).toEqual([]);
      expect(p.observaciones.filter((o) => o.compuerta === c.id && o.estado !== 'cerrada')).toEqual([]);
    }
  });
  it.each(casos)('$p.folio: todo bloqueante tiene una observación abierta que lo explica', ({ p, a }) => {
    if (a.pendientes.length > 0) expect(p.observaciones.some((o) => o.estado !== 'cerrada')).toBe(true);
  });
  it('solo los casos con incidencia declarada tienen bloqueantes', () => {
    expect(casos.filter((x) => x.a.pendientes.length > 0).map((x) => x.p.folio)).toEqual(['KV-2026-002', 'KV-2026-012']);
  });
  it('el trámite concluido no deja pendientes', () => {
    const { p, a } = casos.find((x) => x.p.folio === 'KV-2026-009')!;
    expect(compuertaActual(p)).toBeNull();
    expect(a.checklist.flatMap((r) => r.faltantes)).toEqual([]);
    expect(a.pendientes).toEqual([]);
    expect(a.seguimiento.actividades.every((e) => e.estado === 'completada')).toBe(true);
  });
  it('ninguna actividad terminada tiene fecha futura', () => {
    for (const { p } of casos) for (const x of p.cronograma) if (x.finReal) expect(x.finReal <= hoy).toBe(true);
    expect(ORDEN_COMPUERTAS).toHaveLength(4);
  });
});
