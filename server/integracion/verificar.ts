/**
 * Comprobación de conexiones de SOLO LECTURA: ninguna llamada crea, cambia ni envía nada (la única petición que no es GET
 * es el canje del refresh token de Zoho). Los errores se devuelven sin tokens ni claves.
 */
import { SERVICIOS, type Conexion, type DetalleConexion, type IdServicio, type ResultadoVerificacion } from '../../src/application/conexiones';
import type { RegistroSync } from '../../src/application/integracion/puertos';
import type { ConfigServidor } from '../config';
import type { ClienteSupabase, FetchFn } from '../supabase/cliente';
import type { ObtenerSesion } from '../zoho/auth';
import { seg, type ClienteZoho } from '../zoho/cliente';
import { extraerLista, listarPortales, texto } from '../zoho/lectura';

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

/** Áreas de la base que la aplicación usa de verdad. `limit=0`: se comprueba el acceso sin traer filas. */
const AREAS: readonly [string, string][] = [
  ['Perfiles y roles', 'perfiles'], ['Referencias de proyectos', 'referencias_externas'], ['Catálogo documental', 'requisitos_documentales'],
  ['Expedientes', 'proyectos'], ['Documentos', 'documentos'], ['Datos declarados', 'documento_datos_declarados'],
  ['Revisiones documentales', 'resoluciones_documentales'], ['Accesos del portal', 'portal_accesos'], ['Recepciones', 'portal_recepciones'],
  ['Citas', 'portal_citas'], ['Auditoría', 'auditoria_eventos'], ['Bitácora de sincronización', 'sincronizaciones'],
];

type Parte = { configurado: boolean } & Partial<Pick<Conexion, 'autenticado' | 'lecturaVerificada' | 'detalle' | 'pendientes' | 'detalles'>>;

async function probar(f: () => Promise<unknown>): Promise<{ ok: boolean; detalle: string | null }> {
  try { await f(); return { ok: true, detalle: null }; } catch (e) { return { ok: false, detalle: limpiarError(e) }; }
}

async function paso(nombre: string, f: () => Promise<string | null | void>): Promise<DetalleConexion> {
  try { return { nombre, ok: true, nota: (await f()) || null }; } catch (e) { return { nombre, ok: false, nota: limpiarError(e) }; }
}

