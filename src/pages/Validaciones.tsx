import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { compuertaActual } from '@/application/cartera';
import { etapaDe } from '@/application/panel';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { ValidationCard } from '@/components/feature/ValidationCard';
import { aValidacionVistaResultado } from '@/components/feature/validacion-vista';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { KPI, KPIGrid } from '@/components/ui/KPI';
import { Segmentos } from '@/components/ui/Segmentos';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CONFIGURACION_BLOQUEO_POR_DEFECTO } from '@/domain/compuertas/bloqueo';
import { ORDEN_COMPUERTAS } from '@/domain/compuertas/compuerta';
import { CATALOGO_REGLAS } from '@/domain/reglas/configuracion';
import { ORDEN_SEVERIDAD, type CategoriaRegla, type Severidad } from '@/domain/reglas/tipos';

const SEVERIDAD: Record<Severidad, string> = { bloqueante: 'Bloqueante', mayor: 'Mayor', menor: 'Menor', informativa: 'Informativa' };
const TIPO: Record<CategoriaRegla, string> = { cruzada: 'Comparación entre documentos', tecnica: 'Coherencia técnica', obligatorio: 'Datos y documentos obligatorios', vigencia: 'Vigencias' };
const GRUPOS = ['proyecto', 'severidad', 'compuerta', 'tipo'] as const;
type Grupo = (typeof GRUPOS)[number];
const ALCANCES = ['actual', 'futura', 'todas'] as const;

