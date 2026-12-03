/** Indicadores de captación calculados solo a partir de registros. Sin datos suficientes se devuelve null, nunca un cero inventado. */
import { ESTADOS_COMERCIALES, NOMBRE_ESTADO, NOMBRE_MOTIVO, type EstadoComercial, type MotivoConsulta, type Solicitud } from './solicitud';

export type TipoEvento = 'visita' | 'inicio' | 'paso' | 'envio' | 'primera_atencion' | 'contacto' | 'conversion' | 'encuesta';
export const EVENTOS_PUBLICOS: readonly TipoEvento[] = ['visita', 'inicio', 'paso'];
/** Sin datos personales: solo una sesión aleatoria del formulario (o la referencia PRE), el tipo, el paso y la fecha. */
export interface EventoCaptacion { sesion: string; tipo: TipoEvento; paso: number | null; fecha: string }
export type Claridad = 'si' | 'parcialmente' | 'no';
export interface Encuesta { referencia: string; facilidad: number; claridad: Claridad | null; comentario: string; fecha: string }
export const PASOS_FORMULARIO = ['Tu idea', 'Tu instalación', 'Tu etapa', 'Tus datos'] as const;
export const NOMBRE_CLARIDAD: Record<Claridad, string> = { si: 'Sí', parcialmente: 'Parcialmente', no: 'No' };

export function validarEncuesta(b: Record<string, unknown> | null | undefined): Pick<Encuesta, 'facilidad' | 'claridad' | 'comentario'> | null {
  if (!b || !Number.isInteger(b.facilidad) || (b.facilidad as number) < 1 || (b.facilidad as number) > 5) return null;
  const claridad = b.claridad === 'si' || b.claridad === 'parcialmente' || b.claridad === 'no' ? b.claridad : null;
  const comentario = typeof b.comentario === 'string' && b.comentario.length <= 600 ? b.comentario.trim() : '';
  return { facilidad: b.facilidad as number, claridad, comentario };
}

export interface Periodo { desde: string | null; hasta: string }
export const dia = (iso: string): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Hermosillo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
export const enPeriodo = (iso: string, p: Periodo): boolean => { const d = dia(iso); return d <= p.hasta && (p.desde === null || d >= p.desde); };

export const PENDIENTES: readonly EstadoComercial[] = ['nueva', 'en_evaluacion'];
export const SEGUIMIENTO: readonly EstadoComercial[] = ['contactada', 'en_seguimiento'];

export interface Valor { etiqueta: string; valor: number | null; clave?: string }
export interface Metricas {
  recibidas: number; pendientes: number; enSeguimiento: number; convertidas: number; cerradas: number;
  finalizacion: { pct: number | null; completados: number; iniciados: number };
  conversion: number | null;
  respuesta: { horas: number | null; atendidas: number; sinContacto: number; tramos: Valor[] };
  satisfaccion: { promedio: number | null; respuestas: number; escala: Valor[]; claridad: Valor[]; comentarios: string[] };
  embudo: Valor[];
  serie: Valor[];
  motivos: Valor[];
  estados: Valor[];
  abandono: { paso: string; llegaron: number; abandonaron: number; pct: number | null }[];
}

const porcentaje = (n: number, total: number): number | null => (total > 0 ? Math.round((n / total) * 100) : null);
const horas = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 3_600_000);

