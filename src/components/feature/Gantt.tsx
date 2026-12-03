import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type MouseEvent, type FocusEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Folder, FolderOpen, TriangleAlert } from 'lucide-react';
import {
  descripcionActividad, diaSemana, ESCALAS, fechaTecnica, geometria, lineaDeTiempo, porcentajeCompletadas, TEXTO_ACTIVIDAD,
  type Escala, type FilaActividad, type GrupoProyecto,
} from '@/application/cronograma-vista';
import { NOMBRE_COMPUERTA } from '@/domain/compuertas/compuerta';
import { sumarDias } from '@/domain/fechas/fechas';

export interface ControlGantt { irAHoy(): void; mover(sentido: -1 | 1): void }

export interface GanttProps {
  grupos: readonly GrupoProyecto[];
  hoy: string;
  escala: Escala;
  abiertos: ReadonlySet<string>;
  onAlternar: (folio: string) => void;
  onAbrir: (f: FilaActividad) => void;
  /** Avisa si queda recorrido hacia atrás o hacia delante. */
  onLimites: (l: { antes: boolean; despues: boolean }) => void;
}

interface Globo { fila: FilaActividad; x: number; y: number }

/** Diagrama de Gantt de solo lectura: plan, ejecutado, retraso, hitos y la línea de hoy. */
export const Gantt = forwardRef<ControlGantt, GanttProps>(function Gantt({ grupos, hoy, escala, abiertos, onAlternar, onAbrir, onLimites }, ref) {
  const caja = useRef<HTMLDivElement>(null);
  const columna = useRef<HTMLDivElement>(null);
  const [globo, setGlobo] = useState<Globo | null>(null);
  const t = lineaDeTiempo(grupos.flatMap((g) => g.filas), hoy, escala);
  const xHoy = t.x(hoy) + t.pxDia / 2;

  const limites = () => { const c = caja.current; if (c) onLimites({ antes: c.scrollLeft > 1, despues: c.scrollLeft + c.clientWidth < c.scrollWidth - 1 }); };
  const irAHoy = (suave = true) => {
    const c = caja.current;
    if (!c) return;
    const visible = c.clientWidth - (columna.current?.offsetWidth ?? 0);
    c.scrollTo({ left: Math.max(0, xHoy - visible * 0.4), behavior: suave ? 'smooth' : 'auto' });
    requestAnimationFrame(limites);
  };
  useImperativeHandle(ref, () => ({ irAHoy: () => irAHoy(), mover: (s) => caja.current?.scrollBy({ left: s * ESCALAS[escala].salto * t.pxDia, behavior: 'smooth' }) }));
  // Al entrar y al cambiar de escala se muestra el periodo actual.
  useEffect(() => { irAHoy(false); }, [escala, t.desde]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { limites(); window.addEventListener('resize', limites); return () => window.removeEventListener('resize', limites); });

  const mostrar = (fila: FilaActividad) => (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = 'clientX' in e ? e.clientX : r.left + Math.min(r.width / 2, 200);
    setGlobo({ fila, x: Math.min(Math.max(x, 140), window.innerWidth - 140), y: r.top });
  };

  const fondo = <span className="kv-cr-fondo" aria-hidden="true">
    {t.finesDeSemana.map((x) => <i key={x} className="kv-cr-finde" style={{ left: x, width: t.pxDia * 2 }} />)}
    {t.marcas.map((m) => <i key={m.fecha} className="kv-cr-linea" style={{ left: m.x }} />)}
    <i className="kv-cr-hoy" style={{ left: xHoy }} />
  </span>;

  return (
    <div className="kv-cr-gantt" ref={caja} role="region" aria-label="Diagrama de Gantt" tabIndex={0} onScroll={() => { setGlobo(null); limites(); }} style={{ '--kv-cr-pista': `${t.ancho}px` } as CSSProperties}>
      <div className="kv-cr-lienzo">
        <div className="kv-cr-cab">
          <div className="kv-cr-col kv-cr-col--cab" ref={columna}>Proyecto y actividad</div>
          <div className="kv-cr-pista kv-cr-escala">
            <div>{t.superiores.map((s) => <span key={s.fecha} className="kv-cr-mes" style={{ left: s.x, width: s.ancho }}><b>{s.ancho > 54 ? s.etiqueta : ''}</b></span>)}</div>
            <div>{t.marcas.map((m) => <span key={m.fecha} className="kv-cr-marca" data-finde={escala === 'dias' && (diaSemana(m.fecha) === 0 || diaSemana(m.fecha) === 6) ? true : undefined} style={{ left: m.x, width: m.ancho }}>{m.ancho > 20 ? m.etiqueta : ''}</span>)}</div>
            <span className="kv-cr-hoy-etiqueta" style={{ left: xHoy }}>Hoy</span>
          </div>
        </div>
        {grupos.map((g) => {
          const abierto = abiertos.has(g.folio);
          const avance = porcentajeCompletadas(g.completadas, g.total);
          const inicio = g.filas.map((f) => f.evaluada.actividad.inicioPlan).sort()[0]!;
          const fin = g.filas.map((f) => f.evaluada.actividad.finPlan).sort().at(-1)!;
          return (
            <section key={g.folio} className="kv-cr-grupo" aria-label={`Proyecto ${g.folio}`}>
              <div className="kv-cr-fila kv-cr-fila--grupo">
                <div className="kv-cr-col">
                  <button type="button" className="kv-cr-plegar" aria-expanded={abierto} aria-label={`${abierto ? 'Contraer' : 'Expandir'} ${g.folio}`} onClick={() => onAlternar(g.folio)}>
                    {abierto ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                    {abierto ? <FolderOpen size={17} aria-hidden="true" /> : <Folder size={17} aria-hidden="true" />}
                  </button>
                  <div className="kv-cr-proyecto">
                    <Link to={`/proyectos/${encodeURIComponent(g.proyectoId)}?tab=cronograma`} title={g.nombre}><span className="kv-cr-folio">{g.folio}</span> <strong>{g.nombre}</strong></Link>
                    <span className="kv-cr-proyecto__datos">
                      <span className="kv-cr-etapa" title={g.etapa ? `Compuerta actual: ${NOMBRE_COMPUERTA[g.etapa]}` : 'Trámite concluido'}>{g.etapa ?? 'Concluido'}</span>
                      <span>{g.filas.length} {g.filas.length === 1 ? 'actividad' : 'actividades'}</span>
                      {g.atrasadas > 0 && <span className="kv-cr-atraso"><TriangleAlert size={12} aria-hidden="true" />{g.atrasadas} {g.atrasadas === 1 ? 'atrasada' : 'atrasadas'}</span>}
                      {avance !== null && <span className="kv-cr-avance" title={`${g.completadas} de ${g.total} actividades completadas`}><progress max={g.total} value={g.completadas} aria-label={`Actividades completadas de ${g.folio}`} />{avance}%</span>}
                    </span>
                  </div>
                </div>
                <div className="kv-cr-pista" onClick={() => onAlternar(g.folio)} aria-hidden="true">
                  {fondo}
                  {!abierto && <span className="kv-cr-resumen-barra" style={{ left: t.x(inicio), width: Math.max(6, t.x(sumarDias(fin, 1)) - t.x(inicio)) }} title={`Periodo planeado: ${fechaTecnica(inicio)} a ${fechaTecnica(fin)}`} />}
                </div>
              </div>
              {abierto && g.filas.map((f) => {
                const { actividad: a, estado, diasRetraso } = f.evaluada;
                const b = geometria(f, t, hoy);
                return (
                  <div className="kv-cr-fila" key={f.clave}>
                    <button type="button" className="kv-cr-col kv-cr-actividad" onClick={() => onAbrir(f)}>
                      <span title={a.nombre}>{a.nombre}</span>
                      <small><span>{a.compuerta} · {a.responsable ?? 'Sin asignar'}</span>{diasRetraso > 0 && <em>· +{diasRetraso} d</em>}</small>
                    </button>
                    <button type="button" className="kv-cr-pista" aria-label={`${descripcionActividad(f)}. Ver detalle`} onClick={() => { setGlobo(null); onAbrir(f); }}
                      onMouseMove={mostrar(f)} onMouseLeave={() => setGlobo(null)} onFocus={mostrar(f)} onBlur={() => setGlobo(null)}>
                      {fondo}
                      <span className={`kv-cr-plan${estado === 'en_curso' ? ' kv-cr-plan--curso' : ''}`} style={{ left: b.plan.x, width: b.plan.ancho }} />
                      {b.real && <span className="kv-cr-real" style={{ left: b.real.x, width: b.real.ancho }} />}
                      {b.retraso && <span className="kv-cr-retraso" style={{ left: b.retraso.x, width: b.retraso.ancho }} />}
                      {b.hito !== null && <span className={`kv-cr-hito${a.finReal ? '' : ' kv-cr-hito--pendiente'}`} style={{ left: b.hito }} />}
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      {globo && (() => {
        const { actividad: a, estado, diasRetraso } = globo.fila.evaluada;
        return <div className="kv-cr-globo" role="presentation" style={{ left: globo.x, top: globo.y }}>
          <strong>{a.nombre}</strong>
          <span>{fechaTecnica(a.inicioPlan)} – {fechaTecnica(a.finPlan)}</span>
          <span>{TEXTO_ACTIVIDAD[estado]}{a.finReal ? ` el ${fechaTecnica(a.finReal)}` : ''}{diasRetraso > 0 ? ` · ${diasRetraso} d de retraso` : ''}</span>
        </div>;
      })()}
    </div>
  );
});

export function LeyendaGantt() {
  return <ul className="kv-cr-leyenda" aria-label="Leyenda">
    <li><i className="kv-cr-muestra kv-cr-muestra--plan" />Planeado</li>
    <li><i className="kv-cr-muestra kv-cr-muestra--curso" />En curso (periodo planeado)</li>
    <li><i className="kv-cr-muestra kv-cr-muestra--real" />Ejecutado</li>
    <li><i className="kv-cr-muestra kv-cr-muestra--retraso" />Retraso</li>
    <li><i className="kv-cr-rombo" />Hito completado</li>
    <li><i className="kv-cr-rombo kv-cr-rombo--pendiente" />Hito pendiente</li>
    <li><i className="kv-cr-muestra kv-cr-muestra--hoy" />Hoy</li>
    <li><i className="kv-cr-muestra kv-cr-muestra--resumen" />Periodo del proyecto (contraído)</li>
  </ul>;
}
