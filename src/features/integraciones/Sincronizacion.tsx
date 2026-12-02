/** Simulador de sincronización: muestra qué se haría con un proyecto. Esta pantalla nunca escribe en Zoho. */
import { useState } from 'react';
import { tareasDeCompuertas, type ResultadoSimulacion } from '@/application/integracion-admin';
import { ESTADO_OPERACION, nombreOperacion, OPERACIONES_PREVISTAS, SERVICIO_DE, type EstadoOperacion } from '@/application/operaciones-sync';
import { useCartera } from '@/hooks/useExpediente';
import { integracionAdminRepositorio } from '@/infrastructure';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Boton } from '@/components/ui/Boton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function Sincronizacion({ demo }: { demo: boolean }) {
  const { items, error: errorCartera, recargar } = useCartera();
  const [q, setQ] = useState('');
  const [folio, setFolio] = useState('');
  const [simulando, setSimulando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoSimulacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (errorCartera) return <ErrorState titulo="No hay proyectos para simular" detalle={errorCartera} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando proyectos…" />;
  if (items.length === 0) return <EmptyState titulo="No hay proyectos" descripcion="Sin proyectos con folio KV no hay nada que simular." />;

  const buscado = q.trim().toLowerCase();
  const filtrados = items.filter(({ proyecto: p }) => !buscado || `${p.folio} ${p.nombre} ${p.cliente}`.toLowerCase().includes(buscado));
  const elegido = filtrados.find((i) => i.proyecto.folio === folio)?.proyecto ?? filtrados[0]?.proyecto;

  const simular = async () => {
    if (!elegido) return;
    setSimulando(true);
    setError(null);
    setResultado(null);
    try {
      setResultado(await integracionAdminRepositorio.simular({ folio: elegido.folio, nombre: elegido.nombre, tareas: tareasDeCompuertas(elegido), subcarpetas: ['G0', 'G1', 'G2', 'G3'] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado.');
    } finally {
      setSimulando(false);
    }
  };

  const vigente = resultado && resultado.folio === elegido?.folio ? resultado : null;
  const filas = vigente
    ? vigente.pasos.map((p) => ({ clave: p.clave, operacion: p.operacion, destino: p.destino, estado: p.estado as EstadoOperacion, error: p.error }))
    : OPERACIONES_PREVISTAS.map((p) => ({ clave: p.operacion, ...p, estado: 'pendiente' as EstadoOperacion, error: null as string | null }));

  return <>
    <div className="kv-filtros">
      <div className="kv-campo"><label htmlFor="s-q">Buscar proyecto</label><input id="s-q" type="search" placeholder="Folio, nombre o cliente" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="kv-campo"><label htmlFor="s-p">Proyecto</label>
        <select id="s-p" value={elegido?.folio ?? ''} onChange={(e) => setFolio(e.target.value)} disabled={!elegido}>
          {filtrados.map(({ proyecto: p }) => <option key={p.id} value={p.folio}>{p.folio} — {p.nombre}</option>)}
        </select>
      </div>
      <Boton variante="primario" cargando={simulando} disabled={!elegido} onClick={() => void simular()}>Simular sincronización</Boton>
    </div>
    <p className="kv-suave">{demo ? 'Simulación local con datos ficticios.' : 'La simulación lee Zoho para saber qué ya existe.'} No escribe nada; ejecutar de verdad no se ofrece aquí.</p>
    {error && <AlertPanel tono="error" onCerrar={() => setError(null)}>{error}</AlertPanel>}
    {vigente && vigente.advertencias.length > 0 && <AlertPanel tono="alerta" variante="en-linea"><ul>{vigente.advertencias.map((a) => <li key={a}>{a}</li>)}</ul></AlertPanel>}
    {!elegido ? <EmptyState compacto titulo="Sin resultados" descripcion="Cambia la búsqueda." /> : <>
      <h2>{vigente ? 'Resultado de la simulación' : 'Vista previa'} · <span className="kv-mono">{elegido.folio}</span></h2>
      <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Operaciones de sincronización">
        <thead><tr><th scope="col">Operación</th><th scope="col">Servicio</th><th scope="col">Estado</th><th scope="col">Detalle</th></tr></thead>
        <tbody>{filas.map((f) => <tr key={f.clave}>
          <td>{nombreOperacion(f.operacion)}</td><td>{SERVICIO_DE[f.destino] ?? f.destino}</td>
          <td><StatusBadge tono={ESTADO_OPERACION[f.estado].tono} variante="suave">{ESTADO_OPERACION[f.estado].texto}</StatusBadge></td>
          <td className="kv-suave">{f.error ?? ''}</td>
        </tr>)}</tbody>
      </table></div>
      {vigente && <details className="kv-grupo"><summary>Detalles avanzados</summary><ul className="kv-grupo__cuerpo kv-mono">{vigente.pasos.map((p) => <li key={p.clave}>{p.clave}</li>)}</ul></details>}
    </>}
  </>;
}
