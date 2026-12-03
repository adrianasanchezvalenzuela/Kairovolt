import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleCheck, Columns3, FolderKanban, History, LayoutGrid, List, OctagonAlert, Search, ShieldCheck, X, type LucideIcon } from 'lucide-react';
import { actividadesAtrasadas, estaActivo, sinMovimiento } from '@/application/panel';
import type { ItemCartera } from '@/application/cartera';
import { aVistaProyecto } from '@/application/vista-proyectos';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { KanbanCompuertas } from '@/components/feature/KanbanCompuertas';
import { ProjectCard } from '@/components/feature/ProjectCard';
import { ProjectTable } from '@/components/feature/ProjectTable';
import { NOMBRE_CORTO } from '@/components/feature/ProyectoPartes';
import { Boton } from '@/components/ui/Boton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import '@/styles/proyectos.css';

const VISTAS = ['tabla', 'tarjetas', 'kanban'] as const;
type Vista = (typeof VISTAS)[number];
const SELECTOR: Record<Vista, { texto: string; Icono: LucideIcon }> = { tabla: { texto: 'Tabla', Icono: List }, tarjetas: { texto: 'Tarjetas', Icono: LayoutGrid }, kanban: { texto: 'Kanban', Icono: Columns3 } };
const ETAPAS = ['G0', 'G1', 'G2', 'G3', 'Completo'] as const;
const ESTADOS = ['todos', 'activos', 'bloqueados', 'sin_bloqueantes', 'obs_vencidas', 'atrasados', 'sin_movimiento'] as const;
type Estado = (typeof ESTADOS)[number];
const FILTRO: Record<Estado, { texto: string; pasa: (i: ItemCartera) => boolean }> = {
  todos: { texto: 'Todas', pasa: () => true },
  activos: { texto: 'Activos', pasa: estaActivo },
  bloqueados: { texto: 'Con bloqueantes', pasa: (i) => i.analisis.pendientes.length > 0 },
  // Solo expedientes evaluados: sin expediente no se puede afirmar que no haya bloqueantes.
  sin_bloqueantes: { texto: 'Sin bloqueantes', pasa: (i) => i.analisis.disponible && i.analisis.pendientes.length === 0 },
  obs_vencidas: { texto: 'Con observaciones vencidas', pasa: (i) => i.analisis.seguimiento.resumenObservaciones.vencidas > 0 },
  atrasados: { texto: 'Con actividades atrasadas', pasa: (i) => actividadesAtrasadas(i).length > 0 },
  sin_movimiento: { texto: 'Sin movimiento', pasa: sinMovimiento },
};

