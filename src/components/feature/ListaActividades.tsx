import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { fechaTecnica, type FilaActividad, type OrdenLista } from '@/application/cronograma-vista';
import { EstadoDeActividad } from './ActividadComun';

export interface ListaActividadesProps {
  filas: readonly FilaActividad[];
  orden: OrdenLista;
  onOrden: (o: OrdenLista) => void;
  onAbrir: (f: FilaActividad) => void;
}

/** Las mismas actividades del Gantt en forma de lista; en pantallas angostas cada fila es una tarjeta. */
export function ListaActividades({ filas, orden, onOrden, onAbrir }: ListaActividadesProps) {
  const porFecha = orden !== 'prioridad';
  const IconoFecha = orden === 'fecha' ? ArrowUp : orden === 'fecha-desc' ? ArrowDown : ArrowUpDown;
  return <div className="kv-cr-lista">
    <table aria-label="Actividades del cronograma">
      <thead><tr>
        <th>Actividad</th><th>Proyecto</th><th>Responsable</th><th>Compuerta</th>
        <th aria-sort={orden === 'fecha' ? 'ascending' : orden === 'fecha-desc' ? 'descending' : 'none'}>
          <button type="button" onClick={() => onOrden(orden === 'fecha' ? 'fecha-desc' : 'fecha')}>Fecha comprometida<IconoFecha size={13} aria-hidden="true" /></button></th>
        <th><button type="button" aria-pressed={!porFecha} title="Atrasadas primero" onClick={() => onOrden('prioridad')}>Estado<ArrowUpDown size={13} aria-hidden="true" /></button></th>
        <th>Retraso</th>
      </tr></thead>
      <tbody>{filas.map((f) => {
        const { actividad: a, estado, diasRetraso } = f.evaluada;
        return <tr key={f.clave} data-atrasada={estado === 'atrasada' || undefined}>
          <th scope="row"><button type="button" onClick={() => onAbrir(f)}>{a.nombre}</button></th>
          <td data-t="Proyecto"><Link to={`/proyectos/${encodeURIComponent(f.proyectoId)}?tab=cronograma`} title={f.proyecto}><span className="kv-cr-folio">{f.folio}</span></Link></td>
          <td data-t="Responsable">{a.responsable ?? 'Sin asignar'}</td>
          <td data-t="Compuerta">{a.compuerta}</td>
          <td data-t="Fecha comprometida" className="kv-cr-fecha">{fechaTecnica(a.finPlan)}</td>
          <td data-t="Estado"><EstadoDeActividad estado={estado} /></td>
          <td data-t="Retraso" className={diasRetraso > 0 ? 'kv-cr-dias' : 'kv-cr-suave'}>{diasRetraso > 0 ? `${diasRetraso} d` : '—'}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
