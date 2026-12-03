/**
 * Solicitud comercial: una consulta inicial del formulario público y su seguimiento por IDC. NO es un proyecto ni genera
 * folio KV. Reglas puras y compartidas por la demostración (navegador) y el modo real (servidor).
 */

export type MotivoConsulta = 'interconectar' | 'regularizar' | 'asesoria';
export type TipoInmueble = 'residencial' | 'comercial' | 'industrial' | 'otro';
export type NivelTension = 'baja' | 'media' | 'no_se';
export type EtapaInteresado = 'explorando' | 'propuesta' | 'instalacion' | 'instalado';
export type MedioContacto = 'correo' | 'telefono' | 'whatsapp';
export type EstadoComercial = 'nueva' | 'en_evaluacion' | 'contactada' | 'en_seguimiento' | 'convertida' | 'cerrada';
export type MedioRegistrado = MedioContacto | 'presencial';
export type ModalidadAsesoria = 'telefonica' | 'virtual' | 'presencial';

export const ESTADOS_COMERCIALES: readonly EstadoComercial[] = ['nueva', 'en_evaluacion', 'contactada', 'en_seguimiento', 'convertida', 'cerrada'];
export const NOMBRE_ESTADO: Record<EstadoComercial, string> = {
  nueva: 'Nueva', en_evaluacion: 'En evaluación', contactada: 'Contactada', en_seguimiento: 'En seguimiento', convertida: 'Convertida', cerrada: 'Cerrada sin conversión',
};
export const NOMBRE_MOTIVO: Record<MotivoConsulta, string> = { interconectar: 'Interconexión solar', regularizar: 'Regularización', asesoria: 'Asesoría' };
export const NOMBRE_INMUEBLE: Record<TipoInmueble, string> = { residencial: 'Residencial', comercial: 'Comercial', industrial: 'Industrial', otro: 'Otro' };
export const NOMBRE_TENSION: Record<NivelTension, string> = { baja: 'Baja tensión', media: 'Media tensión', no_se: 'No lo sabe' };
export const NOMBRE_ETAPA: Record<EtapaInteresado, string> = {
  explorando: 'Explorando opciones', propuesta: 'Ya tiene propuesta o cotización', instalacion: 'Sistema en instalación', instalado: 'Sistema instalado',
};
export const NOMBRE_MEDIO: Record<MedioRegistrado, string> = { correo: 'Correo', telefono: 'Llamada', whatsapp: 'WhatsApp', presencial: 'En persona' };
export const MOTIVOS_CIERRE = ['Sin respuesta del interesado', 'No requiere el servicio', 'Fuera de cobertura', 'Eligió otra opción', 'Solicitud duplicada', 'Otro'] as const;

export interface DatosConsulta {
  nombre: string; correo: string; telefono: string | null; medioContacto: MedioContacto; horarioContacto: string; consentimientoContacto: boolean;
  motivo: MotivoConsulta; tipoInmueble: TipoInmueble; ubicacion: string; potenciaKw: number | null; nivelTension: NivelTension;
  etapa: EtapaInteresado; descripcion: string;
  /** Solo nombres: el contenido de los archivos no se guarda con la solicitud. */
  adjuntos: string[];
}

export type TipoSeguimiento = 'recibida' | 'asignacion' | 'estado' | 'nota' | 'contacto' | 'mensaje' | 'cita' | 'oportunidad' | 'cierre';
export interface Seguimiento { id: string; fecha: string; tipo: TipoSeguimiento; texto: string; autor: string }
export interface Oportunidad { id: string; url: string | null; modo: 'vinculada' | 'creada' | 'simulada'; fecha: string }
export interface Cita { fecha: string; hora: string; modalidad: ModalidadAsesoria }

export interface Gestion {
  estado: EstadoComercial;
  responsable: string | null;
  historial: Seguimiento[];
  /** Primera acción de IDC sobre la solicitud. */
  primeraAtencionEn: string | null;
  /** Primer contacto registrado con el interesado. */
  contactadaEn: string | null;
  convertidaEn: string | null;
  motivoCierre: string | null;
  oportunidad: Oportunidad | null;
  cita: Cita | null;
}
export interface Solicitud extends DatosConsulta, Gestion { referencia: string; creadaEn: string; version: number }

