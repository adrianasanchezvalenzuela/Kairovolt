import { useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronRight, Handshake, Inbox, KanbanSquare, List, MessagesSquare, Search, TimerReset, UserRound, X } from 'lucide-react';
import { filtrar, fechaCorta, responsablesDe, resumenInstalacion, SIN_RESPONSABLE, type FiltroEstado, type Filtros } from '@/application/solicitudes-vista';
import { calcularMetricas, type Periodo } from '@/domain/solicitudes/metricas';
import { ESTADOS_COMERCIALES, NOMBRE_ESTADO, NOMBRE_INMUEBLE, NOMBRE_MOTIVO, type Solicitud } from '@/domain/solicitudes/solicitud';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { EstadoSolicitud } from './comun';

const ESTADOS_FILTRO = ['', 'pendientes', 'seguimiento', ...ESTADOS_COMERCIALES] as const;

function Tarjeta({ s, onAbrir, kanban }: { s: Solicitud; onAbrir: () => void; kanban?: boolean }) {
  return <li className={`kv-so-item${kanban ? ' kv-so-item--kanban' : ''}${s.estado === 'nueva' ? ' kv-so-item--nueva' : ''}`}>
    <div className="kv-so-item__quien"><strong>{s.nombre}</strong><span className="kv-so-folio">{s.referencia}</span></div>
    <div className="kv-so-item__motivo"><span>{NOMBRE_MOTIVO[s.motivo]}</span><small>{resumenInstalacion(s)}</small></div>
    <span className="kv-so-item__dato"><CalendarDays size={13} aria-hidden="true" />{fechaCorta(s.creadaEn)}</span>
    <span className="kv-so-item__dato"><UserRound size={13} aria-hidden="true" />{s.responsable ?? 'Sin asignar'}</span>
    {!kanban && <EstadoSolicitud estado={s.estado} />}
    <button type="button" className="kv-so-ver" onClick={onAbrir} aria-label={`Ver detalle de ${s.nombre}, ${s.referencia}`}>Ver detalle<ChevronRight size={14} aria-hidden="true" /></button>
  </li>;
}

