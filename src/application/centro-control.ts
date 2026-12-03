/**
 * Presentación del Centro de control. Solo traduce y ordena lo que ya calculan el motor, la cartera y las prioridades:
 * no evalúa reglas, no cambia puntos ni guarda estados.
 */
import type { Observacion } from '@/domain/observaciones/observacion';
import type { ResultadoValidacion } from '@/domain/reglas/tipos';
import { CAMPOS } from '@/domain/validacion/campos';
import type { ConsultaNueva, DocumentoRecibido } from '@/hooks/useActividadPortal';
import type { ItemCartera } from './cartera';
import { actividadesAtrasadas, estaActivo, prioridades, rutaProyecto, sinMovimiento, type ProximaAccion } from './panel';

/** Cómo se anuncia cada comparación entre documentos que no coincide. */
const CRUZADAS: Record<string, string> = {
  nivel_tension: 'Inconsistencia en el nivel de tensión', modelo_modulo: 'Discrepancia en el modelo de panel',
  modelo_inversor: 'Discrepancia en el modelo de inversor', numero_paneles: 'Discrepancia en el número de paneles',
  potencia_dc_kwp: 'Discrepancia en la potencia DC', potencia_ac_kw: 'Discrepancia en la potencia AC',
  rpu: 'Inconsistencia en el RPU', ubicacion: 'Inconsistencia en la ubicación geográfica',
  generacion_kwh_mes: 'Discrepancia en la generación estimada', configuracion_strings: 'Discrepancia en la configuración de strings',
  consumo_kwh_mes: 'Discrepancia en el consumo',
};
const POR_REGLA: Record<string, string> = {
  'OBL-001': 'Documento con campos obligatorios incompletos', 'OBL-002': 'Faltan documentos obligatorios', 'OBL-003': 'Faltan datos técnicos obligatorios',
};
const OTROS_CAMPOS: Record<string, string> = {
  fecha_vigencia: 'vigencia', campos_obligatorios: 'campos obligatorios', documentos_obligatorios: 'documentos obligatorios',
  configuracion_tecnica: 'configuración técnica', relacion_dc_ac: 'relación DC/AC',
};

export const tituloDeResultado = (r: Pick<ResultadoValidacion, 'reglaId' | 'reglaNombre' | 'categoria' | 'campo'>): string =>
  (r.categoria === 'cruzada' ? CRUZADAS[r.campo] : undefined) ?? POR_REGLA[r.reglaId] ?? r.reglaNombre;

/** Quita de un texto libre los nombres internos de campo. */
export function textoLegible(texto: string): string {
  const etiquetas: Record<string, string> = { ...Object.fromEntries(Object.entries(CAMPOS).map(([k, v]) => [k, v.etiqueta.toLowerCase()])), ...OTROS_CAMPOS };
  return texto.replace(/^Resolver:\s*/, '').replace(/:\s*([a-z]+(?:_[a-z]+)+|rpu|ubicacion)\s*$/, '')
    .replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (x) => etiquetas[x] ?? x.replaceAll('_', ' '));
}

export function tituloValidacion(i: ItemCartera, huella: string, respaldo: string): string {
  const r = i.analisis.resultados.find((x) => x.huella === huella);
  return r ? tituloDeResultado(r) : textoLegible(respaldo);
}

export function tituloAccion(i: ItemCartera, accion: ProximaAccion): string {
  const bloqueo = accion.tipo === 'bloqueo' ? i.analisis.pendientes[0] : undefined;
  return bloqueo ? tituloValidacion(i, bloqueo.huella, bloqueo.titulo) : textoLegible(accion.texto);
}

export type TonoEstado = 'ok' | 'alerta' | 'error' | 'info' | 'neutro';
export interface EstadoOperativo { texto: string; tono: TonoEstado }

