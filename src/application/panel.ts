/**
 * Lecturas del panel: todo se deriva de proyectos ya analizados. Ninguna cifra ni prioridad se escribe a mano.
 */
import { ORDEN_COMPUERTAS, type CompuertaId } from '@/domain/compuertas/compuerta';
import type { Requisito } from '@/domain/checklist/checklist';
import { diasEntre } from '@/domain/fechas/fechas';
import { esVisibleParaCliente } from '@/domain/checklist/correspondencia-portal';
import { compuertaActual, UMBRAL_SIN_MOVIMIENTO_DIAS, type ItemCartera } from './cartera';
import { documentosVencidos } from './analizar-proyecto';

export const rutaProyecto = (id: string, tab?: string) => `/proyectos/${encodeURIComponent(id)}${tab ? `?tab=${tab}` : ''}`;
export type Etapa = CompuertaId | 'Completo';
export const ETAPAS: readonly Etapa[] = [...ORDEN_COMPUERTAS, 'Completo'];
export const etapaDe = (i: ItemCartera): Etapa => compuertaActual(i.proyecto) ?? 'Completo';
export const estaActivo = (i: ItemCartera) => etapaDe(i) !== 'Completo';

// ---------- Próxima acción y movimiento ----------
export interface ProximaAccion { texto: string; responsable: string | null; fecha: string | null; tipo: 'bloqueo' | 'observacion' | 'actividad' | 'ninguna'; to: string }

export function proximaAccion(i: ItemCartera): ProximaAccion {
  const { proyecto: p, analisis: a } = i;
  const bloqueo = a.pendientes[0];
  const abiertas = a.seguimiento.observaciones.filter((o) => o.seguimiento !== 'cerrada')
    .sort((x, y) => (x.observacion.fechaCompromiso ?? '9999').localeCompare(y.observacion.fechaCompromiso ?? '9999'));
  if (bloqueo) {
    const obs = a.vinculos.get(bloqueo.huella) ?? abiertas[0]?.observacion;
    return { texto: `Resolver: ${bloqueo.titulo}`, responsable: obs?.responsable ?? null, fecha: obs?.fechaCompromiso ?? null, tipo: 'bloqueo', to: `${rutaProyecto(p.id, 'validaciones')}&huella=${encodeURIComponent(bloqueo.huella)}` };
  }
  const obs = abiertas[0]?.observacion;
  if (obs) return { texto: obs.descripcion, responsable: obs.responsable, fecha: obs.fechaCompromiso, tipo: 'observacion', to: rutaProyecto(p.id, 'validaciones') };
  const act = a.seguimiento.actividades.filter((e) => e.estado !== 'completada').sort((x, y) => x.actividad.finPlan.localeCompare(y.actividad.finPlan))[0];
  if (act) return { texto: act.actividad.nombre, responsable: act.actividad.responsable, fecha: act.actividad.finPlan, tipo: 'actividad', to: rutaProyecto(p.id, 'cronograma') };
  return { texto: estaActivo(i) ? 'Sin actividades registradas' : 'Trámite concluido', responsable: null, fecha: null, tipo: 'ninguna', to: rutaProyecto(p.id) };
}

/** Última fecha en que algo terminó o se registró; null si la fuente no trae ninguna. */
export function ultimoMovimiento({ proyecto: p }: ItemCartera): string | null {
  const fechas = [
    ...p.cronograma.map((x) => x.finReal),
    ...p.observaciones.map((o) => o.resolucion?.fecha ?? o.fechaRegistro),
    ...(p.aprobaciones ?? []).map((x) => x.fecha),
  ].filter((f): f is string => !!f);
  return fechas.sort().at(-1) ?? null;
}

