import { Link } from 'react-router-dom';
import type { ActividadEvaluada } from '@/domain/cronograma/actividad';
import { diasEntre, sumarDias } from '@/domain/fechas/fechas';
import type { TipoHito } from '@/domain/entidades/hito';

export interface FilaGantt { evaluada: ActividadEvaluada; hito: TipoHito | null }
export interface GrupoGantt { folio: string; nombre: string; to: string; filas: readonly FilaGantt[] }

const HITOS: ReadonlySet<TipoHito> = new Set(['consulta_capacidad', 'obra_terminada', 'ingreso_cfe', 'dictamen_uvie', 'contrato_firmado', 'interconexion']);

/** Diagrama de Gantt de solo lectura: plan, avance real, retraso, hitos y la línea de hoy. */
export function Gantt({ grupos, hoy }: { grupos: readonly GrupoGantt[]; hoy: string }) {
  const todas = grupos.flatMap((g) => g.filas.map((f) => f.evaluada.actividad));
  const fechas = [...todas.flatMap((a) => [a.inicioPlan, a.finPlan, a.finReal ?? a.finPlan]), hoy].sort();
  const desde = sumarDias(fechas[0]!, -3);
  const total = diasEntre(desde, sumarDias(fechas.at(-1)!, 4));
  const x = (f: string) => (diasEntre(desde, f) / total) * 100;
  const ancho = (a: string, b: string) => `${Math.max(0.6, x(sumarDias(b, 1)) - x(a))}%`;
  const paso = total > 120 ? 28 : total > 60 ? 14 : 7;
  const marcas = Array.from({ length: Math.floor(total / paso) }, (_, i) => sumarDias(desde, i * paso));
  const lineaHoy = <span className="kv-gantt__hoy" style={{ left: `${x(hoy)}%` }} />;

  return (
    <>
      <div className="kv-caja kv-gantt" role="region" aria-label="Diagrama de Gantt" tabIndex={0}>
        <div className="kv-gantt__lienzo">
          <div className="kv-gantt__fila"><div className="kv-gantt__nombre"><strong>Actividad</strong><small>Responsable · compuerta</small></div>
            <div className="kv-gantt__pista kv-gantt__escala">{marcas.map((m) => <span key={m} style={{ left: `${x(m)}%` }}>{m.slice(5)}</span>)}{lineaHoy}</div></div>
          {grupos.map((g) => (
            <div key={g.folio}>
              <div className="kv-gantt__fila kv-gantt__fila--grupo"><div className="kv-gantt__nombre"><Link className="kv-mono" to={g.to}>{g.folio}</Link> <span className="kv-suave">{g.nombre}</span></div><div className="kv-gantt__pista">{lineaHoy}</div></div>
              {g.filas.map(({ evaluada: { actividad: a, estado, diasRetraso }, hito }) => {
                const finReal = a.finReal;
                const corte = estado === 'completada' ? finReal! : hoy;
                const texto = `${a.nombre}: planeado ${a.inicioPlan} a ${a.finPlan}; ${finReal ? `terminado ${finReal}` : estado === 'atrasada' ? `atrasada ${diasRetraso} días` : estado === 'en_curso' ? 'en curso' : 'pendiente'}`;
                return (
                  <div className="kv-gantt__fila" key={a.id}>
                    <div className="kv-gantt__nombre">{a.nombre}<small>{a.responsable ?? 'Sin asignar'} · {a.compuerta}{diasRetraso > 0 ? ` · +${diasRetraso} d` : ''}</small></div>
                    <div className="kv-gantt__pista" role="img" aria-label={texto} title={texto}>
                      <span className="kv-gantt__barra" style={{ left: `${x(a.inicioPlan)}%`, width: ancho(a.inicioPlan, a.finPlan) }} />
                      {finReal && <span className="kv-gantt__real" style={{ left: `${x(a.inicioPlan)}%`, width: ancho(a.inicioPlan, finReal < a.finPlan ? finReal : a.finPlan) }} />}
                      {diasRetraso > 0 && <span className="kv-gantt__retraso" style={{ left: `${x(sumarDias(a.finPlan, 1))}%`, width: ancho(sumarDias(a.finPlan, 1), corte) }} />}
                      {hito && HITOS.has(hito) && <span className={'kv-gantt__hito' + (finReal ? '' : ' kv-gantt__hito--pendiente')} style={{ left: `${x(finReal ?? a.finPlan)}%` }} />}
                      {lineaHoy}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ul className="kv-leyenda" aria-label="Leyenda">
        <li><i style={{ background: '#c3d3db' }} />Plan</li><li><i style={{ background: 'var(--kv-teal)' }} />Realizado</li><li><i style={{ background: 'var(--kv-error)' }} />Retraso</li>
        <li><i style={{ background: 'var(--kv-navy)', width: 8, transform: 'rotate(45deg)' }} />Hito (hueco = pendiente)</li><li><i style={{ background: 'var(--kv-ambar)', width: 3, height: 12 }} />Hoy ({hoy})</li>
      </ul>
      <p className="kv-suave" style={{ fontSize: 12 }}>La fuente de datos no registra dependencias entre actividades, por eso no se dibujan.</p>
    </>
  );
}
