import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, ChartNoAxesGantt, ChevronLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown, List, X } from 'lucide-react';
import {
  abiertoInicial, agruparCronograma, ESCALAS, ESTADOS_FILTRO, ordenarFilas, porcentajeCompletadas, TEXTO_FILTRO,
  type Escala, type FilaActividad, type FiltroEstado, type OrdenLista,
} from '@/application/cronograma-vista';
import { ICONO_ACTIVIDAD } from '@/components/feature/ActividadComun';
import { DetalleActividad } from '@/components/feature/DetalleActividad';
import { Gantt, LeyendaGantt, type ControlGantt } from '@/components/feature/Gantt';
import { ListaActividades } from '@/components/feature/ListaActividades';
import { Boton } from '@/components/ui/Boton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import { esRutaDemo } from '@/demo/modo';
import type { EstadoActividad } from '@/domain/cronograma/actividad';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import '@/styles/cronograma.css';

const INDICADORES: [EstadoActividad, string][] = [['atrasada', 'Actividades atrasadas'], ['en_curso', 'Actividades en curso'], ['pendiente', 'Actividades pendientes'], ['completada', 'Actividades completadas']];

/** Cronograma de todos los proyectos: Gantt o lista, sobre las actividades de la fuente (Zoho Projects en modo real). */
export function Cronograma() {
  const { items, error, recargar, hoy } = useCartera();
  const [vista, setVista] = useFiltroUrl<'gantt' | 'tabla'>('vista', 'gantt', ['gantt', 'tabla']);
  const [estado, setEstado] = useFiltroUrl<FiltroEstado>('estado', 'todas', ESTADOS_FILTRO);
  const [folio, setFolio] = useFiltroUrl('folio', 'todos');
  const [compuerta, setCompuerta] = useFiltroUrl('compuerta', 'todas');
  const [escala, setEscala] = useFiltroUrl<Escala>('escala', 'semanas', Object.keys(ESCALAS) as Escala[]);
  const [orden, setOrden] = useFiltroUrl<OrdenLista>('orden', 'prioridad', ['prioridad', 'fecha', 'fecha-desc']);
  const [, setParams] = useSearchParams();
  /** null = todavía no se ha plegado nada a mano: se abre solo un proyecto. */
  const [elegidos, setElegidos] = useState<ReadonlySet<string> | null>(null);
  const [fila, setFila] = useState<FilaActividad | null>(null);
  const [limites, setLimites] = useState({ antes: false, despues: false });
  const gantt = useRef<ControlGantt>(null);
  const alLimites = useCallback((l: { antes: boolean; despues: boolean }) => setLimites((p) => (p.antes === l.antes && p.despues === l.despues ? p : l)), []);

  const grupos = useMemo(() => agruparCronograma(items ?? [], { estado, folio, compuerta }), [items, estado, folio, compuerta]);
  const filas = useMemo(() => ordenarFilas(grupos.flatMap((g) => g.filas), orden), [grupos, orden]);

  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando cronograma…" />;

  const todas = items.flatMap((i) => i.analisis.seguimiento.actividades);
  const cuenta = (e: EstadoActividad) => todas.filter((f) => f.estado === e).length;
  const avance = porcentajeCompletadas(cuenta('completada'), todas.length);
  const inicial = abiertoInicial(grupos);
  const abiertos: ReadonlySet<string> = elegidos ?? new Set(grupos.length === 1 || !inicial ? grupos.map((g) => g.folio) : [inicial]);
  const todosAbiertos = grupos.length > 0 && grupos.every((g) => abiertos.has(g.folio));
  const alternar = (f: string) => { const n = new Set(abiertos); if (!n.delete(f)) n.add(f); setElegidos(n); };
  const hayFiltros = estado !== 'todas' || folio !== 'todos' || compuerta !== 'todas';
  const limpiar = () => setParams((p) => { const n = new URLSearchParams(p); ['estado', 'folio', 'compuerta'].forEach((k) => n.delete(k)); return n; }, { replace: true });
  const filtro = (etiqueta: string, valor: string, neutro: string, fijar: (v: string) => void, opciones: [string, string][]) =>
    <label className={`kv-cr-filtro${valor !== neutro ? ' kv-cr-filtro--activo' : ''}`}><span>{etiqueta}</span><select value={valor} onChange={(e) => fijar(e.target.value)}>{opciones.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;

  return (
    <div className="kv-cr">
      <PageHeader titulo="Cronograma" meta="Planificación y seguimiento de actividades."
        acciones={<div className="kv-cr-selector" role="group" aria-label="Vista">
          <button type="button" aria-pressed={vista === 'gantt'} onClick={() => setVista('gantt')}><ChartNoAxesGantt size={15} aria-hidden="true" />Cronograma</button>
          <button type="button" aria-pressed={vista === 'tabla'} onClick={() => setVista('tabla')}><List size={15} aria-hidden="true" />Lista</button>
        </div>} />

      <ul className="kv-cr-indicadores" aria-label="Estado de las actividades">{INDICADORES.map(([e, texto]) => {
        const I = ICONO_ACTIVIDAD[e]; const n = cuenta(e);
        return <li key={e}><button type="button" className={`kv-cr-indicador kv-cr-indicador--${n > 0 || e !== 'atrasada' ? e : 'completada'}`} aria-pressed={estado === e} onClick={() => setEstado(estado === e ? 'todas' : e)}>
          <span aria-hidden="true"><I size={18} /></span><strong>{n}</strong><span>{texto}</span></button></li>;
      })}</ul>

      <div className="kv-cr-general">
        <span>Actividades completadas</span>
        {avance === null ? <em>Sin actividades registradas</em> : <>
          <progress max={todas.length} value={cuenta('completada')} aria-label="Porcentaje de actividades completadas" />
          <strong>{avance}%</strong><small>{cuenta('completada')} de {todas.length} · no mide el avance físico de obra</small></>}
      </div>

      <div className="kv-cr-barra">
        {filtro('Mostrar', estado, 'todas', (v) => setEstado(v as FiltroEstado), ESTADOS_FILTRO.map((e) => [e, TEXTO_FILTRO[e]]))}
        {filtro('Proyecto', folio, 'todos', setFolio, [['todos', 'Todos'], ...items.map((i): [string, string] => [i.proyecto.folio, i.proyecto.folio])])}
        {filtro('Etapa', compuerta, 'todas', setCompuerta, [['todas', 'Todas'], ...['G0', 'G1', 'G2', 'G3'].map((g): [string, string] => [g, g])])}
        {hayFiltros && <button type="button" className="kv-cr-texto" onClick={limpiar}><X size={14} aria-hidden="true" />Limpiar</button>}
        <span className="kv-cr-cuenta" role="status">{filas.length} {filas.length === 1 ? 'actividad visible' : 'actividades visibles'}</span>
      </div>

      {vista === 'gantt' && filas.length > 0 && <div className="kv-cr-controles">
        <div className="kv-cr-selector" role="group" aria-label="Escala temporal">{(Object.keys(ESCALAS) as Escala[]).map((e) => <button key={e} type="button" aria-pressed={escala === e} onClick={() => setEscala(e)}>{ESCALAS[e].texto}</button>)}</div>
        <div className="kv-cr-navegar" role="group" aria-label="Navegación temporal">
          <Boton tamano="sm" aria-label="Periodo anterior" disabled={!limites.antes} onClick={() => gantt.current?.mover(-1)}><ChevronLeft size={15} aria-hidden="true" /></Boton>
          <Boton tamano="sm" onClick={() => gantt.current?.irAHoy()}><CalendarCheck size={15} aria-hidden="true" /> Hoy</Boton>
          <Boton tamano="sm" aria-label="Periodo siguiente" disabled={!limites.despues} onClick={() => gantt.current?.mover(1)}><ChevronRight size={15} aria-hidden="true" /></Boton>
        </div>
        <button type="button" className="kv-cr-texto kv-cr-todos" onClick={() => setElegidos(new Set(todosAbiertos ? [] : grupos.map((g) => g.folio)))}>
          {todosAbiertos ? <><ChevronsDownUp size={15} aria-hidden="true" />Contraer todos</> : <><ChevronsUpDown size={15} aria-hidden="true" />Expandir todos</>}</button>
      </div>}
      {vista === 'tabla' && filas.length > 0 && <div className="kv-cr-controles">
        <label className="kv-cr-filtro"><span>Ordenar por</span><select value={orden} onChange={(e) => setOrden(e.target.value as OrdenLista)}><option value="prioridad">Prioridad (atrasadas primero)</option><option value="fecha">Fecha comprometida: próximas</option><option value="fecha-desc">Fecha comprometida: lejanas</option></select></label>
      </div>}

      {filas.length === 0
        ? <EmptyState compacto titulo="Sin actividades" descripcion={todas.length === 0 ? 'La fuente no tiene actividades con fechas de inicio y fin.' : 'No hay actividades con este filtro.'} />
        : vista === 'gantt' ? <>
          <Gantt ref={gantt} grupos={grupos} hoy={hoy} escala={escala} abiertos={abiertos} onAlternar={alternar} onAbrir={setFila} onLimites={alLimites} />
          <LeyendaGantt />
        </> : <ListaPaginada key={`${estado}-${folio}-${compuerta}-${orden}`} elementos={filas} porPagina={10} etiqueta="Actividades del cronograma">
          {(pagina) => <ListaActividades filas={pagina} orden={orden} onOrden={setOrden} onAbrir={setFila} />}
        </ListaPaginada>}

      {fila && <DetalleActividad fila={fila} demo={esRutaDemo()} onCerrar={() => setFila(null)} />}
    </div>
  );
}
