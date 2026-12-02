/** Activa la demostración: ninguna llamada a `/api` sale del navegador ni se permite escribir en otro origen. */
import { registrarPuenteDemo } from './modo';
import { crearServidorDemo } from './servidor-demo';

export function instalarServidorDemo(): void {
  const servidor = crearServidorDemo({ local: window.localStorage, sesion: window.sessionStorage });
  const original = window.fetch.bind(window);
  window.fetch = async (entrada, opciones) => {
    const url = new URL(entrada instanceof Request ? entrada.url : String(entrada), window.location.href);
    if (url.origin === window.location.origin && url.pathname.startsWith('/api/')) {
      return servidor.responder(new Request(entrada instanceof Request ? entrada : url, opciones));
    }
    const metodo = (opciones?.method ?? (entrada instanceof Request ? entrada.method : 'GET')).toUpperCase();
    if (url.origin !== window.location.origin && metodo !== 'GET') throw new TypeError('El modo demostración no envía datos fuera del navegador.');
    return original(entrada, opciones);
  };
  registrarPuenteDemo(servidor.puente);
}
