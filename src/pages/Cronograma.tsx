import { useMemo } from 'react';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { CronogramaTable } from '@/components/feature/CronogramaTable';
import { Gantt, type GrupoGantt } from '@/components/feature/Gantt';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { KPI, KPIGrid } from '@/components/ui/KPI';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmentos } from '@/components/ui/Segmentos';
import type { Actividad, EstadoActividad } from '@/domain/cronograma/actividad';

const ORDEN: Record<EstadoActividad, number> = { atrasada: 0, en_curso: 1, pendiente: 2, completada: 3 };
const ESTADOS = ['todas', 'abiertas', 'atrasada', 'en_curso', 'pendiente', 'completada'] as const;
type Filtro = (typeof ESTADOS)[number];
const TEXTO: Record<Filtro, string> = { todas: 'Todas', abiertas: 'Sin completar', atrasada: 'Atrasadas', en_curso: 'En curso', pendiente: 'Pendientes', completada: 'Completadas' };

/** Cronograma de todos los proyectos: Gantt o tabla, sobre las actividades de la fuente (Zoho Projects en modo real). */
export function Cronograma() {
  const { items, error, recargar, hoy } = useCartera();
  const [vista, setVista] = useFiltroUrl<'gantt' | 'tabla'>('vista', 'gantt', ['gantt', 'tabla']);
  const [estado, setEstado] = useFiltroUrl<Filtro>('estado', 'todas', ESTADOS);
  const [folio, setFolio] = useFiltroUrl('folio', 'todos');
  const [etapa, setEtapa] = useFiltroUrl('compuerta', 'todas');

  const { grupos, filas, todas, proyectoDe } = useMemo(() => {
    const dueno = new Map<Actividad, { folio: string; to: string }>();
    const pasa = (e: EstadoActividad) => estado === 'todas' || (estado === 'abiertas' ? e !== 'completada' : e === estado);
    const grupos: GrupoGantt[] = [];
    const todas = (items ?? []).flatMap((i) => i.analisis.seguimiento.actividades);
    for (const { proyecto: p, analisis: a } of items ?? []) {
      if (folio !== 'todos' && p.folio !== folio) continue;
      const to = `/proyectos/${encodeURIComponent(p.id)}?tab=cronograma`;
      const propias = a.seguimiento.actividades.filter((e) => pasa(e.estado) && (etapa === 'todas' || e.actividad.compuerta === etapa))
        .sort((x, y) => x.actividad.inicioPlan.localeCompare(y.actividad.inicioPlan));
      for (const e of propias) dueno.set(e.actividad, { folio: p.folio, to });
      if (propias.length) grupos.push({ folio: p.folio, nombre: p.nombre, to, filas: propias.map((e) => ({ evaluada: e, hito: p.hitos?.find((h) => h.id === e.actividad.id)?.tipo ?? null })) });
    }
    const filas = grupos.flatMap((g) => g.filas.map((f) => f.evaluada)).sort((x, y) => ORDEN[x.estado] - ORDEN[y.estado] || x.actividad.finPlan.localeCompare(y.actividad.finPlan));
    return { grupos, filas, todas, proyectoDe: (a: Actividad) => dueno.get(a) };
  }, [items, estado, folio, etapa]);

  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando cronograma…" />;
  const cuenta = (e: EstadoActividad) => todas.filter((f) => f.estado === e).length;

  return (
    <>
      <PageHeader titulo="Cronograma" meta="Actividades de todos los proyectos contra su fecha planeada."
        acciones={<Segmentos etiqueta="Forma de mostrar el cronograma" activa={vista} onCambiar={setVista} opciones={[{ id: 'gantt', texto: 'Gantt' }, { id: 'tabla', texto: 'Tabla' }]} />} />
      <KPIGrid etiqueta="Estado de las actividades">
        <KPI etiqueta="Atrasadas" tono={cuenta('atrasada') > 0 ? 'error' : 'ok'} valor={String(cuenta('atrasada'))} />
        <KPI etiqueta="En curso" tono="alerta" valor={String(cuenta('en_curso'))} />
        <KPI etiqueta="Pendientes" tono="neutro" valor={String(cuenta('pendiente'))} />
        <KPI etiqueta="Completadas" tono="ok" valor={String(cuenta('completada'))} />
      </KPIGrid>
      <div className="kv-filtros" style={{ marginTop: 16 }}>
        <div className="kv-campo"><label htmlFor="c-e">Mostrar</label><select id="c-e" value={estado} onChange={(e) => setEstado(e.target.value as Filtro)}>{ESTADOS.map((e) => <option key={e} value={e}>{TEXTO[e]}</option>)}</select></div>
        <div className="kv-campo"><label htmlFor="c-p">Proyecto</label><select id="c-p" value={folio} onChange={(e) => setFolio(e.target.value)}><option value="todos">Todos</option>{items.map((i) => <option key={i.proyecto.id} value={i.proyecto.folio}>{i.proyecto.folio}</option>)}</select></div>
        <div className="kv-campo"><label htmlFor="c-g">Etapa</label><select id="c-g" value={etapa} onChange={(e) => setEtapa(e.target.value)}><option value="todas">Todas</option>{['G0', 'G1', 'G2', 'G3'].map((g) => <option key={g} value={g}>{g}</option>)}</select></div>
        <span className="kv-suave" role="status">{filas.length} actividad(es)</span>
      </div>
      {filas.length === 0
        ? <EmptyState compacto titulo="Sin actividades" descripcion="No hay actividades con este filtro." />
        : vista === 'gantt' ? <Gantt grupos={grupos} hoy={hoy} />
          : <ListaPaginada key={`${estado}-${folio}-${etapa}`} elementos={filas} porPagina={10} etiqueta="Actividades del cronograma">
            {(pagina) => <CronogramaTable actividades={pagina} proyectoDe={proyectoDe} />}
          </ListaPaginada>}
    </>
  );
}
