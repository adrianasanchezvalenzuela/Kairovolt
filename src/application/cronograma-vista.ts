/**
 * Presentación del cronograma: agrupación, orden, escala temporal y geometría de las barras. No calcula estados ni
 * retrasos: usa los que entrega `evaluarActividad`. No deduce fechas que la fuente no registra.
 */
import type { CompuertaId } from '../domain/compuertas/compuerta';
import type { ActividadEvaluada, EstadoActividad } from '../domain/cronograma/actividad';
import type { TipoHito } from '../domain/entidades/hito';
import { diasEntre, sumarDias } from '../domain/fechas/fechas';
import { compuertaActual, type ItemCartera } from './cartera';

export const ESTADOS_FILTRO = ['todas', 'abiertas', 'atrasada', 'en_curso', 'pendiente', 'completada'] as const;
export type FiltroEstado = (typeof ESTADOS_FILTRO)[number];
export const TEXTO_FILTRO: Record<FiltroEstado, string> = { todas: 'Todas', abiertas: 'Sin completar', atrasada: 'Atrasadas', en_curso: 'En curso', pendiente: 'Pendientes', completada: 'Completadas' };
export const TEXTO_ACTIVIDAD: Record<EstadoActividad, string> = { atrasada: 'Atrasada', en_curso: 'En curso', pendiente: 'Pendiente', completada: 'Completada' };
export const ORDEN_PRIORIDAD: Record<EstadoActividad, number> = { atrasada: 0, en_curso: 1, pendiente: 2, completada: 3 };

/** Hitos que se dibujan como rombo en el diagrama. */
export const HITOS_VISIBLES: ReadonlySet<TipoHito> = new Set(['consulta_capacidad', 'obra_terminada', 'ingreso_cfe', 'dictamen_uvie', 'contrato_firmado', 'interconexion']);
export const NOMBRE_HITO: Record<TipoHito, string> = {
  inicio_proyecto: 'Inicio del proyecto', consulta_capacidad: 'Consulta de capacidad', acopio_completo: 'Acopio completo', validacion_g2: 'Validación G2',
  obra_terminada: 'Obra terminada', ingreso_cfe: 'Ingreso a CFE', dictamen_uvie: 'Dictamen UVIE', contrato_firmado: 'Contrato firmado', interconexion: 'Interconexión',
};

export interface FilaActividad {
  clave: string;
  evaluada: ActividadEvaluada;
  hito: TipoHito | null;
  folio: string;
  proyecto: string;
  proyectoId: string;
}

export interface GrupoProyecto {
  folio: string;
  nombre: string;
  proyectoId: string;
  etapa: CompuertaId | null;
  /** Actividades que pasan los filtros. */
  filas: FilaActividad[];
  /** Del proyecto completo, sin filtros. */
  total: number;
  completadas: number;
  atrasadas: number;
}

export interface FiltrosCronograma { estado: FiltroEstado; folio: string; compuerta: string }

export function agruparCronograma(items: readonly ItemCartera[], f: FiltrosCronograma): GrupoProyecto[] {
  const pasa = (e: EstadoActividad) => f.estado === 'todas' || (f.estado === 'abiertas' ? e !== 'completada' : e === f.estado);
  const grupos: GrupoProyecto[] = [];
  for (const { proyecto: p, analisis: a } of items) {
    if (f.folio !== 'todos' && p.folio !== f.folio) continue;
    const todas = a.seguimiento.actividades;
    const filas = todas.filter((e) => pasa(e.estado) && (f.compuerta === 'todas' || e.actividad.compuerta === f.compuerta))
      .sort((x, y) => x.actividad.inicioPlan.localeCompare(y.actividad.inicioPlan))
      .map((e): FilaActividad => ({ clave: `${p.id}:${e.actividad.id}`, evaluada: e, hito: p.hitos?.find((h) => h.id === e.actividad.id)?.tipo ?? null, folio: p.folio, proyecto: p.nombre, proyectoId: p.id }));
    if (!filas.length) continue;
    grupos.push({
      folio: p.folio, nombre: p.nombre, proyectoId: p.id, etapa: compuertaActual(p), filas,
      total: todas.length, completadas: todas.filter((e) => e.estado === 'completada').length, atrasadas: todas.filter((e) => e.estado === 'atrasada').length,
    });
  }
  return grupos;
}

export type OrdenLista = 'prioridad' | 'fecha' | 'fecha-desc';

/** Prioridad = atrasadas, en curso, pendientes y completadas; dentro de cada grupo, por fecha comprometida. */
export function ordenarFilas(filas: readonly FilaActividad[], orden: OrdenLista): FilaActividad[] {
  const fecha = (x: FilaActividad, y: FilaActividad) => x.evaluada.actividad.finPlan.localeCompare(y.evaluada.actividad.finPlan);
  return [...filas].sort(orden === 'fecha' ? fecha : orden === 'fecha-desc' ? (x, y) => fecha(y, x) : (x, y) => ORDEN_PRIORIDAD[x.evaluada.estado] - ORDEN_PRIORIDAD[y.evaluada.estado] || fecha(x, y));
}

/** Porcentaje de actividades completadas (no mide avance físico). null si no hay actividades. */
export const porcentajeCompletadas = (completadas: number, total: number): number | null => (total > 0 ? Math.round((completadas / total) * 100) : null);

