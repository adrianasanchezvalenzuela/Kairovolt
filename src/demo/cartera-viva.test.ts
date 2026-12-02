import { describe, expect, it } from 'vitest';
import { analizarProyecto } from '../application/analizar-proyecto';
import { compuertaActual } from '../application/cartera';
import { catalogoRequisitosBase } from '../data/catalogo-requisitos.mock';
import { carteraDemo } from '../data/cartera-demo';
import { proyectoVivo } from './cartera-viva';
import { accionesDemo } from './expediente-demo';

const de = (folio: string) => proyectoVivo(carteraDemo.find((p) => p.folio === folio)!);
const analisis = (folio: string) => analizarProyecto(de(folio), { hoy: '2026-12-01', requisitos: catalogoRequisitosBase });

describe('expediente interno unido al portal de la demostración', () => {
  it('los escenarios con el portal siguen siendo coherentes', () => {
    for (const folio of ['KV-2026-005', 'KV-2026-006', 'KV-2026-007', 'KV-2026-008', 'KV-2026-009']) expect(analisis(folio).pendientes, folio).toEqual([]);
    expect(compuertaActual(de('KV-2026-009'))).toBeNull();
    expect(analisis('KV-2026-006').checklist.find((c) => c.compuerta === 'G1')!.faltantes).toEqual([]);
  });
  it('la corrección de la carta poder cambia el expediente interno y cierra su observación', () => {
    const faltaba = () => analisis('KV-2026-005').checklist.flatMap((c) => c.faltantes).some((f) => f.requisito.tipo === 'carta_poder');
    expect(faltaba()).toBe(true);
    accionesDemo.subirCliente('KV-2026-005', 'carta_poder', 'carta-corregida.pdf');
    expect(de('KV-2026-005').revisionDocumental?.carta_poder).toBe('en_revision');
    accionesDemo.prevalidar('KV-2026-005', 'carta_poder');
    expect(faltaba()).toBe(false);
    expect(de('KV-2026-005').observaciones.filter((o) => o.estado !== 'cerrada')).toEqual([]);
    accionesDemo.reiniciar('KV-2026-005');
    expect(faltaba()).toBe(true);
  });
});
