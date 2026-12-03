/**
 * Solicitudes comerciales en demostración. 100 % ficticio y local: no escribe en Zoho ni Supabase y no envía correos.
 * Las consultas del formulario público demo (`consulta-demo`) aparecen aquí automáticamente; sobre ellas solo se guarda
 * la gestión comercial. Los ejemplos adicionales y sus métricas ilustrativas se generan a partir de la fecha ancla.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { diaDemo } from '../data/personas-demo';
import type { Claridad, Encuesta, EventoCaptacion, TipoEvento } from '../domain/solicitudes/metricas';
import {
  aplicarAccion, gestionInicial, registrarOportunidad,
  type AccionSolicitud, type DatosConsulta, type EstadoComercial, type Gestion, type MedioRegistrado, type Seguimiento, type Solicitud,
} from '../domain/solicitudes/solicitud';
import { accionesConsulta, GESTOR, leerConsulta, useConsultas, type ConsultaPreliminar, type EstadoConsulta } from './consulta-demo';

export const RESPONSABLES_DEMO = [GESTOR.nombre, 'Lic. Marco Ibarra (ficticio)', 'Ing. Sofía Luna (ficticia)'] as const;

const ESTADO_DE_CONSULTA: Record<EstadoConsulta, EstadoComercial> = {
  recibida: 'nueva', en_revision: 'en_evaluacion', info_solicitada: 'en_seguimiento', asesoria_programada: 'en_seguimiento',
  propuesta_en_preparacion: 'en_seguimiento', proyecto_formalizado: 'convertida', cerrada: 'cerrada',
};

// ───────── Consulta del formulario → solicitud ─────────
export function desdeConsulta(c: ConsultaPreliminar): Solicitud {
  const ref = c.idPreliminar;
  const estado = ESTADO_DE_CONSULTA[c.estado];
  const deIdc = c.historial.filter((m) => m.de === 'idc');
  const contacto = deIdc.find((m) => !/inició la revisión|Revisión inicial iniciada/.test(m.texto));
  const ultima = c.historial.at(-1)?.fecha ?? c.fechaSolicitud;
  return {
    referencia: ref, creadaEn: c.fechaSolicitud, version: 1,
    nombre: c.nombre, correo: c.correo, telefono: c.telefono ?? null, medioContacto: c.medioContacto, horarioContacto: c.horarioContacto, consentimientoContacto: c.consentimientoContacto,
    motivo: c.motivo, tipoInmueble: c.tipoInmueble, ubicacion: c.ubicacion, potenciaKw: c.potenciaKw, nivelTension: c.nivelTension, etapa: c.etapa, descripcion: c.descripcion,
    adjuntos: c.adjuntos.map((a) => a.nombre),
    estado, responsable: c.responsable?.nombre ?? null,
    primeraAtencionEn: deIdc[0]?.fecha ?? null, contactadaEn: contacto?.fecha ?? null, convertidaEn: estado === 'convertida' ? ultima : null,
    motivoCierre: estado === 'cerrada' ? 'Cerrada en el seguimiento simulado' : null, oportunidad: null,
    cita: c.cita ? { fecha: c.cita.fecha, hora: c.cita.hora, modalidad: c.cita.tipo } : null,
    historial: c.historial.map((m, i): Seguimiento => ({
      id: `${ref}-${m.id}`, fecha: m.fecha, tipo: i === 0 && m.de === 'sistema' ? 'recibida' : 'mensaje', texto: m.texto,
      autor: m.de === 'cliente' ? 'Interesado' : m.de === 'idc' ? 'IDC' : 'KairóVolt',
    })),
  };
}

export interface Superpuesto { gestion: Gestion; /** Estado de la consulta cuando se guardó: si cambia por fuera, manda la consulta. */ visto: EstadoConsulta }

