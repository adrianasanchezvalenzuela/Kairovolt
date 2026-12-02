import type { SeguimientoProyecto } from '@/application/seguimiento-proyecto';
import type { Observacion, SeguimientoObservacion } from '@/domain/observaciones/observacion';
import { EmptyState } from '@/components/ui/Estados';
import { Boton } from '@/components/ui/Boton';
import { StatusBadge } from '@/components/ui/StatusBadge';

const etiqueta: Record<SeguimientoObservacion, { texto: string; tono: 'ok' | 'alerta' | 'error' | 'neutro' }> = {
  cerrada: { texto: 'Cerrada', tono: 'ok' },
  vencida: { texto: 'Vencida', tono: 'error' },
  sin_compromiso: { texto: 'Sin fecha compromiso', tono: 'alerta' },
  en_plazo: { texto: 'En plazo', tono: 'neutro' },
};

interface Props {
  observaciones: SeguimientoProyecto['observaciones'];
  /** Si se da, cada observación abierta muestra el botón "Cerrar". */
  onCerrar?: (o: Observacion) => void;
  ocupado?: boolean;
}

export function ObservacionesTable({ observaciones, onCerrar, ocupado }: Props) {
  if (observaciones.length === 0) return <EmptyState compacto titulo="Sin observaciones" descripcion="Aún no hay observaciones registradas para este proyecto." />;
  return (
    <div className="kv-tabla-scroll kv-tabla-scroll--ajustada"><table className="kv-tabla-observaciones">
      <thead><tr><th>Observación</th><th>Seguimiento</th>{onCerrar && <th>Acción</th>}</tr></thead>
      <tbody>
        {observaciones.map(({ observacion: o, seguimiento }) => (
          <tr key={o.id}>
            <th scope="row">
              <span className="kv-doc__nombre">{o.descripcion}</span>
              <span className="kv-doc__detalle">{o.compuerta} · {o.origen.toUpperCase()} · {o.responsable ?? 'Sin asignar'} · Compromiso: {o.fechaCompromiso ?? '—'}</span>
            </th>
            <td className="kv-doc__estado"><StatusBadge tono={etiqueta[seguimiento].tono} variante="suave">{etiqueta[seguimiento].texto}</StatusBadge></td>
            {onCerrar && <td className="kv-doc__accion">{o.estado !== 'cerrada' && <Boton tamano="sm" disabled={ocupado} onClick={() => onCerrar(o)}>Cerrar</Boton>}</td>}
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
