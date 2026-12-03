/** Persistencia de solicitudes comerciales: Supabase (migración 018) o memoria (solo con PORTAL_MODO_DEMO, para pruebas). */
import type { EventoCaptacion, Encuesta } from '../../src/domain/solicitudes/metricas';
import { gestionInicial, type DatosConsulta, type Gestion, type Solicitud } from '../../src/domain/solicitudes/solicitud';
import { SupabaseError, type ClienteSupabase } from '../supabase/cliente';

export const LIMITE_SOLICITUDES = 1000;
export const LIMITE_EVENTOS = 20_000;

export interface AlmacenSolicitudes {
  persistencia: 'supabase' | 'memoria';
  listar(): Promise<Solicitud[]>;
  obtener(referencia: string): Promise<Solicitud | null>;
  /** Idempotente por sesión del formulario: reenviar devuelve la misma solicitud. */
  crear(datos: DatosConsulta, sesion: string, codigoHash: string, ahora: string): Promise<{ referencia: string; nueva: boolean }>;
  /** false = otra persona la modificó antes (control de versión). */
  guardar(s: Solicitud, versionAnterior: number): Promise<boolean>;
  codigoDe(referencia: string): Promise<string | null>;
  /** Un mismo evento (sesión, tipo, paso) cuenta una sola vez. */
  registrarEvento(e: EventoCaptacion): Promise<void>;
  eventos(): Promise<EventoCaptacion[]>;
  /** false = esa solicitud ya respondió. */
  registrarEncuesta(e: Encuesta): Promise<boolean>;
  encuestas(): Promise<Encuesta[]>;
}

export function crearSolicitudesMemoria(): AlmacenSolicitudes {
  const solicitudes = new Map<string, { s: Solicitud; sesion: string; codigo: string }>();
  const eventos = new Map<string, EventoCaptacion>();
  const encuestas = new Map<string, Encuesta>();
  return {
    persistencia: 'memoria',
    async listar() { return [...solicitudes.values()].map((x) => x.s).sort((a, b) => b.creadaEn.localeCompare(a.creadaEn)).slice(0, LIMITE_SOLICITUDES); },
    async obtener(r) { return solicitudes.get(r)?.s ?? null; },
    async crear(datos, sesion, codigo, ahora) {
      const previa = [...solicitudes.values()].find((x) => x.sesion === sesion);
      if (previa) return { referencia: previa.s.referencia, nueva: false };
      const referencia = `PRE-${ahora.slice(0, 4)}-${String(solicitudes.size + 1).padStart(3, '0')}`;
      solicitudes.set(referencia, { s: { ...datos, ...gestionInicial(referencia, ahora), referencia, creadaEn: ahora, version: 1 }, sesion, codigo });
      return { referencia, nueva: true };
    },
    async guardar(s, version) {
      const x = solicitudes.get(s.referencia);
      if (!x || x.s.version !== version) return false;
      x.s = s;
      return true;
    },
    async codigoDe(r) { return solicitudes.get(r)?.codigo ?? null; },
    async registrarEvento(e) { const k = `${e.sesion}|${e.tipo}|${e.paso ?? -1}`; if (!eventos.has(k) && eventos.size < LIMITE_EVENTOS) eventos.set(k, e); },
    async eventos() { return [...eventos.values()]; },
    async registrarEncuesta(e) { if (encuestas.has(e.referencia)) return false; encuestas.set(e.referencia, e); return true; },
    async encuestas() { return [...encuestas.values()]; },
  };
}

interface Fila { referencia: string; creado_en: string; datos: DatosConsulta; gestion: Gestion; version: number }
const aSolicitud = (f: Fila): Solicitud => ({ ...f.datos, ...f.gestion, referencia: f.referencia, creadaEn: new Date(f.creado_en).toISOString(), version: f.version });
const separar = (s: Solicitud): Gestion => ({
  estado: s.estado, responsable: s.responsable, historial: s.historial, primeraAtencionEn: s.primeraAtencionEn, contactadaEn: s.contactadaEn,
  convertidaEn: s.convertidaEn, motivoCierre: s.motivoCierre, oportunidad: s.oportunidad, cita: s.cita,
});
const q = encodeURIComponent;
const COLUMNAS = 'referencia,creado_en,datos,gestion,version';

