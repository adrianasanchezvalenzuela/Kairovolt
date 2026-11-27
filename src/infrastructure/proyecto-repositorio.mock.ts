import type { ProyectoRepositorio } from '@/application/proyecto-repositorio';
import { carteraDemo } from '@/data/cartera-demo';
import { kv2026004Demo } from '@/data/kv-2026-004.demo';

/** Cartera ficticia para recorrer distintas etapas; incluye un caso detallado y cuatro escenarios de avance. */
const proyectos = [kv2026004Demo, ...carteraDemo];

export const repositorioMock: ProyectoRepositorio = {
  origen: 'mock',
  listar: async () => proyectos,
  obtenerPorId: async (id) => proyectos.find((p) => p.id === id) ?? null,
  obtenerPorFolio: async (folio) => proyectos.find((p) => p.folio === folio) ?? null,
};
