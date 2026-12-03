import { describe, expect, it } from 'vitest';
import { catalogoRequisitosBase } from '../data/catalogo-requisitos.mock';
import { carteraDemo } from '../data/cartera-demo';
import { analizarProyecto } from './analizar-proyecto';
import { distribucionPorEtapa, filasDocumentos, prioridades, proximaAccion } from './panel';
import { cronologiaCfe, parteDe, tiemposPorParte } from './cronologia-cfe';

const hoy = '2026-12-01';
const items = carteraDemo.map((proyecto) => ({ proyecto, analisis: analizarProyecto(proyecto, { hoy, requisitos: catalogoRequisitosBase }) }));
const de = (folio: string) => items.find((i) => i.proyecto.folio === folio)!;

describe('lecturas del panel', () => {
  it('prioriza lo bloqueado y ordena por puntos', () => {
    const p = prioridades(items, hoy);
    expect(p.map((x) => x.puntos)).toEqual(p.map((x) => x.puntos).sort((a, b) => b - a));
    expect(p.find((x) => x.folio === 'KV-2026-002')).toMatchObject({ nivel: 'critico' });
    expect(p.some((x) => x.folio === 'KV-2026-009')).toBe(false);
  });
  it('la próxima acción de un proyecto bloqueado es resolver el bloqueo; el concluido no tiene', () => {
    expect(proximaAccion(de('KV-2026-002')).tipo).toBe('bloqueo');
    expect(proximaAccion(de('KV-2026-009')).tipo).toBe('ninguna');
  });
  it('la distribución cuenta cada proyecto una vez', () => {
    expect(distribucionPorEtapa(items).reduce((s, d) => s + d.total, 0)).toBe(items.length);
  });
  it('lo de compuertas posteriores se marca como futuro', () => {
    const filas = filasDocumentos([de('KV-2026-001')]);
    expect(filas.filter((f) => f.compuerta === 'G0').every((f) => !f.futuro)).toBe(true);
    expect(filas.filter((f) => f.compuerta === 'G3').every((f) => f.futuro)).toBe(true);
  });
});

describe('cronología CFE', () => {
  it('solo confirma pasos con fecha real y solo un paso abierto acumula', () => {
    for (const i of items) {
      const pasos = cronologiaCfe(i.proyecto, hoy);
      expect(pasos.filter((p) => p.enCurso).length).toBeLessThanOrEqual(1);
      for (const p of pasos) if (p.estado === 'confirmada') expect(p.fecha! <= hoy).toBe(true);
      for (const t of tiemposPorParte(pasos)) expect(t.dias).toBeGreaterThan(0);
    }
  });
  it('los pasos que la fuente no registra quedan sin información y no reparten tiempos', () => {
    for (const i of items) {
      const sinFuente = cronologiaCfe(i.proyecto, hoy).filter((p) => p.id === 'respuesta' || p.id === 'medidor');
      expect(sinFuente).toHaveLength(2);
      for (const p of sinFuente) expect(p).toMatchObject({ estado: 'sin_dato', fecha: null, naturales: null, enCurso: false });
    }
  });
  it('sin responsable escrito no atribuye el tiempo', () => {
    expect(parteDe(null)).toBe('Sin evidencia');
    expect(parteDe('CFE')).toBe('CFE');
    expect(parteDe('Cliente')).toBe('Cliente');
  });
});
