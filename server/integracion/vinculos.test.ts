import { describe, expect, it } from 'vitest';
import type { ResultadoVerificacion } from '../../src/application/conexiones';
import { evaluarVinculo, type ListadoVinculos } from '../../src/application/vinculos';
import { crearApp } from '../app';
import type { ConfigServidor } from '../config';
import { zoho, zohoFalso, type Llamada } from '../zoho/falso';
import { crearRegistroSupabase } from './supabase';

const supabase = { url: 'https://prueba.supabase.co', secretKey: 'sb_secret_prueba', publishableKey: 'sb_publishable_prueba' };
const config: ConfigServidor = { port: 0, adminToken: 'token-de-prueba', zoho, supabase };
const auth = { Authorization: 'Bearer token-de-prueba' };
const A = { zohoId: 'P1', folio: 'KV-2026-004' };

/** Zoho y Supabase falsos tras un mismo fetch; registra por separado lo que llega a cada uno. */
function montar(extra: { zoho?: Record<string, unknown>; referencias?: unknown[]; config?: Partial<ConfigServidor> } = {}) {
  const z = zohoFalso(extra.zoho);
  const sb: Llamada[] = [];
  const fetchFn = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    if (!url.startsWith(supabase.url)) return z.fetchFn(url, init);
    sb.push({ metodo: init?.method ?? 'GET', url, cuerpo: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.includes('/referencias_externas?select')) return Response.json(extra.referencias ?? []);
    if (url.includes('/proyectos?select')) return Response.json([{ folio: 'KV-2026-004' }, { folio: 'KV-2026-099' }]);
    return Response.json([]);
  }) as typeof fetch;
  const app = crearApp({ ...config, ...extra.config }, fetchFn);
  const listar = () => app.request('/api/admin/integracion/proyectos', { headers: auth });
  const vincular = (cuerpo: unknown, headers: Record<string, string> = auth) =>
    app.request('/api/admin/integracion/vincular', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const escriturasZoho = () => z.llamadas.filter((l) => l.metodo !== 'GET');
  const escriturasSb = () => sb.filter((l) => l.metodo !== 'GET');
  return { app, listar, vincular, escriturasZoho, escriturasSb, zoho: z.llamadas, sb };
}

describe('evaluarVinculo', () => {
  it('sin folio no se vincula, aunque el nombre se parezca', () => {
    expect(evaluarVinculo({ zohoId: 'P9', folio: null }, [], [{ folio: 'KV-2026-004', idExterno: 'P1' }]).vinculo).toBe('sin_folio');
  });
  it('folio repetido o identificadores cruzados son conflicto', () => {
    expect(evaluarVinculo(A, [A, { zohoId: 'P2', folio: A.folio }], []).vinculo).toBe('conflicto');
    expect(evaluarVinculo(A, [A], [{ folio: A.folio, idExterno: 'OTRO' }]).vinculo).toBe('conflicto');
    expect(evaluarVinculo(A, [A], [{ folio: 'KV-2026-001', idExterno: 'P1' }]).vinculo).toBe('conflicto');
  });
  it('distingue vinculado, sin vincular y sin comprobar', () => {
    expect(evaluarVinculo(A, [A], [{ folio: A.folio, idExterno: 'P1' }]).vinculo).toBe('vinculado');
    expect(evaluarVinculo(A, [A], []).vinculo).toBe('sin_vincular');
    expect(evaluarVinculo(A, [A], null).vinculo).toBe('sin_comprobar');
  });
});

describe('proyectos existentes de Zoho', () => {
  it('exige autorización y no consulta nada sin ella', async () => {
    const m = montar();
    expect((await m.app.request('/api/admin/integracion/proyectos')).status).toBe(401);
    expect((await m.vincular({ folio: A.folio, zohoId: 'P1', confirmar: true }, {})).status).toBe(401);
    expect([...m.zoho, ...m.sb]).toEqual([]);
  });
  it('lista los proyectos reales, incluidos los que no tienen folio, sin escribir ni filtrar secretos', async () => {
    const m = montar({ zoho: { 'GET /api/v3/portal/777/projects': { projects: [{ id: 'P1', name: 'KV-2026-004 - Interconexión FV 40 kW' }, { id: 'P2', name: 'Obra sin folio' }] } } });
    const r = await m.listar();
    expect(r.status).toBe(200);
    const texto = await r.text();
    for (const secreto of ['sb_secret_prueba', 'token-de-prueba', '"SEC"', '"REF"']) expect(texto).not.toContain(secreto);
    const l = JSON.parse(texto) as ListadoVinculos;
    expect(l.proyectos.map((p) => [p.zohoId, p.folio, p.vinculo])).toEqual([['P1', 'KV-2026-004', 'sin_vincular'], ['P2', null, 'sin_folio']]);
    expect(l.proyectos[0]).toMatchObject({ cliente: 'Acme', expediente: true });
    expect(l.sinProyecto).toEqual(['KV-2026-099']);
    expect(l.puedeVincular).toBe(false);
    expect(m.escriturasZoho()).toEqual([]);
    expect(m.escriturasSb()).toEqual([]);
  });
  it('si CRM falla, conserva los proyectos y lo advierte', async () => {
    const m = montar({ zoho: { 'GET /crm/v6/Deals': undefined } });
    const l = (await (await m.listar()).json()) as ListadoVinculos;
    expect(l.proyectos.map((p) => p.zohoId)).toEqual(['P1']);
    expect(l.advertencias.join(' ')).toContain('Zoho CRM');
  });
  it('si Projects falla responde error, nunca datos de ejemplo', async () => {
    const m = montar({ zoho: { 'GET /api/v3/portal/777/projects': undefined } });
    const r = await m.listar();
    expect(r.status).toBe(502);
    expect(await r.json()).not.toHaveProperty('proyectos');
  });
});