/** ReadyCheck, pestaña de Documentos: lo que el motor de reglas encuentra en todos los proyectos. Reporta; las decisiones las toma una persona en cada expediente. */
export function Validaciones() {
  const { items, error, recargar } = useCartera();
  const [grupo, setGrupo] = useFiltroUrl<Grupo>('grupo', 'proyecto', GRUPOS);
  const [severidad, setSeveridad] = useFiltroUrl('severidad', 'todas');
  const [alcance, setAlcance] = useFiltroUrl<(typeof ALCANCES)[number]>('alcance', 'actual', ALCANCES);
  const [folio, setFolio] = useFiltroUrl('folio', 'todos');

  const filas = useMemo(() => (items ?? []).flatMap((i) => {
    const { proyecto: p, analisis: a } = i;
    const ids = new Set(p.documentos.map((d) => d.id));
    const pendientes = new Set(a.pendientes.map((x) => x.huella));
    const actual = compuertaActual(p);
    return a.resultados.filter((r) => r.resultado === 'no_cumple').map((r) => ({
      p, r, ids, actual,
      futura: r.compuerta !== null && actual !== null && ORDEN_COMPUERTAS.indexOf(r.compuerta) > ORDEN_COMPUERTAS.indexOf(actual),
      pendiente: pendientes.has(r.huella), excepcion: a.excepciones.has(r.huella), obs: a.vinculos.get(r.huella),
    }));
  }).sort((x, y) => ORDEN_SEVERIDAD[x.r.severidad] - ORDEN_SEVERIDAD[y.r.severidad] || x.p.folio.localeCompare(y.p.folio)), [items]);

  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando validaciones…" />;

  const visibles = filas.filter((f) => (severidad === 'todas' || f.r.severidad === severidad) && (folio === 'todos' || f.p.folio === folio)
    && (alcance === 'todas' || (alcance === 'futura') === f.futura));
  const clave = (f: (typeof filas)[number]) => grupo === 'proyecto' ? `${f.p.folio} · ${f.p.nombre}` : grupo === 'severidad' ? SEVERIDAD[f.r.severidad]
    : grupo === 'compuerta' ? f.r.compuerta ?? 'Sin compuerta específica (aplica hoy)' : TIPO[f.r.categoria];
  const grupos = [...new Set(visibles.map(clave))];
  if (grupo !== 'severidad') grupos.sort();

  /** Preparación interna por proyecto: tener todos los archivos nunca basta; falta la liberación humana. */
  const preparacion = items.filter((i) => folio === 'todos' || i.proyecto.folio === folio).map((i) => {
    const actual = compuertaActual(i.proyecto);
    const faltan = actual ? i.analisis.checklist.find((c) => c.compuerta === actual)?.faltantes.length ?? 0 : 0;
    const estado = !i.analisis.disponible ? { texto: 'No evaluable', tono: 'neutro' as const }
      : i.analisis.pendientes.length > 0 ? { texto: 'Con bloqueantes', tono: 'error' as const }
        : actual === null ? { texto: 'Trámite concluido', tono: 'ok' as const }
          : faltan > 0 ? { texto: 'Incompleto', tono: 'alerta' as const }
            : { texto: 'Sin pendientes automáticos · falta liberación humana', tono: 'info' as const };
    return { i, faltan, estado };
  });

  return (
    <>
      <h2 className="kv-solo-lectores">ReadyCheck: validaciones del motor de reglas en todos los proyectos</h2>
      <p className="kv-aviso-fijo">ReadyCheck evalúa la preparación interna del expediente. CFE determina la aceptación del trámite.</p>
      <details className="kv-grupo">
        <summary>¿Cómo funciona ReadyCheck?</summary>
        <div className="kv-grupo__cuerpo kv-como">
          <p>El motor aplica reglas fijas a lo que está <strong>registrado en el expediente</strong>; no abre ni lee el contenido de los archivos. Usa:</p>
          <ul>
            <li><strong>Requisitos:</strong> los documentos en el expediente y su estado de revisión, comparados con el catálogo de requisitos de cada compuerta.</li>
            <li><strong>Vigencias:</strong> las fechas de emisión y vencimiento registradas en cada documento. No deduce fechas que no estén capturadas.</li>
            <li><strong>Consistencia técnica:</strong> los datos declarados de cada documento y la configuración del sistema fotovoltaico, comparados entre sí.</li>
          </ul>
          <p>Con datos reales, estos registros se leen de la base complementaria del expediente; la plataforma todavía no extrae los datos de los documentos. En la demostración son ficticios.</p>
          <p>ReadyCheck señala diferencias, pero no determina por sí solo cuál documento es el correcto: esa decisión la toma una persona. La aceptación definitiva del trámite corresponde a CFE.</p>
          <p>No usa inteligencia artificial ni OCR. Esas capacidades se describen como propuesta en «Evolución de ReadyCheck», al final de la página.</p>
        </div>
      </details>

      <KPIGrid etiqueta="Resumen">
        <KPI etiqueta="Bloqueantes sin resolver" tono={filas.some((f) => f.pendiente) ? 'error' : 'ok'} valor={String(filas.filter((f) => f.pendiente).length)} detalle={`${items.filter((i) => i.analisis.pendientes.length > 0).length} proyecto(s)`} />
        <KPI etiqueta="No cumplen · etapa actual" tono="alerta" valor={String(filas.filter((f) => !f.futura).length)} detalle="Exigibles hoy" />
        <KPI etiqueta="Requisitos de etapas futuras" tono="neutro" valor={String(filas.filter((f) => f.futura).length)} detalle="Todavía no bloquean" />
        <KPI etiqueta="Con observación asignada" tono="info" valor={String(filas.filter((f) => f.obs && f.obs.estado !== 'cerrada').length)} />
      </KPIGrid>

      <details className="kv-grupo" style={{ marginTop: 16 }}>
        <summary>Preparación interna por proyecto</summary>
        <div className="kv-grupo__cuerpo"><div className="kv-tabla-scroll"><table className="kv-tabla-compacta kv-tabla-texto" aria-label="Preparación interna por proyecto">
          <thead><tr><th scope="col">Proyecto</th><th scope="col">Etapa</th><th scope="col">Bloqueantes</th><th scope="col">Faltan en la etapa</th><th scope="col">Preparación interna</th></tr></thead>
          <tbody>{preparacion.map(({ i, faltan, estado }) => <tr key={i.proyecto.id}><td><Link className="kv-mono" to={`/proyectos/${encodeURIComponent(i.proyecto.id)}?tab=validaciones`}>{i.proyecto.folio}</Link></td>
            <td>{etapaDe(i)}</td><td>{i.analisis.pendientes.length}</td><td>{faltan}</td><td><StatusBadge tono={estado.tono} variante="suave">{estado.texto}</StatusBadge></td></tr>)}</tbody>
        </table></div></div>
      </details>

      <Segmentos etiqueta="Agrupar por" activa={grupo} onCambiar={setGrupo} opciones={[{ id: 'proyecto', texto: 'Por proyecto' }, { id: 'severidad', texto: 'Por severidad' }, { id: 'compuerta', texto: 'Por compuerta' }, { id: 'tipo', texto: 'Por tipo' }]} />
      <div className="kv-filtros">
        <div className="kv-campo"><label htmlFor="v-a">Alcance</label><select id="v-a" value={alcance} onChange={(e) => setAlcance(e.target.value as (typeof ALCANCES)[number])}><option value="actual">Etapa actual</option><option value="futura">Etapas futuras</option><option value="todas">Todo</option></select></div>
        <div className="kv-campo"><label htmlFor="v-s">Severidad</label><select id="v-s" value={severidad} onChange={(e) => setSeveridad(e.target.value)}><option value="todas">Todas</option>{(Object.keys(ORDEN_SEVERIDAD) as Severidad[]).map((s) => <option key={s} value={s}>{SEVERIDAD[s]}</option>)}</select></div>
        <div className="kv-campo"><label htmlFor="v-f">Proyecto</label><select id="v-f" value={folio} onChange={(e) => setFolio(e.target.value)}><option value="todos">Todos</option>{items.map((i) => <option key={i.proyecto.id} value={i.proyecto.folio}>{i.proyecto.folio}</option>)}</select></div>
        <span className="kv-suave" role="status">{visibles.length} resultado(s)</span>
      </div>

      {visibles.length === 0
        ? <EmptyState icono="✓" titulo="Sin validaciones pendientes" descripcion="No hay resultados que no cumplan con este filtro." />
        : grupos.map((g, n) => {
          const delGrupo = visibles.filter((f) => clave(f) === g);
          const bloqueantes = delGrupo.filter((f) => f.pendiente).length;
          return (
            <details key={g} className="kv-grupo" open={n === 0}>
              <summary><span>{g}</span><span className="kv-suave">{delGrupo.length} inconsistencia(s)</span>{bloqueantes > 0 && <StatusBadge tono="error" variante="solido">{bloqueantes} bloqueantes</StatusBadge>}</summary>
              <div className="kv-grupo__cuerpo">
                <ListaPaginada key={`${grupo}-${severidad}-${alcance}-${folio}`} elementos={delGrupo} porPagina={6} etiqueta={g}>
                  {(pagina) => <ul className="kv-lista-alertas" aria-label="Validaciones que no cumplen">
                    {pagina.map(({ p, r, ids, pendiente, excepcion, obs, futura }) => {
                      const regla = CATALOGO_REGLAS.find((x) => x.id === r.reglaId);
                      const bloquea = r.severidad === 'bloqueante' ? r.compuerta ?? CONFIGURACION_BLOQUEO_POR_DEFECTO.compuertasConValidaciones.join(', ') : null;
                      const ficha = `/proyectos/${encodeURIComponent(p.id)}?tab=validaciones&huella=${encodeURIComponent(r.huella)}`;
                      return (
                        <li key={`${p.id}:${r.huella}`}>
                          <p style={{ margin: '0 0 4px' }}><Link className="kv-mono" to={ficha}>{p.folio}</Link> <span className="kv-suave">{p.nombre}</span></p>
                          <ValidationCard
                            validacion={aValidacionVistaResultado(r, ids)}
                            abierta={false}
                            seguimiento={<>
                              <StatusBadge tono={excepcion ? 'alerta' : pendiente ? 'error' : 'neutro'} variante="suave">{excepcion ? 'Excepción aprobada' : pendiente ? 'Sin resolver' : 'Pendiente, no bloquea'}</StatusBadge>
                              {futura && <StatusBadge tono="neutro">Etapa futura</StatusBadge>}
                              <dl className="kv-ficha" style={{ width: '100%' }}>
                                <div><dt>Regla aplicada</dt><dd><span className="kv-mono">{r.reglaId}</span> · {regla?.nombre ?? r.reglaNombre}{r.parametrosSupuestos && ' (parámetros por confirmar con IDC)'}</dd></div>
                                <div><dt>Qué comprueba</dt><dd>{regla?.descripcion ?? '—'}</dd></div>
                                <div><dt>Impacto</dt><dd>{excepcion ? 'Cubierta por una excepción aprobada.' : bloquea ? `Impide solicitar ${bloquea} mientras no se resuelva.` : r.compuerta ? `Deja incompleto el expediente de ${r.compuerta}.` : 'No impide avanzar; conviene atenderla.'}</dd></div>
                                <div><dt>Responsable de revisión</dt><dd>{obs && obs.estado !== 'cerrada' ? obs.responsable ?? 'Observación sin responsable' : r.requiereAprobacionHumana ? 'Sin asignar · requiere aprobación de coordinación' : 'Sin asignar'}</dd></div>
                              </dl>
                            </>}
                            acciones={<Link className="kv-btn kv-btn--secundario kv-btn--sm" to={ficha}>Revisar evidencia y decidir en el expediente</Link>}
                          />
                        </li>
                      );
                    })}
                  </ul>}
                </ListaPaginada>
              </div>
            </details>
          );
        })}
    </>
  );
}