export function Bandeja({ solicitudes, periodo, onAbrir }: { solicitudes: readonly Solicitud[]; periodo: Periodo; onAbrir: (ref: string) => void }) {
  const [q, setQ] = useFiltroUrl('q', '');
  const [estado, setEstado] = useFiltroUrl<FiltroEstado>('estado', '', ESTADOS_FILTRO);
  const [motivo, setMotivo] = useFiltroUrl('motivo', '');
  const [inmueble, setInmueble] = useFiltroUrl('inmueble', '');
  const [responsable, setResponsable] = useFiltroUrl('responsable', '');
  const [vista, setVista] = useFiltroUrl<'lista' | 'kanban'>('vista', 'lista', ['lista', 'kanban']);
  const filtros: Filtros = { q, estado, motivo, inmueble, responsable };
  const visibles = filtrar(solicitudes, filtros, periodo);
  const m = calcularMetricas(solicitudes, [], [], periodo);
  const hayFiltros = !!(q || estado || motivo || inmueble || responsable);
  const [, setParams] = useSearchParams();
  // Varios filtros a la vez: una sola escritura en la dirección.
  const limpiar = () => setParams((p) => { const n = new URLSearchParams(p); ['q', 'estado', 'motivo', 'inmueble', 'responsable'].forEach((k) => n.delete(k)); return n; }, { replace: true });

  const indicadores: { texto: string; valor: number; filtro: FiltroEstado; Icono: typeof Inbox; clase: string }[] = [
    { texto: 'Solicitudes recibidas', valor: m.recibidas, filtro: '', Icono: Inbox, clase: 'neutro' },
    { texto: 'Pendientes de atención', valor: m.pendientes, filtro: 'pendientes', Icono: TimerReset, clase: 'alerta' },
    { texto: 'En seguimiento', valor: m.enSeguimiento, filtro: 'seguimiento', Icono: MessagesSquare, clase: 'proceso' },
    { texto: 'Convertidas', valor: m.convertidas, filtro: 'convertida', Icono: Handshake, clase: 'ok' },
  ];
  const selector = (etiqueta: string, valor: string, fijar: (v: string) => void, opciones: [string, string][], todos: string) =>
    <label className={`kv-so-filtro${valor ? ' kv-so-filtro--activo' : ''}`}><span>{etiqueta}</span><select value={valor} onChange={(e) => fijar(e.target.value)}><option value="">{todos}</option>{opciones.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;

  return <div className="kv-so-bandeja">
    <ul className="kv-so-kpis">{indicadores.map((k) => <li key={k.texto}><button type="button" className={`kv-so-kpi kv-so-kpi--${k.clase}`} aria-pressed={estado === k.filtro} onClick={() => setEstado(estado === k.filtro ? '' : k.filtro)}>
      <span className="kv-so-kpi__icono" aria-hidden="true"><k.Icono size={18} /></span><strong>{k.valor}</strong><span>{k.texto}</span></button></li>)}</ul>

    <div className="kv-so-barra" role="search">
      <label className="kv-so-buscar"><Search size={16} aria-hidden="true" /><span className="kv-so-oculto">Buscar solicitudes</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, folio PRE o ubicación" /></label>
      {selector('Estado', estado, (v) => setEstado(v as FiltroEstado), [['pendientes', 'Pendientes de atención'], ['seguimiento', 'Contactadas o en seguimiento'], ...ESTADOS_COMERCIALES.map((e): [string, string] => [e, NOMBRE_ESTADO[e]])], 'Todos')}
      {selector('Motivo', motivo, setMotivo, Object.entries(NOMBRE_MOTIVO), 'Todos')}
      {selector('Instalación', inmueble, setInmueble, Object.entries(NOMBRE_INMUEBLE), 'Todas')}
      {selector('Responsable', responsable, setResponsable, [[SIN_RESPONSABLE, 'Sin asignar'], ...responsablesDe(solicitudes).map((r): [string, string] => [r, r])], 'Todos')}
      {hayFiltros && <button type="button" className="kv-so-limpiar" onClick={limpiar}><X size={14} aria-hidden="true" />Limpiar</button>}
    </div>

    <div className="kv-so-controles">
      <p role="status">{visibles.length} {visibles.length === 1 ? 'solicitud' : 'solicitudes'}</p>
      <div className="kv-so-selector" role="group" aria-label="Vista">
        <button type="button" aria-pressed={vista === 'lista'} onClick={() => setVista('lista')}><List size={15} aria-hidden="true" />Lista</button>
        <button type="button" aria-pressed={vista === 'kanban'} onClick={() => setVista('kanban')}><KanbanSquare size={15} aria-hidden="true" />Kanban</button>
      </div>
    </div>

    {visibles.length === 0 ? <p className="kv-so-vacio"><Inbox size={20} aria-hidden="true" />{solicitudes.length === 0 ? 'Todavía no llega ninguna consulta desde el formulario público.' : 'Ninguna solicitud coincide con la fecha y los filtros elegidos.'}</p>
      : vista === 'lista' ? <ul className="kv-so-lista">{visibles.map((s) => <Tarjeta key={s.referencia} s={s} onAbrir={() => onAbrir(s.referencia)} />)}</ul>
        : <div className="kv-so-kanban">{ESTADOS_COMERCIALES.map((e) => { const columna = visibles.filter((s) => s.estado === e); return <section key={e} aria-label={NOMBRE_ESTADO[e]}>
          <header><EstadoSolicitud estado={e} /><span>{columna.length}</span></header>
          {columna.length === 0 ? <p>Sin solicitudes</p> : <ul>{columna.map((s) => <Tarjeta key={s.referencia} s={s} kanban onAbrir={() => onAbrir(s.referencia)} />)}</ul>}</section>; })}</div>}
  </div>;
}
