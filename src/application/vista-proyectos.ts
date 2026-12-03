import type { ProyectoVista } from '@/components/feature/ProyectoVista';
import type { Tono } from '@/components/ui/tipos';
import type { ItemCartera } from './cartera';
import { compuertaActual } from './cartera';
import { textoLegible } from './centro-control';
import { actividadesAtrasadas, estaActivo, estadoDocumental, potenciaDe, proximaAccion, ultimoMovimiento, type ProximaAccion } from './panel';

/** Qué hacer ante cada comparación o regla, dicho como tarea. */
const POR_CAMPO: Record<string, string> = {
  nivel_tension: 'Revisar nivel de tensión', modelo_modulo: 'Verificar modelo de panel', modelo_inversor: 'Verificar modelo de inversor',
  numero_paneles: 'Verificar número de paneles', potencia_dc_kwp: 'Revisar potencia DC', potencia_ac_kw: 'Revisar potencia AC', rpu: 'Verificar RPU',
  ubicacion: 'Verificar ubicación geográfica', generacion_kwh_mes: 'Revisar generación estimada', configuracion_strings: 'Revisar configuración de strings',
  consumo_kwh_mes: 'Revisar consumo',
};
const POR_REGLA: Record<string, string> = {
  'VIG-001': 'Actualizar documento vencido', 'VIG-002': 'Renovar documento por vencer', 'VIG-003': 'Capturar vigencia del documento', 'VIG-004': 'Corregir fechas del documento',
  'OBL-001': 'Completar campos del documento', 'OBL-002': 'Reunir documentos obligatorios', 'OBL-003': 'Completar datos técnicos',
};

export function tituloTarea(item: ItemCartera, accion: ProximaAccion): string {
  const huella = accion.tipo === 'bloqueo' ? item.analisis.pendientes[0]?.huella : undefined;
  const r = huella ? item.analisis.resultados.find((x) => x.huella === huella) : undefined;
  if (!r) return textoLegible(accion.texto);
  return (r.categoria === 'cruzada' ? POR_CAMPO[r.campo] : undefined) ?? POR_REGLA[r.reglaId] ?? `Revisar: ${r.reglaNombre}`;
}

/** Resumen visible, derivado en el momento. Cero bloqueantes no significa que el proyecto esté listo. */
export function situacionDe(item: ItemCartera): { texto: string; tono: Tono } {
  const { analisis: a } = item;
  if (!a.disponible) return { texto: 'Sin evaluar', tono: 'neutro' };
  if (a.pendientes.length > 0) return { texto: 'Con bloqueantes', tono: 'error' };
  if (!estaActivo(item)) return { texto: 'Concluido', tono: 'ok' };
  if (actividadesAtrasadas(item).length > 0) return { texto: 'Con atraso', tono: 'alerta' };
  if (a.seguimiento.resumenObservaciones.abiertas > 0) return { texto: 'Con observaciones', tono: 'alerta' };
  return { texto: 'Sin bloqueantes', tono: 'neutro' };
}

/** Modelo de vista de un proyecto para tarjetas, tabla y tablero. Solo traduce lo ya calculado. */
export function aVistaProyecto(item: ItemCartera, hoy?: string): ProyectoVista {
  const { proyecto: p, analisis: a } = item;
  const docs = estadoDocumental(item);
  const etapa = compuertaActual(p);
  const accion = proximaAccion(item);
  return {
    id: p.id, folio: p.folio, nombre: p.nombre, cliente: p.cliente, ubicacion: `${p.municipio}, ${p.estado}`, to: `/proyectos/${encodeURIComponent(p.id)}`,
    avance: a.disponible ? { recibidos: a.progreso.recibidos, total: a.progreso.total } : null,
    observaciones: { abiertas: a.seguimiento.resumenObservaciones.abiertas, vencidas: a.seguimiento.resumenObservaciones.vencidas },
    estado: situacionDe(item),
    etapa: etapa ?? 'Completo',
    bloqueantes: a.disponible ? a.pendientes.length : null,
    potenciaKw: potenciaDe(item),
    documentos: docs ? `${docs.recibidos}/${docs.total} de ${docs.etiqueta}` : null,
    proxima: { texto: tituloTarea(item, accion), responsable: accion.responsable, to: accion.to, fecha: accion.fecha, atrasada: !!(hoy && accion.fecha && accion.fecha < hoy) },
    responsable: p.cronograma.find((x) => !x.finReal)?.responsable ?? null,
    actividadesAtrasadas: actividadesAtrasadas(item).length,
    ultimoMovimiento: ultimoMovimiento(item),
    ...(p.esMock && { demo: true }),
  };
}
