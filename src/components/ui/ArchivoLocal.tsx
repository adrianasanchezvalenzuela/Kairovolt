/**
 * En la demostración los archivos los sirve el backend del navegador: una etiqueta <img>, <iframe> o <a> no pasa por
 * `fetch`, así que se convierten antes en una URL `blob:`. Fuera de /demo la URL se usa tal cual.
 */
import { useEffect, useState, type AnchorHTMLAttributes } from 'react';
import { esRutaDemo } from '@/demo/modo';

export function useUrlArchivo(url: string): string | undefined {
  const demo = esRutaDemo();
  const [local, setLocal] = useState<string>();
  useEffect(() => {
    if (!demo) return;
    let vigente = true;
    let creada: string | undefined;
    void fetch(url).then(async (r) => {
      if (!r.ok) return;
      const blob = await r.blob();
      if (vigente) setLocal((creada = URL.createObjectURL(blob)));
    }).catch(() => undefined);
    return () => { vigente = false; if (creada) URL.revokeObjectURL(creada); setLocal(undefined); };
  }, [demo, url]);
  return demo ? local : url;
}

export function EnlaceArchivo({ href, ...resto }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...resto} href={useUrlArchivo(href)} />;
}