export const gestionInicial = (referencia: string, creadaEn: string): Gestion => ({
  estado: 'nueva', responsable: null, primeraAtencionEn: null, contactadaEn: null, convertidaEn: null, motivoCierre: null, oportunidad: null, cita: null,
  historial: [{ id: `${referencia}-0`, fecha: creadaEn, tipo: 'recibida', texto: 'Consulta recibida desde el formulario público.', autor: 'KairóVolt' }],
});

// ───────── Entrada pública ─────────
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uno = <T extends string>(lista: Record<T, string>, v: unknown): T | null => (typeof v === 'string' && Object.hasOwn(lista, v) ? (v as T) : null);
const texto = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v.trim() : null);

/** Valida lo que llega del formulario. Devuelve solo los campos conocidos; null si algo obligatorio falta o excede. */
export function validarConsulta(b: Record<string, unknown> | null | undefined): DatosConsulta | null {
  if (!b) return null;
  const nombre = texto(b.nombre, 120), correo = texto(b.correo, 254), ubicacion = texto(b.ubicacion, 160);
  const telefono = texto(b.telefono ?? '', 40), horario = texto(b.horarioContacto ?? '', 60), descripcion = texto(b.descripcion ?? '', 1500);
  const motivo = uno(NOMBRE_MOTIVO, b.motivo), tipoInmueble = uno(NOMBRE_INMUEBLE, b.tipoInmueble), nivelTension = uno(NOMBRE_TENSION, b.nivelTension);
  const etapa = uno(NOMBRE_ETAPA, b.etapa);
  const medio = b.medioContacto === 'correo' || b.medioContacto === 'telefono' || b.medioContacto === 'whatsapp' ? b.medioContacto : null;
  const potencia = b.potenciaKw === null || b.potenciaKw === undefined ? null : typeof b.potenciaKw === 'number' && b.potenciaKw > 0 && b.potenciaKw <= 100_000 ? b.potenciaKw : undefined;
  if (!nombre || !correo || !CORREO.test(correo) || !ubicacion || telefono === null || horario === null || descripcion === null
    || !motivo || !tipoInmueble || !nivelTension || !etapa || !medio || potencia === undefined || b.consentimientoContacto !== true) return null;
  const adjuntos = Array.isArray(b.adjuntos) ? b.adjuntos.filter((a): a is string => typeof a === 'string' && a.length <= 160).slice(0, 10) : [];
  return {
    nombre, correo, telefono: telefono || null, medioContacto: medio, horarioContacto: horario, consentimientoContacto: true,
    motivo, tipoInmueble, ubicacion, potenciaKw: potencia, nivelTension, etapa, descripcion, adjuntos,
  };
}

// ───────── Gestión comercial ─────────
export type AccionSolicitud =
  | { tipo: 'asignar'; responsable: string }
  | { tipo: 'estado'; estado: 'en_evaluacion' | 'contactada' | 'en_seguimiento' }
  | { tipo: 'nota'; texto: string }
  | { tipo: 'contacto'; medio: MedioRegistrado; resumen: string }
  | { tipo: 'cita'; fecha: string; hora: string; modalidad: ModalidadAsesoria }
  | { tipo: 'cerrar'; motivo: string; detalle: string };

export class AccionInvalida extends Error {}

