/**
 * Separación entre modo demostración y modo real: la decide SOLO la ruta. Todo lo que cuelga de `/demo` usa datos ficticios
 * locales (el backend demo corre dentro del navegador) y nada bajo esa ruta habla con Supabase, Zoho ni correo.
 */
import type { Recepcion } from '../application/portal-cliente';

export const BASE_DEMO = '/demo';

export const esRutaDemo = (): boolean =>
  typeof window !== 'undefined' && (window.location.pathname === BASE_DEMO || window.location.pathname.startsWith(BASE_DEMO + '/'));

/** Los escenarios con folio se reconocen en la ruta demo y, para las pruebas y el desarrollo, también fuera de ella. */
export const demoHabilitada = (): boolean => import.meta.env.DEV || esRutaDemo();

export const RUTA_SELECTOR_DEMOS = BASE_DEMO + '/portal/demos';
export const RUTA_PANEL_DEMO = BASE_DEMO + '/panel';

/** Claves de almacenamiento del backend demo. Todo lo de la demostración empieza por `kairovolt:demo`. */
export const CLAVE_ESTADO_DEMO = 'kairovolt:demo-servidor:v1';
export const CLAVE_SESION_DEMO = 'kairovolt:demo-sesion-portal:v1';

/** Lo que el panel IDC demo necesita del backend demo sin tener la sesión de un cliente. */
export interface PuenteDemo {
  recepciones(folio: string): Promise<Recepcion[]>;
  revisar(folio: string, recibo: string, estado: 'rechazado' | 'prevalidado', motivo: string): Promise<boolean>;
}

let puente: PuenteDemo | null = null;
export const registrarPuenteDemo = (p: PuenteDemo) => { puente = p; };
export const puenteDemo = () => puente;

/** Borra todo el estado de la demostración de este navegador y vuelve a empezar. */
export function reiniciarDemostracion(): void {
  for (const almacen of [window.localStorage, window.sessionStorage]) {
    for (const clave of Object.keys(almacen)) if (clave.startsWith('kairovolt:demo')) almacen.removeItem(clave);
  }
  window.location.reload();
}
