import { describe, expect, it } from 'vitest';
import { crearApp } from './app';

const app = crearApp({ port: 0, zoho: null, supabase: null, adminToken: null });

describe('cabeceras de los documentos ficticios', () => {
  it('permite enmarcarlos solo desde el mismo origen', async () => {
    const r = await app.request('/demo/documentos/cliente/recibo-cfe.pdf');
    expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
  });
  it('mantiene prohibido enmarcar el resto de la aplicación', async () => {
    const r = await app.request('/api/integracion/estado');
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(r.headers.get('content-security-policy')).toContain("frame-src 'self' blob:");
  });
});
