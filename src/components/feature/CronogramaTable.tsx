import { Link } from 'react-router-dom';
import type { Actividad, ActividadEvaluada, EstadoActividad } from '@/domain/cronograma/actividad';
import { StatusBadge } from '@/components/ui/StatusBadge';

const etiqueta: Record<EstadoActividad, { texto: string; tono: 'ok' | 'alerta' | 'error' | 'neutro' }> = {
  completada: { texto: 'Completada', tono: 'ok' },
  atrasada: { texto: 'Atrasada', tono: 'error' },
  en_curso: { texto: 'En curso', tono: 'alerta' },
  pendiente: { texto: 'Pendiente', tono: 'neutro' },
};

export interface CronogramaTableProps {
  actividades: readonly ActividadEvaluada[];
  /** Si se da, agrega el proyecto a la información secundaria de cada actividad. */
  proyectoDe?: (actividad: Actividad) => { folio: string; to: string } | undefined;
}

export function CronogramaTable({ actividades, proyectoDe }: CronogramaTableProps) {
  return (
    <div className="kv-tabla-scroll kv-tabla-scroll--ajustada">
      <table className="kv-tabla-cronograma" aria-label="Cronograma">
        <thead><tr><th>Actividad</th><th>Plan</th><th>Fin real</th><th>Estado</th></tr></thead>
        <tbody>
          {actividades.map(({ actividad: a, estado, diasRetraso }) => {
            const p = proyectoDe?.(a);
            return (
              <tr key={`${p?.folio ?? ''}-${a.id}`}>
                <th scope="row">
                  <span className="kv-doc__nombre">{a.nombre}</span>
                  <span className="kv-doc__detalle">
                    {p && <><Link to={p.to}>{p.folio}</Link> · </>}{a.compuerta} · {a.responsable ?? 'Sin asignar'}
                  </span>
                </th>
                <td className="kv-cronograma__plan"><span>Inicio <strong>{a.inicioPlan}</strong></span><span>Fin <strong>{a.finPlan}</strong></span></td>
                <td className="kv-mono kv-nowrap">{a.finReal ?? '—'}</td>
                <td className="kv-cronograma__estado"><StatusBadge tono={etiqueta[estado].tono} variante="suave">{etiqueta[estado].texto}</StatusBadge>{diasRetraso > 0 && <span className="kv-suave"> +{diasRetraso} d</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
