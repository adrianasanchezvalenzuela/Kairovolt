/**
 * Backend DEMO dentro del navegador: es la misma `crearApp` del servidor, sin credenciales y sin salida a la red. Así la
 * demostración funciona en cualquier alojamiento estático y portal y panel IDC comparten una sola fuente de datos ficticios.
 * El estado (metadatos, nunca el contenido de archivos) se guarda en localStorage para sincronizar pestañas.
 */
import { crearAlmacenesDemo, crearApp } from '../../server/app';
import { CLAVE_ESTADO_DEMO, CLAVE_SESION_DEMO, type PuenteDemo } from './modo';

/** Marcador sin valor: solo existe dentro del navegador para que las rutas administrativas demo acepten al panel. */
const TOKEN_DEMO = 'demo-local-sin-valor-real';

export type AlmacenClaves = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const sinRed: typeof fetch = async () => {
  throw new Error('El modo demostración no hace peticiones externas.');
};

export function crearServidorDemo(o: { local: AlmacenClaves; sesion: AlmacenClaves; ahora?: () => number }) {
  const ahora = o.ahora ?? Date.now;
  const construir = () => {
    const almacenes = crearAlmacenesDemo(ahora);
    const app = crearApp(
      { port: 0, zoho: null, supabase: null, adminToken: TOKEN_DEMO, portalDemo: true, secureCookies: false },
      sinRed,
      ahora,
      {
        almacenes,
        secreto: 'secreto-publico-de-la-demostracion',
        transporteSesion: {
          leer: () => o.sesion.getItem(CLAVE_SESION_DEMO) ?? undefined,
          guardar: (v) => o.sesion.setItem(CLAVE_SESION_DEMO, v),
          borrar: () => o.sesion.removeItem(CLAVE_SESION_DEMO),
        },
      },
    );
    return { almacenes, app };
  };
  let actual = construir();
  let guardado = false;

  const guardar = () => {
    const { citas, recepciones, participantes, preparacion } = actual.almacenes;
    o.local.setItem(CLAVE_ESTADO_DEMO, JSON.stringify({
      citas: citas.exportar(), recepciones: recepciones.exportar(), participantes: participantes.exportar(), preparacion: preparacion.exportar(),
    }));
    guardado = true;
  };

  /** Toma lo que haya escrito cualquier pestaña. Si alguien reinició la demostración, se vuelve a sembrar. */
  const sincronizar = () => {
    const texto = o.local.getItem(CLAVE_ESTADO_DEMO);
    if (texto) {
      try {
        const e = JSON.parse(texto);
        actual.almacenes.citas.importar(e.citas);
        actual.almacenes.recepciones.importar(e.recepciones);
        actual.almacenes.participantes.importar(e.participantes);
        actual.almacenes.preparacion.importar(e.preparacion);
        guardado = true;
        return;
      } catch { /* estado ilegible: se vuelve a sembrar */ }
    }
    if (guardado || texto) actual = construir();
    guardar();
  };

  // Una petición a la vez: cada una lee, modifica y guarda el estado completo.
  let cola: Promise<unknown> = Promise.resolve();
  const enSerie = <T>(f: () => Promise<T>): Promise<T> => {
    const r = cola.then(f);
    cola = r.catch(() => undefined);
    return r;
  };

  const puente: PuenteDemo = {
    recepciones: (folio) => enSerie(async () => { sincronizar(); return actual.almacenes.recepciones.listar(folio); }),
    revisar: (folio, recibo, estado, motivo) => enSerie(async () => {
      sincronizar();
      const ok = await actual.almacenes.recepciones.revisar(folio, recibo, estado, motivo);
      if (ok) guardar();
      return ok;
    }),
  };

  return {
    puente,
    responder(peticion: Request): Promise<Response> {
      return enSerie(async () => {
        sincronizar();
        let p = peticion;
        if (new URL(p.url).pathname.startsWith('/api/admin/')) {
          const cabeceras = new Headers(p.headers);
          cabeceras.set('Authorization', 'Bearer ' + TOKEN_DEMO);
          p = new Request(p, { headers: cabeceras });
        }
        const respuesta = await actual.app.fetch(p);
        if (p.method !== 'GET' && p.method !== 'HEAD') guardar();
        return respuesta;
      });
    },
  };
}