/** Lee una acción de una petición; null si no es válida. */
export function leerAccion(b: Record<string, unknown> | null | undefined): AccionSolicitud | null {
  const t = (v: unknown, max = 800) => (typeof v === 'string' && v.trim() !== '' && v.length <= max ? v.trim() : null);
  if (!b) return null;
  if (b.tipo === 'asignar') { const r = t(b.responsable, 120); return r ? { tipo: 'asignar', responsable: r } : null; }
  if (b.tipo === 'estado') return b.estado === 'en_evaluacion' || b.estado === 'contactada' || b.estado === 'en_seguimiento' ? { tipo: 'estado', estado: b.estado } : null;
  if (b.tipo === 'nota') { const n = t(b.texto); return n ? { tipo: 'nota', texto: n } : null; }
  if (b.tipo === 'contacto') { const medio = uno(NOMBRE_MEDIO, b.medio); const r = t(b.resumen); return medio && r ? { tipo: 'contacto', medio, resumen: r } : null; }
  if (b.tipo === 'cita') {
    const modalidad = b.modalidad === 'telefonica' || b.modalidad === 'virtual' || b.modalidad === 'presencial' ? b.modalidad : null;
    return modalidad && typeof b.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) && typeof b.hora === 'string' && /^\d{2}:\d{2}$/.test(b.hora)
      ? { tipo: 'cita', fecha: b.fecha, hora: b.hora, modalidad } : null;
  }
  if (b.tipo === 'cerrar') {
    const motivo = MOTIVOS_CIERRE.find((m) => m === b.motivo);
    const detalle = typeof b.detalle === 'string' && b.detalle.length <= 500 ? b.detalle.trim() : '';
    return motivo && (motivo !== 'Otro' || detalle) ? { tipo: 'cerrar', motivo, detalle } : null;
  }
  return null;
}

interface Contexto { autor: string; ahora: string; id: () => string }

function anotar(s: Solicitud, c: Contexto, tipo: TipoSeguimiento, nota: string, cambios: Partial<Gestion>): Solicitud {
  return {
    ...s, ...cambios, primeraAtencionEn: s.primeraAtencionEn ?? c.ahora, version: s.version + 1,
    historial: [...s.historial, { id: c.id(), fecha: c.ahora, tipo, texto: nota, autor: c.autor }],
  };
}

/** Aplica una acción de IDC. Convertir NO es una acción libre: solo ocurre al registrar una oportunidad confirmada. */
export function aplicarAccion(s: Solicitud, a: AccionSolicitud, c: Contexto): Solicitud {
  if (s.estado === 'cerrada' && a.tipo !== 'nota' && a.tipo !== 'estado') throw new AccionInvalida('La solicitud está cerrada: reábrela cambiando su estado.');
  if (a.tipo === 'asignar') return anotar(s, c, 'asignacion', `Responsable asignado: ${a.responsable}.`, { responsable: a.responsable });
  if (a.tipo === 'nota') return anotar(s, c, 'nota', a.texto, {});
  if (a.tipo === 'contacto') {
    return anotar(s, c, 'contacto', `${NOMBRE_MEDIO[a.medio]}: ${a.resumen}`,
      { contactadaEn: s.contactadaEn ?? c.ahora, estado: s.estado === 'nueva' || s.estado === 'en_evaluacion' ? 'contactada' : s.estado });
  }
  if (a.tipo === 'cita') {
    return anotar(s, c, 'cita', `Asesoría ${a.modalidad} el ${a.fecha} a las ${a.hora}.`,
      { cita: { fecha: a.fecha, hora: a.hora, modalidad: a.modalidad }, estado: s.estado === 'convertida' ? s.estado : 'en_seguimiento' });
  }
  if (a.tipo === 'estado') {
    if (s.estado === 'convertida') throw new AccionInvalida('Una solicitud convertida continúa su seguimiento en Zoho CRM.');
    if (s.estado === a.estado) throw new AccionInvalida('La solicitud ya está en ese estado.');
    if (a.estado === 'contactada' && !s.contactadaEn) throw new AccionInvalida('Registra primero el contacto con el interesado.');
    return anotar(s, c, 'estado', `${s.estado === 'cerrada' ? 'Reabierta. ' : ''}Estado: ${NOMBRE_ESTADO[a.estado]}.`, { estado: a.estado, motivoCierre: null });
  }
  if (s.estado === 'convertida') throw new AccionInvalida('Una solicitud convertida no se cierra sin conversión.');
  const motivo = a.detalle ? `${a.motivo}: ${a.detalle}` : a.motivo;
  return anotar(s, c, 'cierre', `Cerrada sin conversión. ${motivo}.`, { estado: 'cerrada', motivoCierre: motivo });
}