export function combinar(c: ConsultaPreliminar, o: Superpuesto | undefined): Solicitud {
  const base = desdeConsulta(c);
  if (!o) return base;
  const g = o.gestion;
  const cambioPorFuera = c.estado !== o.visto && !g.oportunidad;
  return {
    ...base, ...g,
    estado: cambioPorFuera ? base.estado : g.estado,
    motivoCierre: cambioPorFuera ? base.motivoCierre : g.motivoCierre,
    responsable: g.responsable ?? base.responsable,
    primeraAtencionEn: g.primeraAtencionEn ?? base.primeraAtencionEn,
    contactadaEn: g.contactadaEn ?? base.contactadaEn,
    convertidaEn: g.convertidaEn ?? base.convertidaEn,
    cita: base.cita ?? g.cita,
    historial: [...base.historial, ...g.historial].sort((a, b) => a.fecha.localeCompare(b.fecha)),
  };
}

// ───────── Ejemplos ficticios ─────────
type Semilla = [nombre: string, motivo: DatosConsulta['motivo'], inmueble: DatosConsulta['tipoInmueble'], ubicacion: string, kw: number | null,
  tension: DatosConsulta['nivelTension'], etapa: DatosConsulta['etapa'], dia: number, hora: number, estado: EstadoComercial, responsable: number | null, horasContacto: number | null];

const SEMILLAS: readonly Semilla[] = [
  ['Taller Mecánico Del Valle (ficticio)', 'interconectar', 'comercial', 'Hermosillo, Sonora', 18, 'baja', 'propuesta', -1, 9, 'nueva', null, null],
  ['Rosa Elena Fimbres (ficticia)', 'asesoria', 'residencial', 'Guaymas, Sonora', null, 'no_se', 'explorando', -1, 16, 'nueva', null, null],
  ['Empacadora Río Sonora (ficticia)', 'regularizar', 'industrial', 'Caborca, Sonora', 220, 'media', 'instalado', -4, 11, 'en_evaluacion', 0, null],
  ['Julián Ochoa (ficticio)', 'interconectar', 'residencial', 'Hermosillo, Sonora', 6, 'baja', 'instalacion', -6, 10, 'contactada', 1, 3],
  ['Clínica Santa Clara (ficticia)', 'interconectar', 'comercial', 'Ciudad Obregón, Sonora', 45, 'media', 'propuesta', -9, 13, 'en_seguimiento', 2, 20],
  ['Mariana Quijada (ficticia)', 'asesoria', 'residencial', 'Hermosillo, Sonora', null, 'baja', 'explorando', -12, 18, 'cerrada', 1, 40],
  ['Hotel Mirador del Desierto (ficticio)', 'interconectar', 'comercial', 'Puerto Peñasco, Sonora', 90, 'media', 'propuesta', -15, 9, 'convertida', 0, 2],
  ['Agropecuaria Los Álamos (ficticia)', 'regularizar', 'industrial', 'Navojoa, Sonora', 150, 'media', 'instalado', -19, 12, 'en_seguimiento', 2, 30],
  ['Colegio Horizonte (ficticio)', 'interconectar', 'otro', 'Nogales, Sonora', 60, 'no_se', 'propuesta', -24, 10, 'convertida', 1, 6],
  ['Pedro Armenta (ficticio)', 'regularizar', 'residencial', 'Hermosillo, Sonora', 8, 'baja', 'instalado', -28, 15, 'contactada', 0, 22],
  ['Ferretería La Industrial (ficticia)', 'interconectar', 'comercial', 'Hermosillo, Sonora', 30, 'baja', 'instalacion', -33, 11, 'convertida', 2, 4],
  ['Lucía Barceló (ficticia)', 'asesoria', 'residencial', 'San Carlos, Sonora', null, 'no_se', 'explorando', -41, 17, 'cerrada', 0, 96],
  ['Maquiladora Norte 7 (ficticia)', 'interconectar', 'industrial', 'Agua Prieta, Sonora', 300, 'media', 'propuesta', -47, 9, 'convertida', 0, 5],
  ['Café Tres Soles (ficticio)', 'asesoria', 'comercial', 'Álamos, Sonora', 12, 'baja', 'explorando', -55, 13, 'cerrada', 1, 50],
];

const masHoras = (iso: string, h: number) => new Date(Date.parse(iso) + h * 3_600_000).toISOString();
const refDe = (i: number) => `PRE-2026-${101 + i}`;