/** Proyecto que se abre al entrar: el primero con atrasos o, si no hay, el primero. */
export const abiertoInicial = (grupos: readonly GrupoProyecto[]): string | null => (grupos.find((g) => g.atrasadas > 0) ?? grupos[0])?.folio ?? null;

// ───────── Escala temporal ─────────
export type Escala = 'dias' | 'semanas' | 'meses';
export const ESCALAS: Record<Escala, { texto: string; pxDia: number; salto: number }> = {
  dias: { texto: 'Días', pxDia: 36, salto: 7 },
  semanas: { texto: 'Semanas', pxDia: 14, salto: 28 },
  meses: { texto: 'Meses', pxDia: 4.5, salto: 91 },
};
const ANCHO_MINIMO = 900;
const utc = (f: string) => new Date(f + 'T12:00:00Z');
const formato = (f: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-MX', { ...o, timeZone: 'UTC' }).format(utc(f));
const inicialMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const diaSemana = (f: string) => utc(f).getUTCDay();

export interface Tramo { fecha: string; etiqueta: string; x: number; ancho: number }
export interface LineaTiempo { desde: string; hasta: string; ancho: number; pxDia: number; superiores: Tramo[]; marcas: Tramo[]; finesDeSemana: number[]; x: (f: string) => number }

export function lineaDeTiempo(filas: readonly FilaActividad[], hoy: string, escala: Escala): LineaTiempo {
  const fechas = [hoy, ...filas.flatMap(({ evaluada: { actividad: a } }) => [a.inicioPlan, a.finPlan, a.finReal ?? a.finPlan])].sort();
  const { pxDia, salto } = ESCALAS[escala];
  let desde = sumarDias(fechas[0]!, -salto);
  desde = escala === 'meses' ? desde.slice(0, 7) + '-01' : sumarDias(desde, -((diaSemana(desde) + 6) % 7));
  let hasta = sumarDias(fechas.at(-1)!, salto);
  if ((diasEntre(desde, hasta) + 1) * pxDia < ANCHO_MINIMO) hasta = sumarDias(desde, Math.ceil(ANCHO_MINIMO / pxDia) - 1);
  const total = diasEntre(desde, hasta) + 1;
  const dias = Array.from({ length: total }, (_, i) => sumarDias(desde, i));
  const x = (f: string) => diasEntre(desde, f) * pxDia;
  const tramos = (inicios: string[], etiqueta: (f: string) => string): Tramo[] => inicios.map((f, i) => ({ fecha: f, etiqueta: etiqueta(f), x: x(f), ancho: (i + 1 < inicios.length ? x(inicios[i + 1]!) : total * pxDia) - x(f) }));
  const cambiaMes = dias.filter((f, i) => i === 0 || f.endsWith('-01'));
  const superiores = escala === 'meses'
    ? tramos(dias.filter((f, i) => i === 0 || f.endsWith('-01-01')), (f) => f.slice(0, 4))
    : tramos(cambiaMes, (f) => inicialMayuscula(formato(f, { month: 'long', year: 'numeric' })));
  const marcas = escala === 'dias' ? tramos(dias, (f) => String(Number(f.slice(8))))
    : escala === 'semanas' ? tramos(dias.filter((f) => diaSemana(f) === 1), (f) => formato(f, { day: 'numeric', month: 'short' }))
      : tramos(cambiaMes, (f) => formato(f, { month: 'short' }));
  const finesDeSemana = escala === 'meses' ? [] : dias.filter((f) => diaSemana(f) === 6).map(x);
  return { desde, hasta, ancho: total * pxDia, pxDia, superiores, marcas, finesDeSemana, x };
}

export interface Barra { x: number; ancho: number }
export interface Geometria { plan: Barra; real: Barra | null; retraso: Barra | null; hito: number | null }

/** Barras de una actividad. «Ejecutado» solo existe si hay fin real; el retraso corre hasta el fin real o hasta hoy. */
export function geometria(f: FilaActividad, t: LineaTiempo, hoy: string): Geometria {
  const { actividad: a, estado, diasRetraso } = f.evaluada;
  const barra = (i: string, fin: string): Barra => ({ x: t.x(i), ancho: Math.max(6, t.x(sumarDias(fin, 1)) - t.x(i)) });
  return {
    plan: barra(a.inicioPlan, a.finPlan),
    real: a.finReal ? barra(a.inicioPlan, a.finReal < a.finPlan ? a.finReal : a.finPlan) : null,
    retraso: diasRetraso > 0 ? barra(sumarDias(a.finPlan, 1), estado === 'completada' ? a.finReal! : hoy) : null,
    hito: f.hito && HITOS_VISIBLES.has(f.hito) ? t.x(a.finReal ?? a.finPlan) + t.pxDia / 2 : null,
  };
}

export const fechaTecnica = (f: string): string => formato(f, { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '');

export function descripcionActividad(f: FilaActividad): string {
  const { actividad: a, estado, diasRetraso } = f.evaluada;
  return `${a.nombre}: planeado ${a.inicioPlan} a ${a.finPlan}; ${a.finReal ? `terminado ${a.finReal}` : estado === 'atrasada' ? `atrasada ${diasRetraso} días` : estado === 'en_curso' ? 'en curso' : 'pendiente'}`;
}