/** Agrupa por día, semana o mes según lo que abarque el periodo. */
function serieDe(fechas: string[], p: Periodo): Valor[] {
  if (fechas.length === 0) return [];
  const dias = fechas.map(dia).sort();
  const desde = p.desde ?? dias[0]!;
  const total = Math.round((Date.parse(p.hasta) - Date.parse(desde)) / 86_400_000) + 1;
  const modo = total <= 31 ? 'dia' : total <= 140 ? 'semana' : 'mes';
  const inicio = (d: string) => {
    if (modo === 'mes') return d.slice(0, 7) + '-01';
    if (modo === 'dia') return d;
    const f = new Date(d + 'T12:00:00Z'); f.setUTCDate(f.getUTCDate() - ((f.getUTCDay() + 6) % 7)); return f.toISOString().slice(0, 10);
  };
  const cubos = new Map<string, number>();
  for (let t = Date.parse(desde + 'T12:00:00Z'); t <= Date.parse(p.hasta + 'T12:00:00Z'); t += 86_400_000) cubos.set(inicio(new Date(t).toISOString().slice(0, 10)), 0);
  for (const d of dias) { const k = inicio(d); if (cubos.has(k)) cubos.set(k, cubos.get(k)! + 1); }
  const formato = new Intl.DateTimeFormat('es-MX', modo === 'mes' ? { month: 'short', year: '2-digit', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return [...cubos].map(([k, v]) => ({ etiqueta: (modo === 'semana' ? 'Sem. ' : '') + formato.format(new Date(k + 'T12:00:00Z')), valor: v, clave: k }));
}

export function calcularMetricas(solicitudes: readonly Solicitud[], eventos: readonly EventoCaptacion[], encuestas: readonly Encuesta[], p: Periodo): Metricas {
  const propias = solicitudes.filter((s) => enPeriodo(s.creadaEn, p));
  const ev = eventos.filter((e) => enPeriodo(e.fecha, p));
  const enc = encuestas.filter((e) => enPeriodo(e.fecha, p));
  const sesiones = (tipo: TipoEvento, paso?: number) => new Set(ev.filter((e) => e.tipo === tipo && (paso === undefined || e.paso === paso)).map((e) => e.sesion));
  const visitas = sesiones('visita'), iniciados = sesiones('inicio'), enviados = sesiones('envio');
  const completados = [...iniciados].filter((s) => enviados.has(s)).length;
  const hayFormulario = visitas.size > 0 || iniciados.size > 0;
  const contactadas = propias.filter((s) => s.contactadaEn);
  const convertidas = propias.filter((s) => s.estado === 'convertida').length;
  const tiempos = contactadas.map((s) => horas(s.creadaEn, s.contactadaEn!));
  const tramos: [string, (h: number) => boolean][] = [['Menos de 4 h', (h) => h < 4], ['4 a 24 h', (h) => h >= 4 && h < 24], ['1 a 3 días', (h) => h >= 24 && h < 72], ['Más de 3 días', (h) => h >= 72]];

  // Un paso se alcanza al iniciar (paso 1) o al completar el anterior; se abandona si no se completó (el último, si no se envió).
  const abandono = PASOS_FORMULARIO.map((paso, i) => {
    const llegaron = i === 0 ? iniciados : sesiones('paso', i - 1);
    const salieron = i === PASOS_FORMULARIO.length - 1 ? enviados : sesiones('paso', i);
    const abandonaron = [...llegaron].filter((s) => !salieron.has(s)).length;
    return { paso, llegaron: llegaron.size, abandonaron, pct: porcentaje(abandonaron, llegaron.size) };
  });

  return {
    recibidas: propias.length,
    pendientes: propias.filter((s) => PENDIENTES.includes(s.estado)).length,
    enSeguimiento: propias.filter((s) => SEGUIMIENTO.includes(s.estado)).length,
    convertidas, cerradas: propias.filter((s) => s.estado === 'cerrada').length,
    finalizacion: { pct: porcentaje(completados, iniciados.size), completados, iniciados: iniciados.size },
    conversion: porcentaje(convertidas, propias.length),
    respuesta: {
      horas: tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : null, atendidas: tiempos.length, sinContacto: propias.length - tiempos.length,
      tramos: tramos.map(([etiqueta, f]) => ({ etiqueta, valor: tiempos.filter(f).length })),
    },
    satisfaccion: {
      promedio: enc.length ? enc.reduce((a, e) => a + e.facilidad, 0) / enc.length : null, respuestas: enc.length,
      escala: [1, 2, 3, 4, 5].map((n) => ({ etiqueta: String(n), valor: enc.filter((e) => e.facilidad === n).length })),
      claridad: (Object.keys(NOMBRE_CLARIDAD) as Claridad[]).map((c) => ({ etiqueta: NOMBRE_CLARIDAD[c], valor: enc.filter((e) => e.claridad === c).length, clave: c })),
      comentarios: enc.filter((e) => e.comentario).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5).map((e) => e.comentario),
    },
    embudo: [
      { etiqueta: 'Visitas al formulario', valor: hayFormulario ? visitas.size : null },
      { etiqueta: 'Formularios iniciados', valor: hayFormulario ? iniciados.size : null },
      { etiqueta: 'Formularios completados', valor: hayFormulario ? completados : null },
      { etiqueta: 'Clientes contactados', valor: propias.length ? contactadas.length : null },
      { etiqueta: 'Oportunidades convertidas', valor: propias.length ? convertidas : null },
    ],
    serie: serieDe(propias.map((s) => s.creadaEn), p),
    motivos: (Object.keys(NOMBRE_MOTIVO) as MotivoConsulta[]).map((m) => ({ etiqueta: NOMBRE_MOTIVO[m], valor: propias.filter((s) => s.motivo === m).length, clave: m })),
    estados: ESTADOS_COMERCIALES.map((e) => ({ etiqueta: NOMBRE_ESTADO[e], valor: propias.filter((s) => s.estado === e).length, clave: e })),
    abandono,
  };
}

export const MUESTRA_MINIMA = 5;

/** Oportunidades de mejora por reglas fijas. Con pocos registros no se concluye nada. */
export function mejoras(m: Metricas, solicitudes: readonly Solicitud[], p: Periodo, ahora: string): string[] {
  const r: string[] = [];
  const propias = solicitudes.filter((s) => enPeriodo(s.creadaEn, p));
  const atrasadas = propias.filter((s) => !s.contactadaEn && PENDIENTES.includes(s.estado) && horas(s.creadaEn, ahora) > 48).length;
  if (atrasadas > 0) r.push(`${atrasadas === 1 ? 'Hay 1 solicitud' : `Hay ${atrasadas} solicitudes`} sin contacto registrado después de 48 horas.`);
  const peor = m.abandono.filter((a) => a.llegaron >= MUESTRA_MINIMA && (a.pct ?? 0) >= 20).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))[0];
  if (peor) r.push(`El paso «${peor.paso}» concentra el mayor abandono (${peor.pct}% de quienes llegan). Conviene simplificarlo.`);
  if (propias.length >= MUESTRA_MINIMA) {
    const sinTecnica = propias.filter((s) => s.potenciaKw === null || s.nivelTension === 'no_se').length;
    if (sinTecnica / propias.length >= 0.4) r.push(`${sinTecnica} de ${propias.length} solicitudes llegan sin potencia o nivel de tensión. Conviene reforzar la ayuda de esos campos.`);
  }
  if (m.satisfaccion.respuestas >= MUESTRA_MINIMA) {
    if (m.satisfaccion.promedio! < 4) r.push(`La facilidad percibida promedia ${m.satisfaccion.promedio!.toFixed(1)} de 5.`);
    const noClaro = m.satisfaccion.claridad.filter((c) => c.clave !== 'si').reduce((a, c) => a + (c.valor ?? 0), 0);
    if (noClaro / m.satisfaccion.respuestas >= 0.3) r.push('Varias personas no entendieron del todo el siguiente paso. Conviene explicarlo mejor en la confirmación.');
  }
  return r;
}

export const textoHoras = (h: number | null): string => (h === null ? 'Sin datos suficientes' : h < 48 ? `${h < 10 ? h.toFixed(1) : Math.round(h)} h` : `${(h / 24).toFixed(1)} días`);
export const textoPct = (v: number | null): string => (v === null ? 'Sin datos suficientes' : `${v}%`);