function sembrar([nombre, motivo, tipoInmueble, ubicacion, potenciaKw, nivelTension, etapa, d, hora, estado, resp, hc]: Semilla, i: number): Solicitud {
  const referencia = refDe(i);
  const creadaEn = diaDemo(d, hora);
  const responsable = resp === null ? null : RESPONSABLES_DEMO[resp]!;
  const g = gestionInicial(referencia, creadaEn);
  const contactadaEn = hc === null ? null : masHoras(creadaEn, hc);
  const convertidaEn = estado === 'convertida' ? masHoras(creadaEn, hc! + 72) : null;
  const nota = (n: number, fecha: string, tipo: Seguimiento['tipo'], texto: string): Seguimiento => ({ id: `${referencia}-s${n}`, fecha, tipo, texto, autor: responsable ?? 'IDC' });
  const motivoCierre = estado === 'cerrada' ? (hc! > 72 ? 'Sin respuesta del interesado' : 'No requiere el servicio') : null;
  const historial = [...g.historial];
  if (responsable) historial.push(nota(1, masHoras(creadaEn, 1), 'asignacion', `Responsable asignado: ${responsable}.`));
  if (contactadaEn) historial.push(nota(2, contactadaEn, 'contacto', 'Llamada: se platicó la necesidad (registro ficticio).'));
  if (convertidaEn) historial.push(nota(3, convertidaEn, 'oportunidad', `Oportunidad simulada (demostración, sin escribir en Zoho): SIM-${7000 + i}.`));
  if (motivoCierre) historial.push(nota(4, masHoras(creadaEn, hc! + 48), 'cierre', `Cerrada sin conversión. ${motivoCierre}.`));
  return {
    referencia, creadaEn, version: 1,
    nombre, correo: `contacto${101 + i}@example.invalid`, telefono: i % 4 === 1 ? null : '+52 662 000 0000', medioContacto: (['telefono', 'correo', 'whatsapp'] as const)[i % 3]!,
    horarioContacto: i % 2 ? 'Tarde (13:00 – 17:00)' : 'Mañana (9:00 – 13:00)', consentimientoContacto: true,
    motivo, tipoInmueble, ubicacion, potenciaKw, nivelTension, etapa,
    descripcion: 'Texto ficticio de ejemplo para la demostración.', adjuntos: i % 3 === 0 ? ['recibo-ejemplo.pdf'] : [],
    estado, responsable, historial,
    primeraAtencionEn: responsable ? masHoras(creadaEn, 1) : null, contactadaEn, convertidaEn, motivoCierre,
    oportunidad: convertidaEn ? { id: `SIM-${7000 + i}`, url: null, modo: 'simulada', fecha: convertidaEn } : null,
    cita: null,
  };
}

export const EJEMPLOS: readonly Solicitud[] = SEMILLAS.map(sembrar);

/** Recorrido ilustrativo del formulario, coherente con los ejemplos: cada solicitud completó los pasos y hay sesiones que abandonaron. */
function eventosEjemplo(): EventoCaptacion[] {
  const r: EventoCaptacion[] = [];
  const sesion = (id: string, fecha: string, pasos: number, inicio: boolean, envio: boolean) => {
    const e = (tipo: TipoEvento, paso: number | null = null) => r.push({ sesion: id, tipo, paso, fecha });
    e('visita');
    if (!inicio) return;
    e('inicio');
    for (let p = 0; p < pasos; p++) e('paso', p);
    if (envio) e('envio');
  };
  EJEMPLOS.forEach((s) => sesion(`ejemplo-${s.referencia}`, s.creadaEn, 4, true, true));
  sesion('ejemplo-PRE-2026-000', diaDemo(-3, 11), 4, true, true);
  // [sesiones, ¿inició?, pasos completados]
  const abandonos: [number, boolean, number][] = [[31, false, 0], [8, true, 0], [6, true, 1], [2, true, 2], [4, true, 3]];
  let n = 0;
  for (const [cuantas, inicio, pasos] of abandonos) for (let i = 0; i < cuantas; i++, n++) sesion(`ejemplo-abandono-${n}`, diaDemo(-((n * 7) % 58) - 1, 9 + (n % 9)), pasos, inicio, false);
  return r;
}

