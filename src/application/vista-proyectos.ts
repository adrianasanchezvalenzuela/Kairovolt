import type { ProyectoVista } from '@/components/feature/ProyectoVista';
import type { ItemCartera } from './cartera';
import { compuertaActual } from './cartera';
import { estadoDocumental, potenciaDe, proximaAccion, ultimoMovimiento } from './panel';

/** Modelo de vista de un proyecto para tarjetas y tablas. Solo traduce lo ya calculado. */
export function aVistaProyecto(item: ItemCartera): ProyectoVista {
  const { proyecto: p, analisis: a } = item;
  const docs = estadoDocumental(item);
  const etapa = compuertaActual(p);
  return {
    id: p.id, folio: p.folio, nombre: p.nombre, cliente: p.cliente, ubicacion: `${p.municipio}, ${p.estado}`, to: `/proyectos/${encodeURIComponent(p.id)}`,
    avance: a.disponible ? { recibidos: a.progreso.recibidos, total: a.progreso.total } : null,
    observaciones: { abiertas: a.seguimiento.resumenObservaciones.abiertas, vencidas: a.seguimiento.resumenObservaciones.vencidas },
    etapa: etapa ?? 'Completo',
    bloqueantes: a.disponible ? a.pendientes.length : null,
    potenciaKw: potenciaDe(item),
    documentos: docs ? `${docs.recibidos}/${docs.total} de ${docs.etiqueta}` : null,
    proxima: proximaAccion(item),
    ultimoMovimiento: ultimoMovimiento(item),
    ...(p.esMock && { demo: true }),
  };
}
