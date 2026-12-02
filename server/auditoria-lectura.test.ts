import { describe, expect, it } from 'vitest';
import { crearApp } from './app';
import type { ConfigServidor } from './config';

const config: ConfigServidor = { port: 0, adminToken: 'token-de-prueba', zoho: null, supabase: { url: 'https://prueba.supabase.co', secretKey: 'sb_secret_prueba', publishableKey: 'sb_publishable_prueba' } };

describe('lectura de la auditoría', () => {
  it('sin credencial no consulta nada', async () => {
    const llamadas: string[] = [];
    const app = crearApp(config, (async (u: RequestInfo | URL) => { llamadas.push(String(u)); return Response.json([]); }) as typeof fetch);
    expect((await app.request('/api/admin/auditoria')).status).toBe(401);
    expect(llamadas).toEqual([]);
  });
  it('solo lee y devuelve quién, qué y sobre qué', async () => {
    const metodos: string[] = [];
    const app = crearApp(config, (async (_u: RequestInfo | URL, init?: RequestInit) => {
      metodos.push(init?.method ?? 'GET');
      return Response.json([{ created_at: '2026-12-01T10:00:00Z', entidad: 'portal_cita', accion: 'cita_confirmar', folio: 'KV-2026-005', actor: null }]);
    }) as typeof fetch);
    const r = await app.request('/api/admin/auditoria', { headers: { Authorization: 'Bearer token-de-prueba' } });
    expect(await r.json()).toEqual({ eventos: [{ fecha: '2026-12-01T10:00:00Z', entidad: 'portal_cita', accion: 'cita_confirmar', folio: 'KV-2026-005', actor: 'sistema' }] });
    expect(metodos).toEqual(['GET']);
  });
});