const ENCUESTAS: readonly Encuesta[] = ([
  [0, 5, 'si', ''], [3, 4, 'si', 'Fue rápido y claro.'], [4, 5, 'si', ''], [6, 4, 'parcialmente', 'No sabía qué nivel de tensión elegir.'],
  [8, 3, 'parcialmente', ''], [10, 5, 'si', ''], [12, 4, 'si', 'Me gustaría saber en cuánto tiempo me llaman.'], [13, 2, 'no', ''],
] as [number, number, Claridad, string][]).map(([i, facilidad, claridad, comentario]) => ({ referencia: refDe(i), facilidad, claridad, comentario, fecha: EJEMPLOS[i]!.creadaEn }));

export const EVENTOS_EJEMPLO: readonly EventoCaptacion[] = eventosEjemplo();

// ───────── Almacén ─────────
interface Almacen { v: 1; ejemplos: Record<string, Solicitud>; consultas: Record<string, Superpuesto>; eventos: EventoCaptacion[]; encuestas: Encuesta[] }
const LLAVE = 'kairovolt:demo-solicitudes:v1';
const vacio = (): Almacen => ({ v: 1, ejemplos: {}, consultas: {}, eventos: [], encuestas: [] });
function cargar(): Almacen {
  try { const c = localStorage.getItem(LLAVE); if (c) { const a = JSON.parse(c) as Almacen; if (a.v === 1) return a; } } catch { /* se empieza de cero */ }
  return vacio();
}
let almacen: Almacen = cargar();
const oyentes = new Set<() => void>();
const guardar = (a: Almacen) => { almacen = a; try { localStorage.setItem(LLAVE, JSON.stringify(a)); } catch { /* sin persistencia */ } oyentes.forEach((f) => f()); };
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === LLAVE) { almacen = cargar(); oyentes.forEach((f) => f()); } });
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

type Consultas = Record<string, ConsultaPreliminar>;
function componer(a: Almacen, consultas: Consultas) {
  const solicitudes = [...Object.values(consultas).map((c) => combinar(c, a.consultas[c.idPreliminar])), ...EJEMPLOS.map((s) => a.ejemplos[s.referencia] ?? s)]
    .sort((x, y) => y.creadaEn.localeCompare(x.creadaEn));
  return { solicitudes, eventos: [...EVENTOS_EJEMPLO, ...a.eventos], encuestas: [...ENCUESTAS, ...a.encuestas] };
}

export function useSolicitudesDemo() {
  const a = useSyncExternalStore(suscribir, () => almacen);
  const { consultas } = useConsultas();
  return useMemo(() => componer(a, consultas), [a, consultas]);
}

export function leerSolicitudDemo(referencia: string): Solicitud | undefined {
  const c = leerConsulta(referencia);
  if (c) return combinar(c, almacen.consultas[referencia]);
  return almacen.ejemplos[referencia] ?? EJEMPLOS.find((s) => s.referencia === referencia);
}

const nuevoId = () => 'mod-' + Math.random().toString(36).slice(2, 10);
const contexto = () => ({ autor: 'IDC (demostración)', ahora: new Date().toISOString(), id: nuevoId });

/** Guarda la solicitud resultante. En consultas del formulario conserva solo la gestión y lo anotado desde el módulo. */
function persistir(s: Solicitud) {
  const c = leerConsulta(s.referencia);
  if (!c) { guardar({ ...almacen, ejemplos: { ...almacen.ejemplos, [s.referencia]: s } }); return; }
  const gestion: Gestion = {
    estado: s.estado, responsable: s.responsable, primeraAtencionEn: s.primeraAtencionEn, contactadaEn: s.contactadaEn, convertidaEn: s.convertidaEn,
    motivoCierre: s.motivoCierre, oportunidad: s.oportunidad, cita: s.cita, historial: s.historial.filter((h) => h.id.startsWith('mod-')),
  };
  guardar({ ...almacen, consultas: { ...almacen.consultas, [s.referencia]: { gestion, visto: c.estado } } });
}

function actual(referencia: string): Solicitud {
  const s = leerSolicitudDemo(referencia);
  if (!s) throw new Error('La solicitud de demostración ya no existe.');
  return s;
}