export function crearSolicitudesSupabase(sb: ClienteSupabase): AlmacenSolicitudes {
  const una = async (filtro: string) => (await sb.rest<Fila[]>('GET', `/solicitudes_comerciales?select=${COLUMNAS}&${filtro}&limit=1`))[0] ?? null;
  return {
    persistencia: 'supabase',
    async listar() { return (await sb.rest<Fila[]>('GET', `/solicitudes_comerciales?select=${COLUMNAS}&order=creado_en.desc&limit=${LIMITE_SOLICITUDES}`)).map(aSolicitud); },
    async obtener(r) { const f = await una(`referencia=eq.${q(r)}`); return f && aSolicitud(f); },
    async crear(datos, sesion, codigo, ahora) {
      try {
        const [f] = await sb.rest<{ referencia: string }[]>('POST', '/solicitudes_comerciales?select=referencia',
          { sesion, codigo_hash: codigo, datos, gestion: gestionInicial('inicio', ahora), creado_en: ahora }, 'return=representation');
        if (!f) throw new SupabaseError('Supabase no devolvió la solicitud creada.');
        return { referencia: f.referencia, nueva: true };
      } catch (e) {
        if (!(e instanceof SupabaseError) || e.codigo !== '23505') throw e;
        const previa = await una(`sesion=eq.${q(sesion)}`);
        if (!previa) throw e;
        return { referencia: previa.referencia, nueva: false };
      }
    },
    async guardar(s, version) {
      const filas = await sb.rest<unknown[]>('PATCH', `/solicitudes_comerciales?referencia=eq.${q(s.referencia)}&version=eq.${version}&select=referencia`,
        { gestion: separar(s), version: s.version, actualizado_en: new Date().toISOString() }, 'return=representation');
      return filas.length === 1;
    },
    async codigoDe(r) { return (await sb.rest<{ codigo_hash: string }[]>('GET', `/solicitudes_comerciales?select=codigo_hash&referencia=eq.${q(r)}&limit=1`))[0]?.codigo_hash ?? null; },
    async registrarEvento(e) {
      await sb.rest('POST', '/captacion_eventos?on_conflict=sesion,tipo,paso', { sesion: e.sesion, tipo: e.tipo, paso: e.paso ?? -1, creado_en: e.fecha }, 'resolution=ignore-duplicates,return=minimal');
    },
    async eventos() {
      const filas = await sb.rest<{ sesion: string; tipo: EventoCaptacion['tipo']; paso: number; creado_en: string }[]>('GET', `/captacion_eventos?select=sesion,tipo,paso,creado_en&order=creado_en.desc&limit=${LIMITE_EVENTOS}`);
      return filas.map((f) => ({ sesion: f.sesion, tipo: f.tipo, paso: f.paso < 0 ? null : f.paso, fecha: f.creado_en }));
    },
    async registrarEncuesta(e) {
      try {
        await sb.rest('POST', '/captacion_encuestas', { referencia: e.referencia, facilidad: e.facilidad, claridad: e.claridad, comentario: e.comentario || null, creado_en: e.fecha }, 'return=minimal');
        return true;
      } catch (error) {
        if (error instanceof SupabaseError && error.codigo === '23505') return false;
        throw error;
      }
    },
    async encuestas() {
      const filas = await sb.rest<{ referencia: string; facilidad: number; claridad: Encuesta['claridad']; comentario: string | null; creado_en: string }[]>('GET', '/captacion_encuestas?select=referencia,facilidad,claridad,comentario,creado_en&order=creado_en.desc&limit=2000');
      return filas.map((f) => ({ referencia: f.referencia, facilidad: f.facilidad, claridad: f.claridad, comentario: f.comentario ?? '', fecha: f.creado_en }));
    },
  };
}
