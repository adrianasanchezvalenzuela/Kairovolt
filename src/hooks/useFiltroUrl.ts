import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Un filtro guardado en la dirección: los indicadores pueden enlazar a una vista ya filtrada. */
export function useFiltroUrl<T extends string = string>(nombre: string, porDefecto: NoInfer<T>, validos?: readonly T[]): [T, (v: T) => void] {
  const [params, setParams] = useSearchParams();
  const crudo = params.get(nombre) as T | null;
  const valor = crudo !== null && (!validos || validos.includes(crudo)) ? crudo : porDefecto;
  const fijar = useCallback((v: T) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (v === porDefecto) n.delete(nombre); else n.set(nombre, v);
    return n;
  }, { replace: true }), [nombre, porDefecto, setParams]);
  return [valor, fijar];
}
