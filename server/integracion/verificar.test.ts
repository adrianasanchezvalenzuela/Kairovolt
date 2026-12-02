import { describe, expect, it } from 'vitest';
import type { ResultadoVerificacion } from '../../src/application/conexiones';
import { crearApp } from '../app';
import { leerConfig, type ConfigServidor } from '../config';
import { limpiarError } from './verificar';

const config: ConfigServidor = {
  port: 0, adminToken: 'token-de-prueba',
  zoho: { clientId: 'id', clientSecret: 'secreto-zoho', refreshToken: 'refresco-zoho', accountsUrl: 'https://accounts.zoho.com', projectsUrl: 'https://projectsapi.zoho.com', portalId: '1', workdriveRootId: null },
  supabase: { url: 'https://prueba.supabase.co', secretKey: 'sb_secret_prueba', publishableKey: 'sb_publishable_prueba' },
};

function registrar() {
  const llamadas: { metodo: string; url: string }[] = [];
  const fetchFn = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    llamadas.push({ metodo: init?.method ?? 'GET', url });
    if (url.includes('/oauth/v2/token')) return Response.json({ access_token: 'acceso', api_domain: 'https://www.zohoapis.com', expires_in: 3600 });
    if (url.includes('/crm/')) return Response.json({ code: 'OAUTH_SCOPE_MISMATCH', message: 'invalid oauth scope' }, { status: 401 });
    if (url.includes('/portals')) return Response.json([{ id: '1' }]);
    return Response.json([]);
  }) as typeof fetch;
  return { llamadas, fetchFn };
}

describe('comprobación de conexiones', () => {
  it('exige autorización', async () => {
    const { fetchFn, llamadas } = registrar();
    const r = await crearApp(config, fetchFn).request('/api/admin/integracion/verificar');
    expect(r.status).toBe(401);
    expect(llamadas).toEqual([]);
  });
  it('solo lee, separa los niveles y no devuelve secretos', async () => {
    const { fetchFn, llamadas } = registrar();
    const r = await crearApp(config, fetchFn).request('/api/admin/integracion/verificar', { headers: { Authorization: 'Bearer token-de-prueba' } });
    expect(r.status).toBe(200);
    const texto = await r.text();
    for (const secreto of ['secreto-zoho', 'refresco-zoho', 'sb_secret_prueba', 'token-de-prueba']) expect(texto).not.toContain(secreto);
    const { conexiones } = JSON.parse(texto) as ResultadoVerificacion;
    const de = (id: string) => conexiones.find((c) => c.id === id)!;
    expect(de('zoho_crm')).toMatchObject({ configurado: true, autenticado: true, lecturaVerificada: false });
    expect(de('zoho_projects')).toMatchObject({ lecturaVerificada: true });
    expect(de('zoho_workdrive')).toMatchObject({ configurado: false, lecturaVerificada: null });
    expect(conexiones.map((c) => c.id)).not.toContain('whatsapp');
    expect(de('correo').configurado).toBe(false);
    const escrituras = llamadas.filter((c) => c.metodo !== 'GET' && !c.url.includes('/oauth/v2/token'));
    expect(escrituras).toEqual([]);
  });
  it('sin credenciales no llama a nadie', async () => {
    const { fetchFn, llamadas } = registrar();
    const r = await crearApp({ port: 0, zoho: null, supabase: null, adminToken: 'x' }, fetchFn).request('/api/admin/integracion/verificar', { headers: { Authorization: 'Bearer x' } });
    expect((await r.json() as ResultadoVerificacion).conexiones.every((c) => !c.configurado)).toBe(true);
    expect(llamadas).toEqual([]);
  });
  it('oculta tokens y direcciones en los errores; el correo exige sus dos variables', () => {
    expect(limpiarError(new Error('fallo en https://x.zoho.com/a con 1000.abcdefabcdefabcdefabcdef123456'))).toBe('fallo en [dirección] con [oculto]');
    expect(leerConfig({ PORTAL_RESEND_API_KEY: 'k' }).correoConfigurado).toBeUndefined();
    expect(leerConfig({ PORTAL_RESEND_API_KEY: 'k', PORTAL_CORREO_DESDE: 'a@b.invalid' }).correoConfigurado).toBe(true);
  });
});
