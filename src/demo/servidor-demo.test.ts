import { describe, expect, it } from 'vitest';
import { demosPortal } from '../data/demos-portal';
import { datosIniciales } from '../application/participantes';
import { CLAVE_ESTADO_DEMO } from './modo';
import { crearServidorDemo, type AlmacenClaves } from './servidor-demo';

const almacen = (): AlmacenClaves => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
};
const CSRF = { 'X-Requested-With': 'kairovolt' };
const pedir = (s: ReturnType<typeof crearServidorDemo>, ruta: string, init?: RequestInit) => s.responder(new Request('http://demo.local' + ruta, init));
const entrar = (s: ReturnType<typeof crearServidorDemo>, i: number) => pedir(s, '/api/demo/portal/acceso', {
  method: 'POST', headers: { ...CSRF, 'Content-Type': 'application/json' }, body: JSON.stringify({ folio: demosPortal[i]!.folio, codigo: demosPortal[i]!.codigo }),
});

describe('backend demo del navegador', () => {
  it('abre los seis escenarios con folio', async () => {
    const s = crearServidorDemo({ local: almacen(), sesion: almacen() });
    for (let i = 0; i < demosPortal.length; i++) {
      expect((await entrar(s, i)).status).toBe(200);
      const vista = await (await pedir(s, '/api/demo/portal/vista')).json() as { folio: string; demo: boolean };
      expect(vista).toMatchObject({ folio: demosPortal[i]!.folio, demo: true });
    }
  });

  it('comparte entre pestañas la sesión guardada y lo capturado por el cliente', async () => {
    const local = almacen();
    const sesion = almacen();
    const cliente = crearServidorDemo({ local, sesion });
    const panel = crearServidorDemo({ local, sesion: almacen() });
    await entrar(cliente, 0);
    const guardado = await pedir(cliente, '/api/demo/portal/participantes', {
      method: 'POST', headers: { ...CSRF, 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 0, confirmado: false, datos: { ...datosIniciales, titular: 'Titular de prueba' } }),
    });
    expect(guardado.status).toBeLessThan(300);
    expect((await panel.puente.participantes(demosPortal[0]!.folio))?.datos.titular).toBe('Titular de prueba');
    // Recarga de la página: instancia nueva, misma sesión.
    const recargado = crearServidorDemo({ local, sesion });
    expect((await pedir(recargado, '/api/demo/portal/vista')).status).toBe(200);
  });

  it('admite el envío de un archivo sin guardar su contenido en el navegador', async () => {
    const local = almacen();
    const s = crearServidorDemo({ local, sesion: almacen() });
    await entrar(s, 0);
    const cuerpo = new FormData();
    cuerpo.set('archivo', new File(['%PDF-1.4 CONTENIDO-PRIVADO %%EOF'], 'identificacion.pdf', { type: 'application/pdf' }));
    expect((await pedir(s, '/api/demo/portal/documentos/identificacion_oficial', { method: 'POST', headers: CSRF, body: cuerpo })).status).toBe(201);
    expect(local.getItem(CLAVE_ESTADO_DEMO)).toContain('identificacion.pdf');
    expect(local.getItem(CLAVE_ESTADO_DEMO)).not.toContain('CONTENIDO-PRIVADO');
  });

  it('atiende las rutas administrativas de citas sin credenciales reales', async () => {
    const s = crearServidorDemo({ local: almacen(), sesion: almacen() });
    const r = await pedir(s, '/api/admin/citas');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ demo: true });
    const cambio = await pedir(s, '/api/admin/citas/config', { method: 'PATCH', headers: { ...CSRF, 'Content-Type': 'application/json' }, body: JSON.stringify({ horariosInicio: ['08:30'] }) });
    expect(cambio.status).toBe(200);
    expect(await (await pedir(s, '/api/admin/citas/config')).json()).toMatchObject({ config: { horariosInicio: ['08:30'] } });
  });

  it('vuelve a sembrar cuando se borra el estado', async () => {
    const local = almacen();
    const s = crearServidorDemo({ local, sesion: almacen() });
    await pedir(s, '/api/admin/citas/config', { method: 'PATCH', headers: { ...CSRF, 'Content-Type': 'application/json' }, body: JSON.stringify({ horariosInicio: ['08:30'] }) });
    local.removeItem('kairovolt:demo-servidor:v1');
    const { config } = await (await pedir(s, '/api/admin/citas/config')).json() as { config: { horariosInicio: string[] } };
    expect(config.horariosInicio).not.toEqual(['08:30']);
  });
});
