/** Filtros, periodo y contenido del reporte de Solicitudes comerciales. Reglas puras, sin interfaz. */
import { dia, enPeriodo, PENDIENTES, SEGUIMIENTO, textoHoras, textoPct, type Metricas, type Periodo } from '../domain/solicitudes/metricas';
import { NOMBRE_ESTADO, NOMBRE_INMUEBLE, NOMBRE_MOTIVO, type EstadoComercial, type Solicitud } from '../domain/solicitudes/solicitud';

export type ClavePeriodo = '7' | '30' | '90' | 'todo' | 'rango';
export const PERIODOS: Record<ClavePeriodo, string> = { todo: 'Todo el historial', '7': 'Últimos 7 días', '30': 'Últimos 30 días', '90': 'Últimos 90 días', rango: 'Rango personalizado' };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function periodoDe(clave: ClavePeriodo, ahora: string, desde = '', hasta = ''): Periodo {
  const hoy = dia(ahora);
  if (clave === 'todo') return { desde: null, hasta: hoy };
  if (clave === 'rango') {
    const h = FECHA.test(hasta) ? hasta : hoy;
    const d = FECHA.test(desde) && desde <= h ? desde : null;
    return { desde: d, hasta: h };
  }
  const d = new Date(hoy + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (Number(clave) - 1));
  return { desde: d.toISOString().slice(0, 10), hasta: hoy };
}

export const fechaCorta = (iso: string): string =>
  new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Hermosillo' }).format(new Date(iso));
export const fechaHora = (iso: string): string =>
  new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Hermosillo' }).format(new Date(iso));

export const textoPeriodo = (p: Periodo): string => {
  const f = (d: string) => fechaCorta(d + 'T19:00:00Z');
  return p.desde === null ? `Todo el historial hasta el ${f(p.hasta)}` : `Del ${f(p.desde)} al ${f(p.hasta)}`;
};

export type FiltroEstado = '' | 'pendientes' | 'seguimiento' | EstadoComercial;
export interface Filtros { q: string; estado: FiltroEstado; motivo: string; inmueble: string; responsable: string }
export const SIN_RESPONSABLE = '-';

export function coincideEstado(s: Solicitud, f: FiltroEstado): boolean {
  if (f === '') return true;
  if (f === 'pendientes') return PENDIENTES.includes(s.estado);
  if (f === 'seguimiento') return SEGUIMIENTO.includes(s.estado);
  return s.estado === f;
}

const plano = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filtrar(solicitudes: readonly Solicitud[], f: Filtros, p: Periodo): Solicitud[] {
  const q = plano(f.q.trim());
  return solicitudes.filter((s) => enPeriodo(s.creadaEn, p) && coincideEstado(s, f.estado)
    && (!f.motivo || s.motivo === f.motivo) && (!f.inmueble || s.tipoInmueble === f.inmueble)
    && (!f.responsable || (f.responsable === SIN_RESPONSABLE ? s.responsable === null : s.responsable === f.responsable))
    && (!q || plano(`${s.nombre} ${s.referencia} ${s.ubicacion} ${NOMBRE_MOTIVO[s.motivo]}`).includes(q)));
}

export const responsablesDe = (solicitudes: readonly Solicitud[]): string[] =>
  [...new Set(solicitudes.flatMap((s) => (s.responsable ? [s.responsable] : [])))].sort((a, b) => a.localeCompare(b, 'es'));

export const resumenInstalacion = (s: Solicitud): string => `${NOMBRE_INMUEBLE[s.tipoInmueble]}${s.potenciaKw !== null ? ` · ${s.potenciaKw} kW` : ''}`;

export const tonoEstado: Record<EstadoComercial, 'nueva' | 'proceso' | 'ok' | 'neutro'> = {
  nueva: 'nueva', en_evaluacion: 'proceso', contactada: 'proceso', en_seguimiento: 'proceso', convertida: 'ok', cerrada: 'neutro',
};
export { NOMBRE_ESTADO };

// ───────── Reporte ─────────
export interface SeccionReporte { titulo: string; filas: [string, string][]; vacio?: string }

export function contenidoReporte(m: Metricas, oportunidadesMejora: readonly string[]): SeccionReporte[] {
  const conValor = (lista: { etiqueta: string; valor: number | null }[]): [string, string][] =>
    [...lista].filter((v) => (v.valor ?? 0) > 0).sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0)).map((v) => [v.etiqueta, String(v.valor)]);
  const abandono = m.abandono.filter((a) => a.llegaron > 0).map((a): [string, string] => [a.paso, `${a.abandonaron} de ${a.llegaron} (${textoPct(a.pct)})`]);
  return [
    { titulo: 'Captación', filas: [
      ['Solicitudes recibidas', String(m.recibidas)], ['Pendientes de atención', String(m.pendientes)], ['En seguimiento', String(m.enSeguimiento)],
      ['Finalización del formulario', m.finalizacion.pct === null ? 'Sin datos suficientes' : `${m.finalizacion.pct}% (${m.finalizacion.completados} de ${m.finalizacion.iniciados})`],
    ] },
    { titulo: 'Servicios más solicitados', filas: conValor(m.motivos), vacio: 'No hubo solicitudes en el periodo.' },
    { titulo: 'Conversión comercial', filas: [['Convertidas en oportunidad', String(m.convertidas)], ['Cerradas sin conversión', String(m.cerradas)], ['Tasa de conversión', textoPct(m.conversion)]] },
    { titulo: 'Tiempo de atención', filas: [['Promedio hasta el primer contacto', textoHoras(m.respuesta.horas)], ['Con contacto registrado', String(m.respuesta.atendidas)], ['Sin contacto registrado', String(m.respuesta.sinContacto)]] },
    { titulo: 'Experiencia de quienes consultan', filas: m.satisfaccion.respuestas === 0 ? [] : [
      ['Facilidad promedio', `${m.satisfaccion.promedio!.toFixed(1)} de 5`], ['Respuestas', String(m.satisfaccion.respuestas)],
      ['¿Entendió el siguiente paso?', m.satisfaccion.claridad.map((c) => `${c.etiqueta}: ${c.valor}`).join(' · ')],
    ], vacio: 'Sin respuestas a la encuesta en el periodo.' },
    { titulo: 'Abandono del formulario por paso', filas: abandono, vacio: 'Sin registros del formulario en el periodo.' },
    { titulo: 'Oportunidades de mejora', filas: oportunidadesMejora.map((t): [string, string] => ['•', t]), vacio: 'No se detectan señales con los datos disponibles.' },
  ];
}
