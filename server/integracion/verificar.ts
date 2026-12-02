/**
 * Comprobación de conexiones de SOLO LECTURA: ninguna llamada crea, cambia ni envía nada (la única petición que no es GET
 * es el canje del refresh token de Zoho). Los errores se devuelven sin tokens ni claves.
 */
import { SERVICIOS, type Conexion, type IdServicio, type ResultadoVerificacion } from '../../src/application/conexiones';
import type { RegistroSync } from '../../src/application/integracion/puertos';
import type { ConfigServidor } from '../config';
import type { ClienteSupabase, FetchFn } from '../supabase/cliente';
import type { ObtenerSesion } from '../zoho/auth';
import type { ClienteZoho } from '../zoho/cliente';
import { listarPortales } from '../zoho/lectura';

export const limpiarError = (e: unknown): string => (e instanceof Error ? e.message : 'Error desconocido')
  .replace(/https?:\/\/\S+/g, '[dirección]').replace(/[A-Za-z0-9._-]{24,}/g, '[oculto]').slice(0, 220);

export interface Dependencias {
  config: ConfigServidor;
  cli: ClienteZoho | null;
  sb: ClienteSupabase | null;
  obtenerSesion: ObtenerSesion | null;
  fetchFn: FetchFn;
  ahora: () => number;
  registros: () => Promise<readonly RegistroSync[]>;
}

type Parte = { configurado: boolean } & Partial<Pick<Conexion, 'autenticado' | 'lecturaVerificada' | 'detalle' | 'pendientes'>>;

async function probar(f: () => Promise<unknown>): Promise<{ ok: boolean; detalle: string | null }> {
  try { await f(); return { ok: true, detalle: null }; } catch (e) { return { ok: false, detalle: limpiarError(e) }; }
}

export async function verificarConexiones(d: Dependencias): Promise<ResultadoVerificacion> {
  const { config, cli, sb } = d;
  const partes = {} as Record<IdServicio, Parte>;

  const sesion = d.obtenerSesion ? await probar(d.obtenerSesion) : null;
  const zoho = async (configurado: boolean, falta: string[], leer: () => Promise<unknown>): Promise<Parte> => {
    if (!cli || !configurado) return { configurado: false, pendientes: falta };
    if (!sesion?.ok) return { configurado: true, autenticado: false, detalle: sesion?.detalle ?? null };
    const r = await probar(leer);
    return { configurado: true, autenticado: true, lecturaVerificada: r.ok, detalle: r.detalle };
  };
  const credenciales = ['Configurar las credenciales OAuth de Zoho en el servidor'];
  partes.zoho_crm = await zoho(!!cli, credenciales, () => cli!.crm('GET', '/crm/v6/Deals?fields=Deal_Name&per_page=1'));
  partes.zoho_projects = await zoho(!!cli?.portalId, cli ? ['Configurar ZOHO_PROJECTS_PORTAL_ID'] : credenciales, () => listarPortales(cli!));
  const carpeta = config.zoho?.workdriveRootId ?? null;
  partes.zoho_workdrive = await zoho(!!carpeta, ['Configurar ZOHO_WORKDRIVE_ROOT_FOLDER_ID y autorizar el alcance de WorkDrive'], () => cli!.workdrive('GET', `/files/${encodeURIComponent(carpeta!)}`));

  if (!sb || !config.supabase) {
    const falta = ['Configurar SUPABASE_URL y SUPABASE_SECRET_KEY'];
    partes.supabase_auth = { configurado: false, pendientes: falta };
    partes.supabase_db = { configurado: false, pendientes: falta };
    partes.supabase_storage = { configurado: false, pendientes: falta };
  } else {
    const { url, publishableKey, secretKey } = config.supabase;
    const get = async (ruta: string, apikey: string) => {
      const r = await d.fetchFn(url + ruta, { method: 'GET', headers: { apikey } });
      if (!r.ok) throw new Error(`Supabase respondió ${r.status}`);
    };
    if (!publishableKey) partes.supabase_auth = { configurado: false, pendientes: ['Configurar SUPABASE_PUBLISHABLE_KEY'] };
    else {
      const r = await probar(() => get('/auth/v1/settings', publishableKey));
      partes.supabase_auth = { configurado: true, lecturaVerificada: r.ok, detalle: r.detalle, pendientes: ['El inicio de sesión con contraseña solo se comprueba al entrar'] };
    }
    const db = await probar(() => sb.rest('GET', '/perfiles?select=id&limit=1'));
    partes.supabase_db = { configurado: true, autenticado: db.ok, lecturaVerificada: db.ok, detalle: db.detalle };
    const st = await probar(() => get('/storage/v1/bucket', secretKey));
    partes.supabase_storage = { configurado: true, autenticado: st.ok, lecturaVerificada: st.ok, detalle: st.detalle };
  }

  partes.correo = config.correoConfigurado
    ? { configurado: true, detalle: 'Configurado. No se comprueba para no enviar mensajes.', pendientes: ['Programar el proceso de la cola de correo y verificar un envío autorizado'] }
    : { configurado: false, pendientes: ['Configurar PORTAL_RESEND_API_KEY, PORTAL_CORREO_DESDE y APP_URL'] };
  partes.whatsapp = { configurado: false, pendientes: ['No existe integración: requiere una cuenta oficial de WhatsApp Business y su desarrollo'] };

  const registros = await d.registros().catch((): RegistroSync[] => []);
  const ultima = (destino: string) => registros.filter((r) => r.estado === 'ok' && r.destino === destino).map((r) => r.creadoEn).sort().at(-1) ?? null;
  const ESCRITURAS: Partial<Record<IdServicio, string>> = { zoho_crm: 'crm', zoho_projects: 'projects', zoho_workdrive: 'workdrive' };

  return {
    comprobadoEn: new Date(d.ahora()).toISOString(),
    conexiones: SERVICIOS.map((s): Conexion => {
      const destino = ESCRITURAS[s.id];
      return { ...s, autenticado: null, lecturaVerificada: null, detalle: null, pendientes: [], ultimaEscritura: destino ? ultima(destino) : null, ...partes[s.id] };
    }),
  };
}