describe('vincular proyecto y folio', () => {
  const cuerpo = { folio: A.folio, zohoId: 'P1', confirmar: true };
  it('está apagado por defecto', async () => {
    const m = montar();
    expect((await m.vincular(cuerpo)).status).toBe(403);
    expect(m.escriturasSb()).toEqual([]);
  });
  it('rechaza folio que no coincide, conflicto o falta de confirmación', async () => {
    const m = montar({ config: { permitirVinculos: true }, referencias: [{ folio: A.folio, id_externo: 'OTRO' }] });
    expect((await m.vincular(cuerpo)).status).toBe(409);
    expect((await m.vincular({ ...cuerpo, folio: 'KV-2026-005' })).status).toBe(409);
    expect((await m.vincular({ ...cuerpo, confirmar: false })).status).toBe(400);
    expect(m.escriturasSb()).toEqual([]);
  });
  it('habilitado: escribe solo la referencia y su auditoría, nada en Zoho', async () => {
    const m = montar({ config: { permitirVinculos: true } });
    expect((await m.vincular(cuerpo)).status).toBe(200);
    expect(m.escriturasSb().map((l) => new URL(l.url).pathname)).toEqual(['/rest/v1/referencias_externas', '/rest/v1/auditoria_eventos']);
    expect(m.escriturasSb()[0]!.cuerpo).toMatchObject({ folio: A.folio, sistema: 'zoho_projects', tipo: 'proyecto', id_externo: 'P1' });
    expect(m.escriturasZoho()).toEqual([]);
  });
});

describe('comprobación por servicio', () => {
  it('solo llama al servicio pedido', async () => {
    const m = montar();
    const r = await m.app.request('/api/admin/integracion/verificar?servicios=supabase_storage', { headers: auth });
    expect(((await r.json()) as ResultadoVerificacion).conexiones.map((c) => c.id)).toEqual(['supabase_storage']);
    expect(m.zoho).toEqual([]);
    expect(m.sb.map((l) => new URL(l.url).pathname)).toEqual(expect.arrayContaining(['/storage/v1/bucket']));
    expect((await m.app.request('/api/admin/integracion/verificar?servicios=nada', { headers: auth })).status).toBe(400);
  });
});

describe('simulación en modo conectado', () => {
  it('no escribe en Zoho ni en Supabase, tampoco los pasos omitidos', async () => {
    const m = montar();
    const r = await m.app.request('/api/admin/integracion/sincronizar-proyecto', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ folio: A.folio, nombre: 'Prueba', tareas: [], subcarpetas: ['G0'], simular: true }) });
    expect(r.status).toBe(200);
    expect(m.escriturasZoho()).toEqual([]);
    expect(m.escriturasSb()).toEqual([]);
  });
});

describe('bitácora en Supabase', () => {
  it('una simulación no se guarda', async () => {
    const llamadas: string[] = [];
    const registro = crearRegistroSupabase({ rest: async (m: string) => { llamadas.push(m); return null; } } as never);
    const base = { id: '1', clave: 'c', folio: A.folio, destino: 'projects' as const, operacion: 'asegurar_proyecto', accion: null, idExterno: null, error: null, categoriaError: null, intentos: 1, creadoEn: '2026-12-02T00:00:00Z' };
    await registro.registrar({ ...base, estado: 'simulado' });
    await registro.registrar({ ...base, estado: 'omitido', accion: 'simulado' });
    expect(llamadas).toEqual([]);
    await registro.registrar({ ...base, estado: 'ok' });
    expect(llamadas).toEqual(['POST']);
  });
});
