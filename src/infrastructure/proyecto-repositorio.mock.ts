import type { ProyectoRepositorio } from '@/application/proyecto-repositorio';
import { carteraDemo } from '@/data/cartera-demo';
import { kv2026004Demo } from '@/data/kv-2026-004.demo';
import { proyectoVivo } from '@/demo/cartera-viva';
import { esRutaDemo } from '@/demo/modo';

/** Cartera ficticia para recorrer distintas etapas; incluye un caso detallado y cuatro escenarios de avance. */
const proyectos = [kv2026004Demo, ...carteraDemo];
/** En la ruta de demostración, el expediente refleja además lo ocurrido en el portal del cliente. */
const actuales = () => (esRutaDemo() ? proyectos.map(proyectoVivo) : proyectos);

export const repositorioMock: ProyectoRepositorio = {
  origen: 'mock',
  listar: async () => actuales(),
  obtenerPorId: async (id) => actuales().find((p) => p.id === id) ?? null,
  obtenerPorFolio: async (folio) => actuales().find((p) => p.folio === folio) ?? null,
};
