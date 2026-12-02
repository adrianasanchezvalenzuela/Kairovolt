/**
 * Sustituto de `node:crypto` SOLO en el paquete del navegador (ver vite.config.ts). Da servicio al backend demo, que
 * firma sesiones y calcula huellas de datos ficticios. El servidor real sigue usando el módulo nativo de Node.
 * Instala además el subconjunto de `Buffer` que ese backend utiliza.
 */
import { hmacSha256, sha256 } from './sha256';

type Codificacion = 'utf8' | 'base64url' | 'hex';
const aBytes = (d: string | Uint8Array) => (typeof d === 'string' ? new TextEncoder().encode(d) : d);

export class BytesDemo extends Uint8Array {
  static desde(dato: string | ArrayLike<number> | ArrayBuffer, codificacion: Codificacion = 'utf8'): BytesDemo {
    const origen = typeof dato !== 'string' ? new Uint8Array(dato as ArrayLike<number>)
      : codificacion === 'base64url' ? Uint8Array.from(atob(dato.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
        : new TextEncoder().encode(dato);
    const b = new BytesDemo(origen.length);
    b.set(origen);
    return b;
  }

  static unir(partes: readonly Uint8Array[]): BytesDemo {
    const b = new BytesDemo(partes.reduce((n, p) => n + p.length, 0));
    let i = 0;
    for (const p of partes) { b.set(p, i); i += p.length; }
    return b;
  }

  /** ¿Aparece este texto dentro de los bytes? */
  contieneTexto(texto: string): boolean {
    const q = new TextEncoder().encode(texto);
    for (let i = 0; i + q.length <= this.length; i++) if (q.every((v, j) => this[i + j] === v)) return true;
    return false;
  }

  override includes(valor: number | string, desde?: number): boolean {
    return typeof valor === 'string' ? this.contieneTexto(valor) : super.includes(valor, desde);
  }

  override toString(codificacion: Codificacion = 'utf8'): string {
    if (codificacion === 'hex') return Array.from(this, (x) => x.toString(16).padStart(2, '0')).join('');
    if (codificacion === 'utf8') return new TextDecoder().decode(this);
    let binario = '';
    for (const x of this) binario += String.fromCharCode(x);
    return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
}

export const BufferNavegador = { from: BytesDemo.desde.bind(BytesDemo), concat: BytesDemo.unir.bind(BytesDemo) };
const entorno = globalThis as unknown as { Buffer?: unknown };
entorno.Buffer ??= BufferNavegador;

function acumulador(cerrar: (datos: Uint8Array) => Uint8Array) {
  const partes: Uint8Array[] = [];
  return {
    update(d: string | Uint8Array) { partes.push(aBytes(d)); return this; },
    digest(codificacion: Codificacion = 'hex') { return BytesDemo.desde(cerrar(BytesDemo.unir(partes))).toString(codificacion); },
  };
}

export const createHash = (_algoritmo: 'sha256') => acumulador(sha256);
export const createHmac = (_algoritmo: 'sha256', clave: string | Uint8Array) => acumulador((d) => hmacSha256(aBytes(clave), d));
export const randomUUID = () => globalThis.crypto.randomUUID();
export const randomBytes = (n: number) => BytesDemo.desde(globalThis.crypto.getRandomValues(new Uint8Array(n)));
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i]! ^ b[i]!;
  return d === 0;
}