export function Proyectos() {
  const { items, error, recargar, hoy } = useCartera();
  const [vista, setVista] = useFiltroUrl<Vista>('vista', 'tabla', VISTAS);
  const [texto, setTexto] = useFiltroUrl('q', '');
  const [etapa, setEtapa] = useFiltroUrl('etapa', 'todas');
  const [estado, setEstado] = useFiltroUrl<Estado>('estado', 'todos', ESTADOS);
  const [movimiento, setMovimiento] = useFiltroUrl('columnas', '');
  const [, setParams] = useSearchParams();

  const vistas = useMemo(() => items?.map((i) => ({ item: i, v: aVistaProyecto(i, hoy) })) ?? null, [items, hoy]);
  const filtradas = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return (vistas ?? []).filter(({ item, v }) => FILTRO[estado].pasa(item) && (etapa === 'todas' || v.etapa === etapa)
      && (q === '' || `${v.folio} ${v.nombre} ${v.cliente} ${v.ubicacion}`.toLowerCase().includes(q))).map((x) => x.v);
  }, [vistas, texto, etapa, estado]);

  /** Varios filtros a la vez en una sola actualización de la dirección. */
  const aplicar = (cambios: Record<string, string | null>) => setParams((p) => {
    const n = new URLSearchParams(p);
    for (const [k, v] of Object.entries(cambios)) if (v === null) n.delete(k); else n.set(k, v);
    return n;
  }, { replace: true });
  const filtrando = texto !== '' || etapa !== 'todas' || estado !== 'todos';
  const limpiar = () => aplicar({ q: null, etapa: null, estado: null });

  const cuantos = (f: (i: ItemCartera) => boolean) => (items ?? []).filter(f).length;
  const concluidos = cuantos((i) => !estaActivo(i));
  const noEvaluables = cuantos((i) => !i.analisis.disponible);
  const resumen: { id: string; nombre: string; valor: number; Icono: LucideIcon; tono?: 'error'; activo: boolean; ir: () => void; nota?: string | undefined }[] = [
    { id: 'total', nombre: 'Total de proyectos', valor: items?.length ?? 0, Icono: FolderKanban, activo: etapa === 'todas' && estado === 'todos', ir: () => aplicar({ etapa: null, estado: null }) },
    { id: 'bloqueados', nombre: 'Con bloqueantes', valor: cuantos(FILTRO.bloqueados.pasa), Icono: OctagonAlert, tono: 'error', activo: estado === 'bloqueados', ir: () => aplicar({ etapa: null, estado: estado === 'bloqueados' ? null : 'bloqueados' }) },
    { id: 'libres', nombre: 'Sin bloqueantes', valor: cuantos(FILTRO.sin_bloqueantes.pasa), Icono: ShieldCheck, activo: estado === 'sin_bloqueantes', nota: noEvaluables > 0 ? `${noEvaluables} sin evaluar` : undefined, ir: () => aplicar({ etapa: null, estado: estado === 'sin_bloqueantes' ? null : 'sin_bloqueantes' }) },
    ...(concluidos > 0 ? [{ id: 'concluidos', nombre: 'Concluidos', valor: concluidos, Icono: CircleCheck, activo: etapa === 'Completo', ir: () => aplicar({ estado: null, etapa: etapa === 'Completo' ? null : 'Completo' }) }] : []),
  ];

  return (
    <div className="kv-pr">
      <PageHeader titulo="Proyectos" meta="Gestiona tu cartera de interconexión." />
      {error && <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />}
      {!error && !vistas && <LoadingState etiqueta="Cargando proyectos…" />}
      {vistas && vistas.length === 0 && <EmptyState titulo="No hay proyectos" descripcion="No hay proyectos con folio KV en la fuente de datos." />}
      {vistas && vistas.length > 0 && (
        <>
          <ul className="kv-pr-resumen" aria-label="Resumen de la cartera">
            {resumen.map((r) => <li key={r.id}><button type="button" aria-pressed={r.activo} onClick={r.ir} className={r.tono && r.valor > 0 ? 'kv-pr-resumen--error' : undefined}>
              <r.Icono size={17} aria-hidden="true" /><strong>{r.valor}</strong><span>{r.nombre}{r.nota && <small> · {r.nota}</small>}</span>
            </button></li>)}
          </ul>

          <div className="kv-pr-barra" role="search" aria-label="Filtros de proyectos">
            <label className="kv-pr-buscar"><Search size={16} aria-hidden="true" /><span className="kv-pr-oculto">Buscar por folio, proyecto o cliente</span>
              <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por folio, proyecto o cliente" /></label>
            <label className={'kv-pr-filtro' + (etapa !== 'todas' ? ' kv-pr-filtro--activo' : '')}><span>Etapa</span>
              <select value={etapa} onChange={(e) => setEtapa(e.target.value)}>
                <option value="todas">Todas</option>
                {ETAPAS.map((e) => <option key={e} value={e}>{e === 'Completo' ? 'Concluido' : `${e} · ${NOMBRE_CORTO[e]}`}</option>)}
              </select></label>
            <label className={'kv-pr-filtro' + (estado !== 'todos' ? ' kv-pr-filtro--activo' : '')}><span>Situación</span>
              <select value={estado} onChange={(e) => setEstado(e.target.value as Estado)}>{ESTADOS.map((e) => <option key={e} value={e}>{FILTRO[e].texto}</option>)}</select></label>
            {filtrando && <Boton variante="fantasma" tamano="sm" onClick={limpiar}><X size={14} aria-hidden="true" />Limpiar filtros</Boton>}
          </div>

          <div className="kv-pr-controles">
            <span className="kv-pr-suave" role="status">{filtradas.length} de {vistas.length} proyectos</span>
            {vista === 'tabla' && <button type="button" className="kv-pr-columnas" aria-pressed={movimiento === 'movimiento'} onClick={() => setMovimiento(movimiento === 'movimiento' ? '' : 'movimiento')}><History size={14} aria-hidden="true" />Último movimiento</button>}
            <div className="kv-pr-selector" role="group" aria-label="Forma de mostrar los proyectos">
              {VISTAS.map((v) => { const { texto: t, Icono } = SELECTOR[v]; return <button key={v} type="button" aria-pressed={v === vista} onClick={() => setVista(v)}><Icono size={15} aria-hidden="true" />{t}</button>; })}
            </div>
          </div>

          {filtradas.length === 0
            ? <EmptyState compacto titulo="Sin coincidencias" descripcion="Ningún proyecto coincide con la búsqueda y los filtros." acciones={<Boton onClick={limpiar}>Limpiar filtros</Boton>} />
            : vista === 'kanban' ? <KanbanCompuertas proyectos={filtradas} />
              : <ListaPaginada key={`${vista}-${etapa}-${estado}-${texto}`} elementos={filtradas} porPagina={8} etiqueta="Proyectos">
                {(pagina) => vista === 'tabla'
                  ? <ProjectTable proyectos={pagina} conMovimiento={movimiento === 'movimiento'} />
                  : <div className="kv-pr-lienzo"><ul className="kv-pr-tarjetas" aria-label="Proyectos">{pagina.map((v) => <li key={v.id}><ProjectCard proyecto={v} /></li>)}</ul></div>}
              </ListaPaginada>}
        </>
      )}
    </div>
  );
}
