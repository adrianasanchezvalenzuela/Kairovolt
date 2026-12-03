import { Link } from 'react-router-dom';
import { Lock, OctagonAlert } from 'lucide-react';
import { ETAPAS } from '@/application/panel';
import { Expediente, NOMBRE_CORTO, nombreOficial } from './ProyectoPartes';
import type { ProyectoVista } from './ProyectoVista';
import '@/styles/proyectos.css';

/**
 * Tablero por compuerta. Es de lectura: no se arrastra, porque una compuerta solo avanza con las reglas Stage-Gate
 * y la aprobación de una persona desde la ficha del proyecto.
 */
export function KanbanCompuertas({ proyectos }: { proyectos: readonly ProyectoVista[] }) {
  return (
    <>
      <p className="kv-pr-nota"><Lock size={13} aria-hidden="true" />Las compuertas se liberan desde cada proyecto, con sus validaciones y permisos.</p>
      <div className="kv-pr-tablero" tabIndex={0} role="region" aria-label="Tablero por compuerta">
        {ETAPAS.map((etapa) => {
          const lista = proyectos.filter((p) => p.etapa === etapa);
          const titulo = etapa === 'Completo' ? 'Concluidos' : NOMBRE_CORTO[etapa];
          return (
            <section key={etapa} className="kv-pr-columna" aria-label={`Etapa ${etapa}`}>
              <h3 title={nombreOficial(etapa)}><span>{etapa !== 'Completo' && <span className="kv-mono">{etapa} </span>}{titulo}</span><span className="kv-pr-cuenta">{lista.length}</span>
                <small>{nombreOficial(etapa)}</small></h3>
              {lista.length === 0 ? <p className="kv-pr-columna__vacia">Sin proyectos en esta etapa.</p> : (
                <ul>{lista.map((p) => (
                  <li key={p.id} className={'kv-pr-ficha' + ((p.bloqueantes ?? 0) > 0 ? ' kv-pr-ficha--bloqueada' : '')}>
                    <span className="kv-pr-ficha__cab"><span className="kv-mono">{p.folio}</span>
                      {p.bloqueantes == null ? <span className="kv-pr-suave">No evaluable</span>
                        : <span className={`kv-pr-marca kv-pr-marca--${p.bloqueantes > 0 ? 'error' : 'neutro'}`}><OctagonAlert size={13} aria-hidden="true" />{p.bloqueantes} bloq.</span>}</span>
                    <Link to={p.to} className="kv-pr-ficha__nombre">{p.nombre}</Link>
                    <span className="kv-pr-suave">{p.cliente}</span>
                    <Expediente p={p} sufijo="" />
                    {p.proxima && <Link to={p.proxima.to} className="kv-pr-ficha__accion">{p.proxima.texto}</Link>}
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
