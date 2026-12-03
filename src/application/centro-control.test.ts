import { describe, expect, it } from 'vitest';
import { carteraDemo } from '../data/cartera-demo';
import { catalogoRequisitosBase } from '../data/catalogo-requisitos.mock';
import { CATALOGO_REGLAS } from '../domain/reglas/configuracion';
import { analizarProyecto } from './analizar-proyecto';
import { actividadReciente, estadoOperativo, proyectosDestacados, textoLegible, tituloAccion, tituloDeResultado, tituloValidacion } from './centro-control';
import { prioridades } from './panel';

const hoy = '2026-12-02';
const items = carteraDemo.map((proyecto) => ({ proyecto, analisis: analizarProyecto(proyecto, { hoy, requisitos: catalogoRequisitosBase }) }));
const interno = /[a-z]+_[a-z]+/;

describe('centro de control', () => {
  it('ninguna regla se anuncia con nombres internos', () => {
    for (const r of CATALOGO_REGLAS) expect(tituloDeResultado({ reglaId: r.id, reglaNombre: r.nombre, categoria: r.categoria, campo: r.campo })).not.toMatch(interno);
    const de = (id: string) => { const r = CATALOGO_REGLAS.find((x) => x.id === id)!; return tituloDeResultado({ reglaId: r.id, reglaNombre: r.nombre, categoria: r.categoria, campo: r.campo }); };
    expect([de('CRU-001'), de('CRU-002'), de('VIG-001')]).toEqual(['Inconsistencia en el nivel de tensión', 'Discrepancia en el modelo de panel', 'Documento vencido']);
  });
  it('limpia también los textos de pendientes, prioridades y eventos', () => {
    for (const i of items) for (const v of i.analisis.pendientes) expect(tituloValidacion(i, v.huella, v.titulo)).not.toMatch(interno);
    for (const p of prioridades(items, hoy)) expect(tituloAccion(items.find((i) => i.proyecto.id === p.id)!, p.accion)).not.toMatch(interno);
    for (const e of actividadReciente(items, [], [], hoy)) expect(e.titulo).not.toMatch(interno);
    expect(textoLegible('Resolver: Nivel de tensión consistente: nivel_tension')).toBe('Nivel de tensión consistente');
  });
  it('destaca a lo sumo cinco proyectos en el orden de las prioridades', () => {
    const d = proyectosDestacados(items, hoy);
    expect(d.map((i) => i.proyecto.id)).toEqual(prioridades(items, hoy).slice(0, 5).map((p) => p.id));
    expect(estadoOperativo(d[0]!).tono).not.toBe('ok');
    expect(proyectosDestacados(items, hoy, 100)).toHaveLength(items.length);
  });
  it('la actividad solo contiene eventos registrados, del más reciente al más antiguo', () => {
    const e = actividadReciente(items, [{ id: 'x', folio: 'KV-2026-004', documento: 'Recibo CFE', fecha: '2026-12-02T10:00:00Z', pendiente: true }], [], hoy);
    expect(e[0]).toMatchObject({ tipo: 'documento', estado: { texto: 'Por revisar' } });
    expect(e.map((x) => x.fecha)).toEqual(e.map((x) => x.fecha).sort().reverse());
    expect(actividadReciente([], [], [], hoy)).toEqual([]);
  });
});