export type Comunicacion = { tipo: 'responder'; texto: string } | { tipo: 'pedir_info' } | { tipo: 'confirmar_asesoria' } | { tipo: 'propuesta' } | { tipo: 'formalizar' };

export const accionesSolicitudDemo = {
  aplicar(referencia: string, a: AccionSolicitud) {
    const s = aplicarAccion(actual(referencia), a, contexto()); // valida antes de tocar la consulta
    const c = leerConsulta(referencia);
    if (c) { // refleja en el seguimiento que ve el interesado (simulado)
      if (a.tipo === 'asignar') accionesConsulta.asignarIdc(referencia, a.responsable);
      if (a.tipo === 'cerrar') accionesConsulta.simularIdc(referencia, 'cerrada');
      if (a.tipo === 'estado' && (c.estado === 'cerrada' || (c.estado === 'recibida' && a.estado === 'en_evaluacion'))) accionesConsulta.simularIdc(referencia, 'en_revision');
      if (a.tipo === 'cita') accionesConsulta.agendarIdc(referencia, a.modalidad, a.fecha, a.hora);
    }
    persistir(s);
  },
  /** Conversión simulada: no escribe en Zoho. */
  oportunidad(referencia: string) {
    persistir(registrarOportunidad(actual(referencia), { id: `SIM-${Math.floor(1000 + Math.random() * 9000)}`, url: null, modo: 'simulada' }, contexto()));
  },
  /** Acciones que el interesado ve en su seguimiento (solo consultas del formulario demo). */
  comunicar(referencia: string, m: Comunicacion) {
    if (!leerConsulta(referencia)) throw new Error('Este ejemplo no tiene seguimiento de cliente.');
    let s = actual(referencia);
    if (m.tipo === 'formalizar') {
      if (s.estado !== 'convertida') throw new Error('Primero convierte la solicitud en oportunidad.');
      accionesConsulta.simularIdc(referencia, 'proyecto_formalizado');
      persistir({ ...s, historial: [...s.historial] });
      return;
    }
    if (s.estado === 'cerrada') throw new Error('La solicitud está cerrada: reábrela cambiando su estado.');
    const ctx = contexto();
    const contacto = (medio: MedioRegistrado, resumen: string) => { s = aplicarAccion(s, { tipo: 'contacto', medio, resumen }, ctx); };
    if (m.tipo === 'responder') contacto('correo', 'Respuesta enviada al seguimiento (simulada).');
    if (m.tipo === 'pedir_info') contacto('correo', 'Se pidió información adicional (simulado).');
    if (m.tipo === 'confirmar_asesoria') contacto('correo', 'Asesoría confirmada (simulado).');
    if (m.tipo === 'propuesta') contacto('correo', 'Se avisó que la propuesta está en preparación (simulado).');
    if (s.estado === 'contactada' && m.tipo !== 'responder') s = aplicarAccion(s, { tipo: 'estado', estado: 'en_seguimiento' }, ctx);
    if (m.tipo === 'responder') accionesConsulta.responderIdc(referencia, m.texto);
    else accionesConsulta.simularIdc(referencia, m.tipo === 'pedir_info' ? 'info_solicitada' : m.tipo === 'confirmar_asesoria' ? 'asesoria_programada' : 'propuesta_en_preparacion');
    persistir(s);
  },
  evento(sesion: string, tipo: TipoEvento, paso: number | null = null) {
    if (almacen.eventos.some((e) => e.sesion === sesion && e.tipo === tipo && e.paso === paso)) return;
    guardar({ ...almacen, eventos: [...almacen.eventos, { sesion, tipo, paso, fecha: new Date().toISOString() }].slice(-2000) });
  },
  /** false si esa solicitud ya respondió. */
  encuesta(e: Omit<Encuesta, 'fecha'>): boolean {
    if (almacen.encuestas.some((x) => x.referencia === e.referencia)) return false;
    guardar({ ...almacen, encuestas: [...almacen.encuestas, { ...e, fecha: new Date().toISOString() }] });
    return true;
  },
  reiniciar() { guardar(vacio()); },
};
