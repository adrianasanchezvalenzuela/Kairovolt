import { afterEach, describe, expect, it, vi } from 'vitest';
import { instalarServidorDemo } from './instalar';

const almacen = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
};

function instalar() {
  const alExterior: string[] = [];
  const red = vi.fn(async (u: RequestInfo | URL) => { alExterior.push(String(u)); return new Response('{}'); });
  const ventana = { localStorage: almacen(), sessionStorage: almacen(), location: { href: 'https://demo.example/demo/panel', origin: 'https://demo.example', pathname: '/demo/panel' }, fetch: red as unknown as typeof fetch };
  vi.stubGlobal('window', ventana);
  vi.stubGlobal('fetch', red);
  instalarServidorDemo();
  return { ventana, alExterior };
}

afterEach(() => vi.unstubAllGlobals());

describe('aislamiento de la demostración', () => {
  it('las rutas /api, incluidas las de integración y correo, no salen del navegador', async () => {
    const { ventana, alExterior } = instalar();
    const rutas: [string, string][] = [
      ['GET', '/api/admin/integracion/estado'], ['GET', '/api/admin/integracion/verificar'], ['POST', '/api/admin/integracion/sincronizar-proyecto'],
      ['POST', '/api/admin/portal/correo'], ['GET', '/api/admin/citas'], ['GET', '/api/admin/auditoria'],
    ];
    for (const [method, ruta] of rutas) {
      await ventana.fetch('https://demo.example' + ruta, { method, headers: { 'X-Requested-With': 'kairovolt', 'Content-Type': 'application/json' }, ...(method === 'POST' && { body: '{}' }) });
    }
    expect(alExterior).toEqual([]);
  });
  it('rechaza cualquier escritura hacia otro origen', async () => {
    const { ventana, alExterior } = instalar();
    for (const url of ['https://www.zohoapis.com/crm/v6/Deals', 'https://prueba.supabase.co/rest/v1/perfiles', 'https://api.resend.com/emails']) {
      await expect(ventana.fetch(url, { method: 'POST', body: '{}' })).rejects.toThrow(/demostración/);
    }
    expect(alExterior).toEqual([]);
  });
});