/** Resumen visible del proyecto, derivado en el momento; no se guarda. */
export function estadoOperativo(i: ItemCartera): EstadoOperativo {
  const { analisis: a } = i;
  if (!a.disponible) return { texto: 'Sin expediente', tono: 'neutro' };
  if (a.pendientes.length > 0) return { texto: 'Bloqueado', tono: 'error' };
  if (a.seguimiento.resumenObservaciones.vencidas > 0) return { texto: 'Observación vencida', tono: 'error' };
  if (actividadesAtrasadas(i).length > 0) return { texto: 'Con atraso', tono: 'alerta' };
  if (a.seguimiento.observaciones.some((o) => o.seguimiento !== 'cerrada' && o.observacion.origen !== 'interna')) return { texto: 'Observación externa', tono: 'alerta' };
  if (sinMovimiento(i)) return { texto: 'Sin movimiento', tono: 'alerta' };
  return estaActivo(i) ? { texto: 'En curso', tono: 'info' } : { texto: 'Concluido', tono: 'ok' };
}

/** Primero los que requieren atención, en el orden de `prioridades`; después los activos y al final los concluidos. */
export function proyectosDestacados(items: readonly ItemCartera[], hoy: string, maximo = 5): ItemCartera[] {
  const orden = new Map(prioridades(items, hoy).map((p, n) => [p.id, n]));
  const puesto = (i: ItemCartera) => orden.get(i.proyecto.id) ?? items.length + (estaActivo(i) ? 0 : 1);
  return [...items].sort((x, y) => puesto(x) - puesto(y) || x.proyecto.folio.localeCompare(y.proyecto.folio)).slice(0, maximo);
}

export interface Evento { id: string; tipo: 'documento' | 'consulta' | 'observacion' | 'aprobacion'; titulo: string; folio: string; fecha: string; estado: EstadoOperativo | null; to: string }

const ORIGEN = { cfe: 'CFE', uvie: 'UVIE', interna: 'interna' } as const;
const ESTADO_OBS: Record<Observacion['estado'], EstadoOperativo> = { abierta: { texto: 'Abierta', tono: 'alerta' }, en_atencion: { texto: 'En atención', tono: 'info' }, cerrada: { texto: 'Cerrada', tono: 'ok' } };

/** Eventos con fecha registrada en alguna fuente; lo más reciente primero. */
export function actividadReciente(items: readonly ItemCartera[], recibidos: readonly DocumentoRecibido[], consultas: readonly ConsultaNueva[], hoy: string): Evento[] {
  const deProyectos = items.flatMap(({ proyecto: p }): Evento[] => [
    ...p.observaciones.map((o): Evento => ({ id: `${p.id}:obs:${o.id}`, tipo: 'observacion', titulo: `Observación ${ORIGEN[o.origen]} registrada`, folio: p.folio, fecha: o.fechaRegistro, estado: ESTADO_OBS[o.estado], to: rutaProyecto(p.id, 'validaciones') })),
    ...(p.aprobaciones ?? []).map((a): Evento => ({ id: `${p.id}:apr:${a.compuerta}`, tipo: 'aprobacion', titulo: `Compuerta ${a.compuerta} aprobada`, folio: p.folio, fecha: a.fecha, estado: null, to: rutaProyecto(p.id, 'resumen') })),
  ]).filter((e) => e.fecha <= hoy);
  return [
    ...recibidos.map((d): Evento => ({ id: `doc:${d.id}`, tipo: 'documento', titulo: `Documento recibido: ${textoLegible(d.documento)}`, folio: d.folio, fecha: d.fecha, estado: d.pendiente ? { texto: 'Por revisar', tono: 'info' } : { texto: 'Atendido', tono: 'neutro' }, to: `/documentos?vista=revision&folio=${encodeURIComponent(d.folio)}` })),
    ...consultas.map((c): Evento => ({ id: `con:${c.id}`, tipo: 'consulta', titulo: 'Consulta de proyecto nuevo', folio: c.id, fecha: c.fecha, estado: c.esperaIdc ? { texto: 'Espera a IDC', tono: 'alerta' } : null, to: `/solicitudes?ref=${encodeURIComponent(c.id)}` })),
    ...deProyectos,
  ].sort((x, y) => y.fecha.localeCompare(x.fecha) || x.id.localeCompare(y.id));
}
