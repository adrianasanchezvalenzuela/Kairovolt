import { describe, expect, it } from 'vitest';
import { carteraDemo } from '../data/cartera-demo';
import { kv2026004Demo } from '../data/kv-2026-004.demo';
import { catalogoRequisitosBase } from '../data/catalogo-requisitos.mock';
import { analizarProyecto } from './analizar-proyecto';
import { aVistaProyecto, situacionDe } from './vista-proyectos';

const hoy = '2026-12-02';
const items = carteraDemo.map((proyecto) => ({ proyecto, analisis: analizarProyecto(proyecto, { hoy, requisitos: catalogoRequisitosBase }) }));
const de = (folio: string) => items.find((i) => i.proyecto.folio === folio)!;
const cuatro = { proyecto: kv2026004Demo, analisis: analizarProyecto(kv2026004Demo, { hoy, requisitos: catalogoRequisitosBase }) };

describe('vista de proyectos', () => {
  it('las acciones se dicen como tareas, sin nombres internos', () => {
    for (const i of items) expect(aVistaProyecto(i, hoy).proxima!.texto).not.toMatch(/[a-z]+_[a-z]+|^Resolver:/);
    expect(aVistaProyecto(cuatro, hoy).proxima!.texto).toBe('Revisar nivel de tensión');
    expect(aVistaProyecto(de('KV-2026-002'), hoy).proxima).toMatchObject({ texto: 'Verificar modelo de panel', atrasada: true });
  });
  it('cero bloqueantes no se presenta como listo y sin expediente no se evalúa', () => {
    expect(situacionDe(cuatro)).toEqual({ texto: 'Con bloqueantes', tono: 'error' });
    expect(situacionDe(de('KV-2026-009')).texto).toBe('Concluido');
    for (const i of items) expect(situacionDe(i).texto).not.toMatch(/listo/i);
    const p = { ...cuatro.proyecto, documentosDisponibles: false, documentos: [] };
    const sin = { proyecto: p, analisis: analizarProyecto(p, { hoy, requisitos: catalogoRequisitosBase }) };
    expect(situacionDe(sin).texto).toBe('Sin evaluar');
    expect(aVistaProyecto(sin, hoy)).toMatchObject({ avance: null, bloqueantes: null });
  });
});
