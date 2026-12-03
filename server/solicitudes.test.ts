import { describe, expect, it } from 'vitest';
import { crearApp } from './app';
import type { ConfigServidor } from './config';
import { crearSolicitudesSupabase } from './solicitudes/almacen';
import { SupabaseError, type ClienteSupabase } from './supabase/cliente';
import { json, zoho, zohoFalso } from './zoho/falso';

const TOKEN = 'token-de-prueba-solicitudes-123456';
const base: ConfigServidor = { port: 0, zoho: null, supabase: null, adminToken: TOKEN, portalDemo: true };
const CSRF = { 'content-type': 'application/json', 'x-requested-with': 'kairovolt' };
const ADMIN = { ...CSRF, authorization: `Bearer ${TOKEN}` };
const consulta = {
  sesion: 'sesion-de-prueba-0001', nombre: 'Persona Ficticia', correo: 'persona@example.invalid', telefono: '', medioContacto: 'correo', horarioContacto: 'Mañana',
  consentimientoContacto: true, motivo: 'interconectar', tipoInmueble: 'comercial', ubicacion: 'Hermosillo', potenciaKw: 40, nivelTension: 'media', etapa: 'propuesta', descripcion: 'Prueba', adjuntos: [],
};
type App = ReturnType<typeof crearApp>;
const post = (app: App, ruta: string, body: unknown, headers: Record<string, string> = CSRF) => app.request(ruta, { method: 'POST', headers, body: JSON.stringify(body) });
const bandeja = async (app: App) => await (await app.request('/api/admin/solicitudes', { headers: ADMIN })).json() as Record<string, any>;

describe('formulario público → bandeja administrativa', () => {
  it('la consulta enviada aparece en la bandeja una sola vez, con su evento de envío', async () => {
    const app = crearApp(base);
    const r = await post(app, '/api/consultas', consulta);
    expect(r.status).toBe(201);
    const { referencia, codigo } = await r.json() as { referencia: string; codigo: string };
    expect(referencia).toMatch(/^PRE-\d{4}-\d{3}$/);
    const repetida = await post(app, '/api/consultas', consulta);
    expect(repetida.status).toBe(200);
    expect(await repetida.json()).toEqual({ referencia });
    const d = await bandeja(app);
    expect(d.solicitudes).toHaveLength(1);
    expect(d.solicitudes[0]).toMatchObject({ referencia, estado: 'nueva', nombre: 'Persona Ficticia' });
    expect(d.eventos.filter((e: { tipo: string }) => e.tipo === 'envio')).toHaveLength(1);
    expect(JSON.stringify(d)).not.toContain(codigo);
  });

  it('rechaza peticiones sin cabecera, datos inválidos y el panel sin sesión', async () => {
    const app = crearApp(base);
    expect((await post(app, '/api/consultas', consulta, { 'content-type': 'application/json' })).status).toBe(403);
    expect((await post(app, '/api/consultas', { ...consulta, consentimientoContacto: false })).status).toBe(422);
    expect((await app.request('/api/admin/solicitudes')).status).toBe(401);
  });

  it('sin base de datos no finge recibir la consulta', async () => {
    const app = crearApp({ ...base, portalDemo: false });
    const r = await post(app, '/api/consultas', consulta);
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ error: 'sin_persistencia' });
  });

  it('con la migración sin aplicar informa la causa', async () => {
    const fetchFn = (async () => json({ code: 'PGRST205', message: 'no table' }, 404)) as unknown as typeof fetch;
    const app = crearApp({ ...base, portalDemo: false, supabase: { url: 'https://prueba.supabase.co', secretKey: 'sb_secret_falsa', publishableKey: null } }, fetchFn);
    const r = await post(app, '/api/consultas', consulta);
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ error: 'sin_tabla' });
  });

  it('los eventos no se duplican y la encuesta exige el código y se responde una vez', async () => {
    const app = crearApp(base);
    const evento = { sesion: consulta.sesion, tipo: 'visita' };
    expect((await post(app, '/api/consultas/eventos', evento)).status).toBe(204);
    expect((await post(app, '/api/consultas/eventos', evento)).status).toBe(204);
    expect((await post(app, '/api/consultas/eventos', { ...evento, tipo: 'conversion' })).status).toBe(422);
    const { referencia, codigo } = await (await post(app, '/api/consultas', consulta)).json() as { referencia: string; codigo: string };
    const ruta = `/api/consultas/${referencia}/encuesta`;
    expect((await post(app, ruta, { codigo: 'otro', facilidad: 5 })).status).toBe(404);
    expect((await post(app, ruta, { codigo, facilidad: 5, claridad: 'si' })).status).toBe(204);
    expect((await post(app, ruta, { codigo, facilidad: 1 })).status).toBe(409);
    const d = await bandeja(app);
    expect(d.eventos.filter((e: { tipo: string }) => e.tipo === 'visita')).toHaveLength(1);
    expect(d.encuestas).toHaveLength(1);
  });
});