/** `solo` limita la comprobación a esos servicios: no se llama a los demás. */
export async function verificarConexiones(d: Dependencias, solo?: readonly IdServicio[]): Promise<ResultadoVerificacion> {
  const { config, cli, sb } = d;
  const pedido = (id: IdServicio) => !solo || solo.includes(id);
  const partes: Partial<Record<IdServicio, Parte>> = {};

  const usaZoho = (['zoho_crm', 'zoho_projects', 'zoho_workdrive'] as const).some(pedido);
  const sesion = usaZoho && d.obtenerSesion ? await probar(d.obtenerSesion) : null;
  const zoho = async (configurado: boolean, falta: string[], leer: () => Promise<DetalleConexion[]>): Promise<Parte> => {
    if (!cli || !configurado) return { configurado: false, pendientes: falta };
    if (!sesion?.ok) return { configurado: true, autenticado: false, detalle: sesion?.detalle ?? null, pendientes: ['Revisar el refresh token y que las URL de Zoho correspondan al datacenter de la cuenta'] };
    const detalles = await leer();
    const falla = detalles.find((x) => x.ok === false);
    return {
      configurado: true, autenticado: true, lecturaVerificada: !falla, detalle: falla ? `${falla.nombre}: ${falla.nota}` : null, detalles,
      pendientes: falla && /scope|403|permis/i.test(falla.nota ?? '') ? ['Generar un refresh token nuevo con el permiso que falta'] : [],
    };
  };
  const credenciales = ['Configurar ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET y ZOHO_REFRESH_TOKEN en server/.env'];

  if (pedido('zoho_crm')) {
    partes.zoho_crm = await zoho(!!cli, credenciales, () => Promise.all([
      ['Tratos', 'Deals', 'Deal_Name'], ['Cuentas', 'Accounts', 'Account_Name'], ['Contactos', 'Contacts', 'Full_Name'],
    ].map(([nombre, modulo, campo]) => paso(nombre!, async () => { await cli!.crm('GET', `/crm/v6/${modulo}?fields=${campo}&per_page=1`); }))));
  }
  if (pedido('zoho_projects')) {
    partes.zoho_projects = await zoho(!!cli?.portalId, cli ? ['Configurar ZOHO_PROJECTS_PORTAL_ID'] : credenciales, async () => {
      const portal = seg(cli!.portalId!);
      const acceso = await paso('Portal configurado', async () => {
        const p = (await listarPortales(cli!)).find((x) => x.id === cli!.portalId);
        if (!p) throw new Error('El portal configurado no está entre los que ve esta cuenta.');
        return p.nombre;
      });
      let primero: string | null = null;
      const proyectos = await paso('Proyectos', async () => {
        const l = extraerLista(await cli!.projects('GET', `/api/v3/portal/${portal}/projects?index=1&range=100`), 'projects');
        primero = texto(l[0]?.id);
        return `${l.length} leído(s)`;
      });
      const tareas = primero
        ? await paso('Actividades', async () => `${extraerLista(await cli!.projects('GET', `/api/v3/portal/${portal}/projects/${seg(primero!)}/tasks?index=1&range=100`), 'tasks').length} en el primer proyecto`)
        : { nombre: 'Actividades', ok: null, nota: 'Sin proyectos donde comprobarlas' };
      return [acceso, proyectos, tareas];
    });
  }
  if (pedido('zoho_workdrive')) {
    const carpeta = config.zoho?.workdriveRootId ?? null;
    partes.zoho_workdrive = await zoho(!!carpeta, ['Configurar ZOHO_WORKDRIVE_ROOT_FOLDER_ID y autorizar el permiso de WorkDrive'],
      async () => [await paso('Carpeta raíz', async () => { await cli!.workdrive('GET', `/files/${seg(carpeta!)}`); })]);
  }

  const supabase = (['supabase_auth', 'supabase_db', 'supabase_storage'] as const).filter(pedido);
  if (supabase.length > 0 && (!sb || !config.supabase)) {
    for (const id of supabase) partes[id] = { configurado: false, pendientes: ['Configurar SUPABASE_URL y SUPABASE_SECRET_KEY en server/.env'] };
  } else if (sb && config.supabase) {
    const { url, publishableKey, secretKey } = config.supabase;
    const get = async (ruta: string, apikey: string) => {
      const r = await d.fetchFn(url + ruta, { method: 'GET', headers: { apikey } });
      if (!r.ok) throw new Error(`Supabase respondió ${r.status}`);
    };
    if (pedido('supabase_auth')) {
      if (!publishableKey) partes.supabase_auth = { configurado: false, pendientes: ['Configurar SUPABASE_PUBLISHABLE_KEY'] };
      else {
        const r = await probar(() => get('/auth/v1/settings', publishableKey));
        partes.supabase_auth = { configurado: true, lecturaVerificada: r.ok, detalle: r.detalle, pendientes: ['El inicio de sesión con contraseña solo se comprueba al entrar'] };
      }
    }
    if (pedido('supabase_db')) {
      const detalles = await Promise.all(AREAS.map(([nombre, tabla]) => paso(nombre, async () => { await sb.rest('GET', `/${tabla}?select=*&limit=0`); })));
      const fallan = detalles.filter((x) => x.ok === false);
      partes.supabase_db = {
        configurado: true, autenticado: fallan.length < detalles.length, lecturaVerificada: fallan.length === 0, detalles,
        detalle: fallan.length ? `${fallan.length} de ${detalles.length} áreas sin acceso. ${fallan[0]!.nombre}: ${fallan[0]!.nota}` : null,
      };
    }
    if (pedido('supabase_storage')) {
      const st = await probar(() => get('/storage/v1/bucket', secretKey));
      partes.supabase_storage = { configurado: true, autenticado: st.ok, lecturaVerificada: st.ok, detalle: st.detalle };
    }
  }

  if (pedido('correo')) {
    partes.correo = config.correoConfigurado
      ? { configurado: true, detalle: 'Configurado. No se comprueba para no enviar mensajes.', pendientes: ['Programar el proceso de la cola y verificar un envío autorizado'] }
      : { configurado: false, pendientes: ['Configurar PORTAL_RESEND_API_KEY, PORTAL_CORREO_DESDE y APP_URL'] };
  }

  const registros = await d.registros().catch((): RegistroSync[] => []);
  const ultima = (destino: string) => registros.filter((r) => r.estado === 'ok' && r.destino === destino).map((r) => r.creadoEn).sort().at(-1) ?? null;
  const ESCRITURAS: Partial<Record<IdServicio, string>> = { zoho_crm: 'crm', zoho_projects: 'projects', zoho_workdrive: 'workdrive' };

  return {
    comprobadoEn: new Date(d.ahora()).toISOString(),
    conexiones: SERVICIOS.filter((s) => pedido(s.id)).map((s): Conexion => {
      const destino = ESCRITURAS[s.id];
      return { ...s, configurado: false, autenticado: null, lecturaVerificada: null, detalle: null, pendientes: [], detalles: [], ultimaEscritura: destino ? ultima(destino) : null, ...partes[s.id] };
    }),
  };
}
