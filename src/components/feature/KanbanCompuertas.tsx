import { Link } from 'react-router-dom';
import { ETAPAS } from '@/application/panel';
import { NOMBRE_COMPUERTA } from '@/domain/compuertas/compuerta';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ProyectoVista } from './ProyectoVista';

/**
 * Tablero por compuerta. Es de lectura: no se arrastra, porque una compuerta solo avanza con las reglas Stage-Gate
 * y la aprobación de una persona desde la ficha del proyecto.
 */
export function KanbanCompuertas({ proyectos }: { proyectos: readonly ProyectoVista[] }) {
  return (
    <>
      <p className="kv-suave" style={{ marginTop: 0 }}>Para avanzar una compuerta abre el proyecto: se comprueban documentos, validaciones y permisos antes de liberarla.</p>
      <div className="kv-kanban">
        {ETAPAS.map((etapa) => {
          const lista = proyectos.filter((p) => p.etapa === etapa);
          return (
            <section key={etapa} className="kv-kanban__columna" aria-label={`Etapa ${etapa}`}>
              <h3><span>{etapa}<small>{etapa === 'Completo' ? 'Trámite concluido' : NOMBRE_COMPUERTA[etapa]}</small></span><span>{lista.length}</span></h3>
              {lista.length === 0 ? <p className="kv-vacio">Sin proyectos.</p> : (
                <ul>{lista.map((p) => (
                  <li key={p.id} className={'kv-kanban__tarjeta' + ((p.bloqueantes ?? 0) > 0 ? ' kv-kanban__tarjeta--bloqueada' : '')}>
                    <span className="kv-mono">{p.folio}</span>
                    <Link to={p.to}><strong>{p.nombre}</strong></Link>
                    <span className="kv-suave">{p.cliente}</span>
                    <dl>
                      {p.potenciaKw != null && <><dt>Potencia</dt><dd>{p.potenciaKw} kW AC</dd></>}
                      <dt>Etapa</dt><dd>{p.etapa}</dd>
                      <dt>Documentos</dt><dd>{p.documentos ?? 'No disponible'}</dd>
                      <dt>Próxima acción</dt><dd>{p.proxima?.texto ?? '—'}</dd>
                      <dt>Responsable</dt><dd>{p.proxima?.responsable ?? 'Sin asignar'}</dd>
                      <dt>Último movimiento</dt><dd className="kv-mono">{p.ultimoMovimiento ?? '—'}</dd>
                    </dl>
                    <span>{p.bloqueantes == null ? <StatusBadge tono="neutro">No evaluable</StatusBadge>
                      : p.bloqueantes > 0 ? <StatusBadge tono="error" variante="solido">{p.bloqueantes} bloqueantes</StatusBadge>
                        : <StatusBadge tono="ok" variante="suave">Sin bloqueantes</StatusBadge>}</span>
                  </li>
                ))}</ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