/** Obligatorios recibidos de la compuerta actual (o de todo el expediente si ya concluyó). */
export function estadoDocumental(i: ItemCartera): { recibidos: number; total: number; etiqueta: string } | null {
  if (!i.analisis.disponible) return null;
  const actual = compuertaActual(i.proyecto);
  const r = actual ? i.analisis.checklist.find((c) => c.compuerta === actual) : undefined;
  return r
    ? { recibidos: r.recibidosObligatorios, total: r.totalObligatorios, etiqueta: r.compuerta }
    : { ...i.analisis.progreso, etiqueta: 'expediente' };
}

export const sinMovimiento = (i: ItemCartera) => estaActivo(i) && (i.analisis.tiempos?.diasSinMovimiento ?? -1) >= UMBRAL_SIN_MOVIMIENTO_DIAS;
export const actividadesAtrasadas = (i: ItemCartera) => i.analisis.seguimiento.actividades.filter((e) => e.estado === 'atrasada');
export const potenciaDe = (i: ItemCartera): number | null => i.proyecto.sistema?.potenciaAcKw ?? null;

// ---------- Prioridades ----------
export interface Prioridad { id: string; folio: string; proyecto: string; nivel: 'critico' | 'alto' | 'medio'; motivo: string; accion: ProximaAccion; puntos: number }

/** Orden de atención: bloqueantes, observaciones vencidas (las de CFE/UVIE pesan más), actividades atrasadas y falta de movimiento. */
export function prioridades(items: readonly ItemCartera[], hoy: string): Prioridad[] {
  const lista: Prioridad[] = [];
  for (const i of items) {
    const { proyecto: p, analisis: a } = i;
    const vencidas = a.seguimiento.observaciones.filter((o) => o.seguimiento === 'vencida');
    const externas = a.seguimiento.observaciones.filter((o) => o.seguimiento !== 'cerrada' && o.observacion.origen !== 'interna');
    const atrasadas = actividadesAtrasadas(i);
    const motivos: string[] = [];
    let puntos = 0;
    if (a.pendientes.length > 0) { motivos.push(`${a.pendientes.length} validación(es) bloqueante(s)`); puntos += 100 + a.pendientes.length; }
    if (externas.length > 0) { motivos.push(`${externas.length} observación(es) de CFE/UVIE abierta(s)`); puntos += 80; }
    if (vencidas.length > 0) {
      const dias = Math.max(...vencidas.map((o) => diasEntre(o.observacion.fechaCompromiso!, hoy)));
      motivos.push(`${vencidas.length} observación(es) vencida(s), la mayor hace ${dias} d`); puntos += 60 + dias;
    }
    if (atrasadas.length > 0) {
      const dias = Math.max(...atrasadas.map((e) => e.diasRetraso));
      motivos.push(`${atrasadas.length} actividad(es) atrasada(s), hasta ${dias} d`); puntos += 30 + dias;
    }
    if (sinMovimiento(i)) { motivos.push(`${a.tiempos!.diasSinMovimiento} días sin terminar un hito`); puntos += 10; }
    if (motivos.length === 0) continue;
    lista.push({ id: p.id, folio: p.folio, proyecto: p.nombre, nivel: puntos >= 100 ? 'critico' : puntos >= 60 ? 'alto' : 'medio', motivo: motivos.join(' · '), accion: proximaAccion(i), puntos });
  }
  return lista.sort((x, y) => y.puntos - x.puntos || x.folio.localeCompare(y.folio));
}

export const distribucionPorEtapa = (items: readonly ItemCartera[]) => ETAPAS.map((etapa) => ({ etapa, total: items.filter((i) => etapaDe(i) === etapa).length }));

