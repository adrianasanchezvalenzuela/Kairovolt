import { useEffect, useState, type ReactNode } from 'react';

interface ListaPaginadaProps<T> {
  elementos: readonly T[];
  porPagina?: number;
  etiqueta?: string;
  paginaInicial?: number;
  children: (elementos: readonly T[]) => ReactNode;
}

/** Presenta listas largas en grupos manejables y mantiene un control accesible de navegación. */
export function ListaPaginada<T>({ elementos, porPagina = 10, etiqueta = 'Resultados', paginaInicial = 1, children }: ListaPaginadaProps<T>) {
  const [pagina, setPagina] = useState(paginaInicial);
  const totalPaginas = Math.max(1, Math.ceil(elementos.length / porPagina));
  const paginaSegura = Math.min(pagina, totalPaginas);

  useEffect(() => {
    if (pagina !== paginaSegura) setPagina(paginaSegura);
  }, [pagina, paginaSegura]);

  const inicio = (paginaSegura - 1) * porPagina;
  const fin = Math.min(inicio + porPagina, elementos.length);

  return (
    <>
      {children(elementos.slice(inicio, fin))}
      {elementos.length > porPagina && (
        <nav className="kv-paginacion" aria-label={`Paginación: ${etiqueta}`}>
          <span className="kv-paginacion__resumen" aria-live="polite">
            Mostrando {inicio + 1}–{fin} de {elementos.length}
          </span>
          <div className="kv-paginacion__controles">
            <button type="button" className="kv-paginacion__boton" onClick={() => setPagina((actual) => Math.max(1, actual - 1))} disabled={paginaSegura === 1}>
              Anterior
            </button>
            <span className="kv-paginacion__pagina" aria-current="page">Página {paginaSegura} de {totalPaginas}</span>
            <button type="button" className="kv-paginacion__boton" onClick={() => setPagina((actual) => Math.min(totalPaginas, actual + 1))} disabled={paginaSegura === totalPaginas}>
              Siguiente
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
