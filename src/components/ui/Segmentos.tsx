export interface OpcionSegmento<T extends string> { id: T; texto: string; cuenta?: number }

/** Selector de vista (botones con estado). */
export function Segmentos<T extends string>({ opciones, activa, onCambiar, etiqueta }: { opciones: readonly OpcionSegmento<T>[]; activa: T; onCambiar: (id: T) => void; etiqueta: string }) {
  return (
    <div className="kv-segmentos" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === activa} onClick={() => onCambiar(o.id)}>
          {o.texto}{o.cuenta !== undefined && <span className="kv-cuenta">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  );
}
