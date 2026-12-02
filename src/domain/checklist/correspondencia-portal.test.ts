import { describe, expect, it } from 'vitest';
import { carteraDemo } from '../../data/cartera-demo';
import { catalogoRequisitosBase } from '../../data/catalogo-requisitos.mock';
import { demosPortal } from '../../data/demos-portal';
import { kv2026004Demo } from '../../data/kv-2026-004.demo';
import { TITULAR_DEMO } from '../../data/personas-demo';
import { DOCUMENTOS_DEMO } from '../../demo/expediente-demo';
import { REQUISITOS_FUERA_DE_LOS_ONCE, REQUISITOS_VISIBLES_CLIENTE } from './correspondencia-portal';

describe('correspondencia entre expediente interno y portal', () => {
  it('clasifica cada requisito del catálogo exactamente una vez', () => {
    const clasificados = [...REQUISITOS_VISIBLES_CLIENTE, ...Object.keys(REQUISITOS_FUERA_DE_LOS_ONCE)];
    expect(new Set(clasificados).size).toBe(clasificados.length);
    expect(catalogoRequisitosBase.map((r) => r.tipo).filter((t) => !clasificados.includes(t))).toEqual([]);
  });
  it('los once visibles son los del portal', () => {
    expect([...REQUISITOS_VISIBLES_CLIENTE].sort()).toEqual(DOCUMENTOS_DEMO.map((d) => d.id).sort());
  });
});

describe('folios de la demostración', () => {
  const proyectos = [kv2026004Demo, ...carteraDemo];
  it('ningún folio designa dos proyectos', () => {
    expect(new Set(proyectos.map((p) => p.folio)).size).toBe(proyectos.length);
  });
  it('cada escenario del portal existe en la cartera del panel con el mismo titular', () => {
    for (const demo of demosPortal.slice(1)) expect(proyectos.find((p) => p.folio === demo.folio)?.cliente).toContain(TITULAR_DEMO.nombre);
  });
});