// ---------- Documentos ----------
export type EstadoFila = 'faltante' | 'vencido' | 'por_corregir' | 'en_revision' | 'preparado' | 'prevalidado' | 'validado_fisico' | 'recibido';
export type Origen = 'cliente' | 'conjunto' | 'tecnico' | 'interno';
export const ETIQUETA_ORIGEN: Record<Origen, string> = { cliente: 'Aporta el cliente', conjunto: 'Conjunto cliente e IDC', tecnico: 'Técnico IDC', interno: 'Interno IDC' };
export const ETIQUETA_ESTADO_FILA: Record<EstadoFila, { texto: string; tono: 'ok' | 'alerta' | 'error' | 'info' | 'neutro' }> = {
  faltante: { texto: 'Faltante', tono: 'error' }, vencido: { texto: 'Vencido', tono: 'error' }, por_corregir: { texto: 'Por corregir', tono: 'alerta' },
  en_revision: { texto: 'Pendiente de revisión', tono: 'info' }, preparado: { texto: 'Preparado, sin enviar', tono: 'neutro' },
  prevalidado: { texto: 'Prevalidado (digital)', tono: 'ok' }, validado_fisico: { texto: 'Recibido físicamente', tono: 'ok' }, recibido: { texto: 'En expediente', tono: 'ok' },
};

export function origenDocumento(r: Requisito): Origen {
  if (r.tipo === 'solicitud') return 'conjunto';
  if (r.aportaCliente) return 'cliente';
  return esVisibleParaCliente(r.tipo) || r.tipo === 'memoria_calculo' ? 'tecnico' : 'interno';
}

export interface FilaDocumento {
  clave: string; folio: string; proyectoId: string; proyecto: string; cliente: string;
  tipo: string; requisito: string; compuerta: CompuertaId; obligatorio: boolean; fisico: boolean;
  origen: Origen; visibleCliente: boolean; estado: EstadoFila; vigencia: string | null;
  /** true = la compuerta del requisito aún no llega: falta, pero todavía no se exige. */
  futuro: boolean;
  to: string;
}

export function filasDocumentos(items: readonly ItemCartera[]): FilaDocumento[] {
  return items.filter((i) => i.analisis.disponible).flatMap((i) => {
    const { proyecto: p, analisis: a } = i;
    const vencidos = documentosVencidos(a);
    const actual = compuertaActual(p);
    return a.checklist.flatMap((c) => c.items.map(({ requisito: r, documento }): FilaDocumento => {
      const revision = p.revisionDocumental?.[r.tipo];
      const estado: EstadoFila = documento && vencidos.has(documento.id) ? 'vencido'
        : revision === 'rechazado' ? 'por_corregir'
          : revision === 'en_revision' || revision === 'recibido' ? 'en_revision'
            : !documento ? (revision === 'preparado' ? 'preparado' : revision === 'validado_fisico' || revision === 'entregado' ? 'validado_fisico' : 'faltante')
              : revision === 'prevalidado' ? 'prevalidado' : revision === 'validado_fisico' ? 'validado_fisico' : 'recibido';
      return {
        clave: `${p.id}:${r.id}`, folio: p.folio, proyectoId: p.id, proyecto: p.nombre, cliente: p.cliente, tipo: r.tipo, requisito: r.nombre,
        compuerta: c.compuerta, obligatorio: r.obligatorio, fisico: r.canal === 'fisico', origen: origenDocumento(r), visibleCliente: esVisibleParaCliente(r.tipo),
        estado, vigencia: documento?.fechaVigencia ?? null,
        futuro: actual !== null && ORDEN_COMPUERTAS.indexOf(c.compuerta) > ORDEN_COMPUERTAS.indexOf(actual),
        to: rutaProyecto(p.id, 'documentos'),
      };
    }));
  });
}

export type VistaDocumentos = 'expediente' | 'global' | 'revision' | 'faltantes' | 'vencidos' | 'corregir';
export function enVista(f: FilaDocumento, vista: VistaDocumentos): boolean {
  if (vista === 'revision') return f.estado === 'en_revision';
  if (vista === 'faltantes') return f.estado === 'faltante' && f.obligatorio && !f.futuro;
  if (vista === 'vencidos') return f.estado === 'vencido';
  if (vista === 'corregir') return f.estado === 'por_corregir';
  return true;
}
