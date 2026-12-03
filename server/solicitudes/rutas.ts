/**
 * Rutas de solicitudes comerciales. Públicas (`/api/consultas`): recibir la consulta, eventos anónimos y encuesta.
 * Administrativas (`/api/admin/solicitudes`): requieren sesión y permiso. Zoho solo se escribe con confirmación humana y
 * con la creación habilitada expresamente en el servidor.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { EVENTOS_PUBLICOS, validarEncuesta, type TipoEvento } from '../../src/domain/solicitudes/metricas';
import { AccionInvalida, aplicarAccion, leerAccion, registrarOportunidad, validarConsulta, type Oportunidad, type Solicitud } from '../../src/domain/solicitudes/solicitud';
import { crearLimitadores } from '../sesiones';
import { SupabaseError } from '../supabase/cliente';
import { seg, type ClienteZoho } from '../zoho/cliente';
import { lista, registro, texto } from '../zoho/lectura';
import { MAPEO_ZOHO, type MapeoZoho } from '../zoho/mapeo';
import type { AlmacenSolicitudes } from './almacen';

const SESION = /^[A-Za-z0-9-]{16,64}$/;
const REFERENCIA = /^PRE-\d{4}-\d{3,}$/;
const huella = (v: string) => createHash('sha256').update(v).digest('hex');

export interface DependenciasSolicitudes {
  almacen: AlmacenSolicitudes | null;
  cli: ClienteZoho | null;
  permitirOportunidades: boolean;
  ahora: () => number;
  mapeo?: MapeoZoho;
}

function fallo(c: Context, e: unknown) {
  if (e instanceof SupabaseError && (e.codigo === 'PGRST205' || e.codigo === '42P01')) {
    return c.json({ error: 'sin_tabla', detalle: 'La base de datos todavía no tiene las tablas de solicitudes (migración 018).' }, 503);
  }
  return c.json({ error: 'solicitudes_no_disponibles', detalle: 'No se pudo consultar o guardar la solicitud.' }, 503);
}
const noDisponible = (c: Context) => c.json({ error: 'sin_persistencia', detalle: 'El servidor no tiene dónde guardar solicitudes.' }, 503);

export function rutasConsultas(o: DependenciasSolicitudes, csrf: { cabecera: string; valor: string }) {
  const app = new Hono();
  const envios = crearLimitadores(30, 10 * 60_000, o.ahora);
  const eventos = crearLimitadores(900, 10 * 60_000, o.ahora);
  const respuestas = crearLimitadores(60, 10 * 60_000, o.ahora);
  const iso = () => new Date(o.ahora()).toISOString();
  const cuerpo = async (c: Context) => (await c.req.json().catch(() => null)) as Record<string, unknown> | null;

  app.use('*', async (c, next) => {
    if (c.req.header(csrf.cabecera) !== csrf.valor) return c.json({ error: 'peticion_no_permitida' }, 403);
    if (!o.almacen) return noDisponible(c);
    c.header('Cache-Control', 'no-store');
    await next();
  });

  app.post('/', bodyLimit({ maxSize: 8192 }), async (c) => {
    if (envios.bloqueado('*')) return c.json({ error: 'demasiados_intentos' }, 429);
    const b = await cuerpo(c);
    const sesion = typeof b?.sesion === 'string' && SESION.test(b.sesion) ? b.sesion : null;
    const datos = validarConsulta(b);
    if (!sesion || !datos) return c.json({ error: 'datos_invalidos' }, 422);
    envios.falla('*');
    try {
      const codigo = randomBytes(12).toString('hex');
      const r = await o.almacen!.crear(datos, sesion, huella(codigo), iso());
      // El evento no debe impedir confirmar una solicitud ya guardada.
      if (r.nueva) await o.almacen!.registrarEvento({ sesion, tipo: 'envio', paso: null, fecha: iso() }).catch(() => {});
      return c.json({ referencia: r.referencia, ...(r.nueva && { codigo }) }, r.nueva ? 201 : 200);
    } catch (e) { return fallo(c, e); }
  });

  app.post('/eventos', bodyLimit({ maxSize: 512 }), async (c) => {
    if (eventos.bloqueado('*')) return c.json({ error: 'demasiados_intentos' }, 429);
    const b = await cuerpo(c);
    const tipo = EVENTOS_PUBLICOS.find((t) => t === b?.tipo);
    const paso = Number.isInteger(b?.paso) && (b!.paso as number) >= 0 && (b!.paso as number) <= 3 ? (b!.paso as number) : null;
    if (!tipo || typeof b?.sesion !== 'string' || !SESION.test(b.sesion) || (tipo === 'paso') !== (paso !== null)) return c.json({ error: 'datos_invalidos' }, 422);
    eventos.falla('*');
    try { await o.almacen!.registrarEvento({ sesion: b.sesion, tipo, paso, fecha: iso() }); return c.body(null, 204); }
    catch (e) { return fallo(c, e); }
  });

  app.post('/:referencia/encuesta', bodyLimit({ maxSize: 2048 }), async (c) => {
    if (respuestas.bloqueado('*')) return c.json({ error: 'demasiados_intentos' }, 429);
    respuestas.falla('*');
    const referencia = c.req.param('referencia') ?? '';
    const b = await cuerpo(c);
    const encuesta = validarEncuesta(b);
    if (!REFERENCIA.test(referencia) || !encuesta || typeof b?.codigo !== 'string' || b.codigo.length > 64) return c.json({ error: 'datos_invalidos' }, 422);
    try {
      const guardado = await o.almacen!.codigoDe(referencia);
      const dado = huella(b.codigo);
      if (!guardado || guardado.length !== dado.length || !timingSafeEqual(Buffer.from(guardado), Buffer.from(dado))) return c.json({ error: 'no_encontrada' }, 404);
      if (!(await o.almacen!.registrarEncuesta({ referencia, ...encuesta, fecha: iso() }))) return c.json({ error: 'ya_respondida' }, 409);
      await o.almacen!.registrarEvento({ sesion: referencia, tipo: 'encuesta', paso: null, fecha: iso() }).catch(() => {});
      return c.body(null, 204);
    } catch (e) { return fallo(c, e); }
  });
  return app;
}

type EnvActor = { Variables: { actor: { uid: string | null; correo: string | null; nombre: string | null; via: 'token' | 'supabase' } } };

export function registrarRutasSolicitudes(
  app: Hono<any>, o: DependenciasSolicitudes, permiso: MiddlewareHandler,
  auditar: (c: Context, referencia: string, accion: string) => Promise<unknown>,
) {
  const mapeo = o.mapeo ?? MAPEO_ZOHO;
  const creacion = !o.cli ? 'Zoho no está configurado en el servidor.' : !o.permitirOportunidades ? 'La creación de oportunidades no está habilitada en el servidor (KV_PERMITIR_OPORTUNIDADES).'
    : !mapeo.crm.deals.crear.etapaInicial ? 'Falta definir la etapa inicial de los tratos en el mapeo de Zoho.' : null;
  const capacidades = { vincular: o.cli !== null, crear: creacion === null, motivoCrear: creacion, motivoVincular: o.cli ? null : 'Zoho no está configurado en el servidor.' };
  const iso = () => new Date(o.ahora()).toISOString();
  const contexto = (c: Context<EnvActor>) => { const a = c.get('actor'); return { autor: a.nombre ?? a.correo ?? 'IDC', ahora: iso(), id: () => randomUUID() }; };

  app.use('/api/admin/solicitudes', permiso);
  app.use('/api/admin/solicitudes/*', permiso);

  app.get('/api/admin/solicitudes', async (c) => {
    if (!o.almacen) return noDisponible(c);
    try {
      const [solicitudes, eventos, encuestas] = await Promise.all([o.almacen.listar(), o.almacen.eventos(), o.almacen.encuestas()]);
      c.header('Cache-Control', 'no-store');
      return c.json({ solicitudes, eventos, encuestas, persistencia: o.almacen.persistencia, zoho: capacidades });
    } catch (e) { return fallo(c, e); }
  });

  /** Guarda con control de versión y deja los eventos de embudo que correspondan. */
  async function persistir(c: Context<EnvActor>, previa: Solicitud, nueva: Solicitud, accion: string) {
    if (!(await o.almacen!.guardar(nueva, previa.version))) return c.json({ error: 'conflicto', detalle: 'Otra persona actualizó la solicitud. Vuelve a cargarla.' }, 409);
    const hitos: [TipoEvento, boolean][] = [['primera_atencion', !previa.primeraAtencionEn], ['contacto', !previa.contactadaEn && !!nueva.contactadaEn], ['conversion', !previa.convertidaEn && !!nueva.convertidaEn]];
    for (const [tipo, ocurre] of hitos) if (ocurre) await o.almacen!.registrarEvento({ sesion: nueva.referencia, tipo, paso: null, fecha: iso() }).catch(() => {});
    await auditar(c, nueva.referencia, accion);
    return c.json({ solicitud: nueva });
  }

  app.post('/api/admin/solicitudes/:referencia/accion', bodyLimit({ maxSize: 4096 }), async (c: Context<EnvActor>) => {
    if (!o.almacen) return noDisponible(c);
    const accion = leerAccion((await c.req.json().catch(() => null)) as Record<string, unknown> | null);
    if (!accion) return c.json({ error: 'datos_invalidos' }, 422);
    // La agenda real exige un proyecto con folio: no se crea una segunda agenda para consultas.
    if (accion.tipo === 'cita') return c.json({ error: 'agenda_no_disponible', detalle: 'La agenda real solo admite citas de proyectos con folio.' }, 422);
    try {
      const s = await o.almacen.obtener(c.req.param('referencia') ?? '');
      if (!s) return c.json({ error: 'no_encontrada' }, 404);
      return await persistir(c, s, aplicarAccion(s, accion, contexto(c)), 'solicitud_' + accion.tipo);
    } catch (e) {
      if (e instanceof AccionInvalida) return c.json({ error: 'accion_no_permitida', detalle: e.message }, 409);
      return fallo(c, e);
    }
  });

  /** Body: { modo: 'vincular', tratoId, confirmar: true } o { modo: 'crear', confirmar: true }. */
  app.post('/api/admin/solicitudes/:referencia/oportunidad', bodyLimit({ maxSize: 1024 }), async (c: Context<EnvActor>) => {
    if (!o.almacen) return noDisponible(c);
    const b = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const modo = b?.modo === 'vincular' || b?.modo === 'crear' ? b.modo : null;
    const tratoId = typeof b?.tratoId === 'string' && /^\d{6,30}$/.test(b.tratoId.trim()) ? b.tratoId.trim() : null;
    if (!modo || b?.confirmar !== true || (modo === 'vincular' && !tratoId)) return c.json({ error: 'datos_invalidos', detalle: 'Se requiere confirmación y, para vincular, el ID numérico del trato.' }, 422);
    if (!o.cli) return c.json({ error: 'no_configurado', detalle: capacidades.motivoVincular }, 503);
    if (modo === 'crear' && creacion) return c.json({ error: 'creacion_deshabilitada', detalle: creacion }, 403);
    let s: Solicitud | null;
    try { s = await o.almacen.obtener(c.req.param('referencia') ?? ''); } catch (e) { return fallo(c, e); }
    if (!s) return c.json({ error: 'no_encontrada' }, 404);
    if (s.oportunidad || s.estado === 'cerrada') return c.json({ error: 'accion_no_permitida', detalle: s.oportunidad ? 'La solicitud ya tiene una oportunidad.' : 'La solicitud está cerrada.' }, 409);

    const d = mapeo.crm.deals;
    let oportunidad: Omit<Oportunidad, 'fecha'>;
    try {
      if (modo === 'vincular') {
        const fila = registro(lista(registro(await o.cli.crm('GET', `/crm/v6/${d.modulo}/${seg(tratoId!)}?fields=${encodeURIComponent(d.campos.nombre)}`)).data)[0]);
        if (texto(fila.id) !== tratoId) return c.json({ error: 'trato_no_encontrado', detalle: 'Zoho CRM no tiene un trato con ese ID.' }, 404);
        oportunidad = { id: tratoId!, url: null, modo: 'vinculada' };
      } else {
        const nombre = `${s.referencia} · ${s.nombre}`;
        const cierre = new Date(o.ahora() + d.crear.diasHastaCierre * 86_400_000).toISOString().slice(0, 10);
        const descripcion = [`Consulta ${s.referencia} de KairóVolt.`, `Contacto: ${s.correo}${s.telefono ? ` · ${s.telefono}` : ''}`, `Ubicación: ${s.ubicacion}`, s.descripcion].filter(Boolean).join('\n');
        // Upsert por nombre (empieza con la referencia): repetirlo no duplica el trato.
        const res = registro(await o.cli.crm('POST', `/crm/v6/${d.modulo}/upsert`, {
          data: [{ [d.campos.nombre]: nombre, [d.campos.etapa]: d.crear.etapaInicial, [d.campos.fechaCierre]: cierre, [d.campos.descripcion]: descripcion }],
          duplicate_check_fields: [d.campos.nombre],
        }, { idempotente: true }));
        const fila = registro(lista(res.data)[0]);
        const id = texto(registro(fila.details).id);
        if (fila.status !== 'success' || !id) return c.json({ error: 'zoho_sin_confirmacion', detalle: 'Zoho CRM no confirmó la oportunidad.' }, 502);
        oportunidad = { id, url: null, modo: 'creada' };
      }
    } catch { return c.json({ error: 'zoho_no_disponible', detalle: 'Zoho CRM no respondió: no se registró la conversión.' }, 502); }

    try { return await persistir(c, s, registrarOportunidad(s, oportunidad, contexto(c)), 'solicitud_oportunidad_' + oportunidad.modo); }
    catch (e) {
      if (e instanceof AccionInvalida) return c.json({ error: 'accion_no_permitida', detalle: e.message }, 409);
      return fallo(c, e);
    }
  });
}