export function registrarOportunidad(s: Solicitud, o: Omit<Oportunidad, 'fecha'>, c: Contexto): Solicitud {
  if (s.oportunidad) throw new AccionInvalida('La solicitud ya tiene una oportunidad.');
  if (s.estado === 'cerrada') throw new AccionInvalida('La solicitud está cerrada: reábrela antes de convertirla.');
  const verbo = o.modo === 'vinculada' ? 'vinculada' : o.modo === 'creada' ? 'creada' : 'simulada (demostración, sin escribir en Zoho)';
  return anotar(s, c, 'oportunidad', `Oportunidad ${verbo}: ${o.id}.`, { estado: 'convertida', convertidaEn: c.ahora, oportunidad: { ...o, fecha: c.ahora } });
}

// ───────── Evaluación preliminar y siguiente acción (reglas fijas; no evalúan viabilidad técnica) ─────────
export type Nivel = 'completo' | 'parcial' | 'pendiente';
export interface Criterio { id: string; titulo: string; nivel: Nivel; items: { texto: string; ok: boolean }[] }
export interface Evaluacion { integridad: number; criterios: Criterio[]; porConfirmar: string[] }

const nivelDe = (items: { ok: boolean }[]): Nivel => (items.every((i) => i.ok) ? 'completo' : items.some((i) => i.ok) ? 'parcial' : 'pendiente');

export function evaluarSolicitud(s: DatosConsulta): Evaluacion {
  const grupos: [string, string, [string, boolean, string][]][] = [
    ['contacto', 'Datos de contacto', [
      ['Correo electrónico', !!s.correo, 'Correo electrónico'], ['Teléfono o WhatsApp', !!s.telefono, 'Teléfono de contacto'],
      ['Consentimiento para contactar', s.consentimientoContacto, 'Consentimiento de contacto']]],
    ['necesidad', 'Necesidad identificada', [
      ['Motivo de consulta', !!s.motivo, 'Motivo de consulta'], ['Etapa actual', !!s.etapa, 'Etapa del interesado'], ['Descripción de la necesidad', !!s.descripcion, 'Detalle de lo que necesita']]],
    ['tecnica', 'Información técnica', [
      ['Potencia estimada', s.potenciaKw !== null, 'Potencia del sistema'], ['Nivel de tensión', s.nivelTension !== 'no_se', 'Nivel de tensión'],
      ['Archivos de apoyo mencionados', s.adjuntos.length > 0, 'Recibo de CFE, fotografías o cotización']]],
  ];
  const criterios = grupos.map(([id, titulo, lista]) => { const items = lista.map(([t, ok]) => ({ texto: t, ok })); return { id, titulo, items, nivel: nivelDe(items) }; });
  const todos = grupos.flatMap(([, , lista]) => lista);
  return { integridad: Math.round((todos.filter(([, ok]) => ok).length / todos.length) * 100), criterios, porConfirmar: todos.filter(([, ok]) => !ok).map(([, , p]) => p) };
}

export interface Sugerencia { titulo: string; razon: string }

export function siguienteAccion(s: Solicitud): Sugerencia {
  if (s.estado === 'convertida') return { titulo: 'Continuar el seguimiento en Zoho CRM', razon: 'La solicitud ya se convirtió en oportunidad.' };
  if (s.estado === 'cerrada') return { titulo: 'Sin acción pendiente', razon: s.motivoCierre ?? 'La solicitud está cerrada.' };
  if (!s.contactadaEn) return { titulo: 'Contactar al interesado', razon: `Aún no hay contacto registrado. Prefiere ${NOMBRE_MEDIO[s.medioContacto].toLowerCase()}${s.horarioContacto ? `, ${s.horarioContacto.toLowerCase()}` : ''}.` };
  const faltaTecnica = s.potenciaKw === null || s.nivelTension === 'no_se';
  if (faltaTecnica) return { titulo: 'Solicitar información técnica adicional', razon: 'Falta confirmar la potencia o el nivel de tensión.' };
  if (s.motivo === 'regularizar' || s.etapa === 'instalado') return { titulo: 'Revisar las características de la instalación', razon: 'El sistema ya existe: conviene revisarlo antes de proponer un camino.' };
  if (!s.cita) return { titulo: 'Agendar una asesoría', razon: 'Ya hubo contacto y está la información básica.' };
  return { titulo: 'Dar seguimiento a la asesoría', razon: 'Registra el resultado y, si procede, la oportunidad en Zoho CRM.' };
}