describe('gestión comercial y Zoho CRM', () => {
  const preparar = async (config: ConfigServidor, fetchFn?: typeof fetch) => {
    const app = crearApp(config, fetchFn);
    const { referencia } = await (await post(app, '/api/consultas', consulta)).json() as { referencia: string };
    return { app, ruta: `/api/admin/solicitudes/${referencia}` };
  };

  it('asigna, registra contacto y rechaza crear una segunda agenda', async () => {
    const { app, ruta } = await preparar(base);
    expect((await post(app, ruta + '/accion', { tipo: 'asignar', responsable: 'Ana' }, ADMIN)).status).toBe(200);
    expect((await post(app, ruta + '/accion', { tipo: 'contacto', medio: 'telefono', resumen: 'Llamada' }, ADMIN)).status).toBe(200);
    expect((await post(app, ruta + '/accion', { tipo: 'cita', fecha: '2026-12-10', hora: '09:00', modalidad: 'virtual' }, ADMIN)).status).toBe(422);
    const d = await bandeja(app);
    expect(d.solicitudes[0]).toMatchObject({ responsable: 'Ana', estado: 'contactada' });
    expect(d.eventos.map((e: { tipo: string }) => e.tipo)).toEqual(expect.arrayContaining(['primera_atencion', 'contacto']));
  });

  it('vincular exige confirmación, verifica el trato y no escribe en Zoho; crear está deshabilitado', async () => {
    const z = zohoFalso({ 'GET /crm/v6/Deals/1234567890': { data: [{ id: '1234567890', Deal_Name: 'Trato' }] } });
    const { app, ruta } = await preparar({ ...base, zoho, permitirOportunidades: true }, z.fetchFn);
    expect((await post(app, ruta + '/oportunidad', { modo: 'vincular', tratoId: '1234567890' }, ADMIN)).status).toBe(422);
    expect((await post(app, ruta + '/oportunidad', { modo: 'vincular', tratoId: '9999999999', confirmar: true }, ADMIN)).status).toBe(502);
    expect((await post(app, ruta + '/oportunidad', { modo: 'crear', confirmar: true }, ADMIN)).status).toBe(403);
    const r = await post(app, ruta + '/oportunidad', { modo: 'vincular', tratoId: '1234567890', confirmar: true }, ADMIN);
    expect(r.status).toBe(200);
    expect((await r.json() as { solicitud: unknown }).solicitud).toMatchObject({ estado: 'convertida', oportunidad: { id: '1234567890', modo: 'vinculada' } });
    expect(z.llamadas.every((l) => l.metodo === 'GET')).toBe(true);
  });
});

describe('almacén en Supabase', () => {
  it('un reenvío de la misma sesión devuelve la solicitud existente y guardar controla la versión', async () => {
    const llamadas: string[] = [];
    const sb = { rest: async (metodo: string, ruta: string) => {
      llamadas.push(`${metodo} ${ruta}`);
      if (metodo === 'POST') throw Object.assign(new SupabaseError('duplicada'), { codigo: '23505' });
      if (metodo === 'PATCH') return [];
      return [{ referencia: 'PRE-2026-0001' }];
    } } as unknown as ClienteSupabase;
    const a = crearSolicitudesSupabase(sb);
    expect(await a.crear(consulta as never, consulta.sesion, 'h', '2026-12-02T00:00:00.000Z')).toEqual({ referencia: 'PRE-2026-0001', nueva: false });
    expect(await a.guardar({ referencia: 'PRE-2026-0001', version: 2, historial: [] } as never, 1)).toBe(false);
    expect(llamadas.at(-1)).toContain('version=eq.1');
  });
});
