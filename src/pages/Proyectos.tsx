import { useMemo } from 'react';
import { actividadesAtrasadas, estaActivo, sinMovimiento } from '@/application/panel';
import type { ItemCartera } from '@/application/cartera';
import { aVistaProyecto } from '@/application/vista-proyectos';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { KanbanCompuertas } from '@/components/feature/KanbanCompuertas';
import { ProjectCard } from '@/components/feature/ProjectCard';
import { ProjectTable } from '@/components/feature/ProjectTable';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmentos } from '@/components/ui/Segmentos';

const VISTAS = ['tabla', 'tarjetas', 'kanban'] as const;
const ESTADOS = ['todos', 'activos', 'bloqueados', 'obs_vencidas', 'atrasados', 'sin_movimiento'] as const;
type Estado = (typeof ESTADOS)[number];
const FILTRO: Record<Estado, { texto: string; pasa: (i: ItemCartera) => boolean }> = {
  todos: { texto: 'Todos', pasa: () => true },
  activos: { texto: 'Activos', pasa: estaActivo },
  bloqueados: { texto: 'Con bloqueantes', pasa: (i) => i.analisis.pendientes.length > 0 },
  obs_vencidas: { texto: 'Con observaciones vencidas', pasa: (i) => i.analisis.seguimiento.resumenObservaciones.vencidas > 0 },
  atrasados: { texto: 'Con actividades atrasadas', pasa: (i) => actividadesAtrasadas(i).length > 0 },
  sin_movimiento: { texto: 'Sin movimiento', pasa: sinMovimiento },
};

export function Proyectos() {
  const { fuente } = useFuenteDatos();
  const { items, error, recargar } = useCartera();
  const [vista, setVista] = useFiltroUrl<(typeof VISTAS)[number]>('vista', 'tabla', VISTAS);
  const [texto, setTexto] = useFiltroUrl('q', '');
  const [etapa, setEtapa] = useFiltroUrl('etapa', 'todas');
  const [estado, setEstado] = useFiltroUrl<Estado>('estado', 'todos', ESTADOS);

  const vistas = useMemo(() => items?.map((i) => ({ item: i, v: aVistaProyecto(i) })) ?? null, [items]);
  const filtradas = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return (vistas ?? []).filter(({ item, v }) => FILTRO[estado].pasa(item) && (etapa === 'todas' || v.etapa === etapa)
      && (q === '' || `${v.folio} ${v.nombre} ${v.cliente} ${v.ubicacion}`.toLowerCase().includes(q))).map((x) => x.v);
  }, [vistas, texto, etapa, estado]);

  return (
    <>
      <PageHeader
        titulo="Proyectos"
        meta={`Interconexión CFE · generación distribuida fotovoltaica · ${fuente === 'zoho' ? 'datos de Zoho' : 'datos de prueba'}`}
        acciones={vistas && vistas.length > 0 && <Segmentos etiqueta="Forma de mostrar los proyectos" activa={vista} onCambiar={setVista}
          opciones={[{ id: 'tabla', texto: 'Tabla' }, { id: 'tarjetas', texto: 'Tarjetas' }, { id: 'kanban', texto: 'Kanban' }]} />}
      />
      {error && <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />}
      {!error && !vistas && <LoadingState etiqueta="Cargando proyectos…" />}
      {vistas && vistas.length === 0 && <EmptyState titulo="No hay proyectos" descripcion="No hay proyectos con folio KV en la fuente de datos." />}
      {vistas && vistas.length > 0 && (
        <>
          <div className="kv-filtros">
            <div className="kv-campo"><label htmlFor="p-q">Buscar</label><input id="p-q" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Folio, nombre o cliente" /></div>
            <div className="kv-campo">
              <label htmlFor="p-e">Etapa</label>
              <select id="p-e" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
                <option value="todas">Todas</option>
                {['G0', 'G1', 'G2', 'G3', 'Completo'].map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
            <div className="kv-campo">
              <label htmlFor="p-s">Situación</label>
              <select id="p-s" value={estado} onChange={(e) => setEstado(e.target.value as Estado)}>{ESTADOS.map((e) => <option key={e} value={e}>{FILTRO[e].texto}</option>)}</select>
            </div>
            <span className="kv-suave" role="status">{filtradas.length} de {vistas.length}</span>
          </div>
          {filtradas.length === 0
            ? <EmptyState compacto titulo="Sin coincidencias" descripcion="Ningún proyecto coincide con la búsqueda." />
            : vista === 'kanban' ? <KanbanCompuertas proyectos={filtradas} />
              : <ListaPaginada key={`${vista}-${etapa}-${estado}-${texto}`} elementos={filtradas} porPagina={8} etiqueta="Proyectos">
                {(pagina) => vista === 'tabla'
                  ? <ProjectTable proyectos={pagina} />
                  : <ul className="kv-tarjetas" aria-label="Proyectos">{pagina.map((v) => <li key={v.id}><ProjectCard proyecto={v} /></li>)}</ul>}
              </ListaPaginada>}
        </>
      )}
    </>
  );
}
