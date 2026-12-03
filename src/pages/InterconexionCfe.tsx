import { Link } from 'react-router-dom';
import { cronologiaCfe, estadoVisible, tiemposPorParte, type PasoCfe } from '@/application/cronologia-cfe';
import { esRutaDemo, RUTA_PANEL_DEMO } from '@/demo/modo';
import { Seguimiento } from '@/features/portal-idc/Seguimiento';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Tabs } from '@/components/ui/Tabs';
import '@/features/portal-idc/portal-idc.css';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { TiemposTabla } from '@/components/feature/TiemposTabla';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { KPI, KPIGrid } from '@/components/ui/KPI';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

const SEGUIMIENTO = {
  cerrada: { texto: 'Cerrada', tono: 'ok' }, vencida: { texto: 'Vencida', tono: 'error' }, sin_compromiso: { texto: 'Sin fecha compromiso', tono: 'alerta' }, en_plazo: { texto: 'En plazo', tono: 'neutro' },
} as const;
const PASO = {
  completado: { texto: 'Completado', tono: 'ok' }, planeada: { texto: 'Fecha planeada', tono: 'neutro' },
  por_verificar: { texto: 'Pendiente de verificar', tono: 'alerta' }, sin_dato: { texto: 'Sin información registrada', tono: 'neutro' },
} as const;
const SECCIONES = ['seguimiento', 'avances'] as const;

function Cronologia({ pasos, hoy }: { pasos: readonly PasoCfe[]; hoy: string }) {
  return (
    <ol className="kv-cronologia" aria-label="Cronología de interconexión">
      {pasos.map((s) => { const e = estadoVisible(s, hoy); return (
        <li key={s.id} data-estado={s.estado}>
          <strong>{s.etiqueta}</strong>
          <span className="kv-mono">{s.fecha ?? '—'}</span>
          <StatusBadge tono={PASO[e].tono} variante="suave">{PASO[e].texto}</StatusBadge>
          {s.naturales !== null && <span>{s.enCurso ? 'Van ' : ''}{s.naturales} d naturales · {s.habiles} hábiles</span>}
          <span className="kv-suave">{s.responsable ? `${s.parte} · ${s.responsable}` : 'Sin responsable registrado'}</span>
        </li>
      ); })}
    </ol>
  );
}

/** Lo que realmente ha ocurrido con el trámite ante CFE y la UVIE. La planificación interna vive en Cronograma. */
export function InterconexionCfe() {
  const [seccion, setSeccion] = useFiltroUrl<(typeof SECCIONES)[number]>('seccion', 'seguimiento', SECCIONES);
  return (
    <>
      <PageHeader titulo="Interconexión CFE" meta="De la obra terminada a la interconexión: avances registrados, observaciones de CFE y UVIE y tiempos del trámite." />
      <Tabs etiqueta="Secciones de interconexión" activa={seccion} onCambiar={(v) => setSeccion(v as (typeof SECCIONES)[number])}
        tabs={[{ id: 'seguimiento', etiqueta: 'Seguimiento' }, { id: 'avances', etiqueta: 'Registrar avances' }]}>
        {seccion === 'seguimiento' ? <Consulta /> : <Avances />}
      </Tabs>
    </>
  );
}

/** El registro de avances del trámite solo existe simulado; en real no hay persistencia propia y se dice. */
function Avances() {
  if (esRutaDemo()) return <div className="idc-ui">
    <AlertPanel tono="info" titulo="Simulación de demostración">Lo que registres cambia el portal del cliente de la demostración. No se conecta con CFE, no escribe en Zoho y no modifica la cronología de la pestaña Seguimiento.</AlertPanel>
    <Seguimiento />
  </div>;
  return <AlertPanel tono="alerta" titulo="Registro de avances CFE pendiente de implementar">
    El panel real todavía no guarda avances del trámite. Mientras tanto se actualizan en la fuente operativa (Zoho Projects); las observaciones y la liberación de compuertas se registran en cada <Link to="/proyectos">proyecto</Link>. <a href={`${RUTA_PANEL_DEMO.replace('/panel', '/interconexion')}?seccion=avances`}>Ver cómo funcionaría en la demostración</a>.
  </AlertPanel>;
}

function Consulta() {
  const { items, error, recargar, hoy } = useCartera();
  const [folio, setFolio] = useFiltroUrl('folio', 'todos');
  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando seguimiento…" />;

  const elegidos = items.filter((i) => folio === 'todos' || i.proyecto.folio === folio);
  const observaciones = elegidos.flatMap(({ proyecto: p, analisis: a }) => a.seguimiento.observaciones.filter((x) => x.observacion.origen !== 'interna').map((x) => ({ p, ...x })));
  const abiertas = observaciones.filter((o) => o.seguimiento !== 'cerrada');
  const cronologias = elegidos.filter((i) => i.proyecto.hitos?.some((h) => h.tipo === 'obra_terminada' && h.finReal))
    .map((i) => ({ i, pasos: cronologiaCfe(i.proyecto, hoy) }));
  const esperas = cronologias.filter((c) => c.pasos.find((s) => s.id === 'ingreso')?.estado !== 'confirmada');
  const conTiempos = elegidos.filter((i) => i.analisis.tiempos?.entreHitos.some((t) => t.desde !== null));
  const porParte = tiemposPorParte(cronologias.flatMap((c) => c.pasos));

  return (
    <>
      <KPIGrid etiqueta="Resumen CFE y UVIE">
        <KPI etiqueta="Observaciones CFE/UVIE abiertas" tono={abiertas.length > 0 ? 'alerta' : 'ok'} valor={String(abiertas.length)} detalle={`${abiertas.filter((o) => o.seguimiento === 'vencida').length} vencidas`} />
        <KPI etiqueta="Obras esperando ingreso a CFE" tono={esperas.length > 0 ? 'alerta' : 'ok'} valor={String(esperas.length)} detalle={esperas.length ? esperas.map((e) => e.i.proyecto.folio).join(', ') : 'Ninguna'} />
        <KPI etiqueta="Obras terminadas en seguimiento" tono="info" valor={String(cronologias.length)} />
      </KPIGrid>
      <div className="kv-filtros" style={{ marginTop: 16 }}>
        <div className="kv-campo"><label htmlFor="s-f">Proyecto</label><select id="s-f" value={folio} onChange={(e) => setFolio(e.target.value)}><option value="todos">Todos</option>{items.map((i) => <option key={i.proyecto.id} value={i.proyecto.folio}>{i.proyecto.folio}</option>)}</select></div>
      </div>
      <p className="kv-aviso-fijo">Los días naturales cuentan calendario; los hábiles, de lunes a viernes sin descontar festivos. Un tramo se atribuye a quien figura como responsable del paso que lo cierra: es una referencia, no un dictamen. El orden de los pasos es de referencia y algunos corren en paralelo. «Pendiente de verificar» es una fecha planeada ya vencida sin terminación registrada. Terminar una actividad interna no significa que CFE haya aprobado nada.</p>

      <h2>Cronología por proyecto</h2>
      {cronologias.length === 0
        ? <EmptyState compacto titulo="Sin obras terminadas" descripcion="La cronología empieza cuando se registra la obra terminada." />
        : <ListaPaginada key={folio} elementos={cronologias} porPagina={4} etiqueta="Cronologías">
          {(pagina) => pagina.map(({ i, pasos }) => (
            <section key={i.proyecto.id} className="kv-caja kv-caja--relleno" style={{ marginBottom: 10 }} aria-label={`Cronología de ${i.proyecto.folio}`}>
              <h3 style={{ marginBottom: 8 }}><Link className="kv-mono" to={`/proyectos/${encodeURIComponent(i.proyecto.id)}?tab=cronograma`}>{i.proyecto.folio}</Link> <span className="kv-suave">{i.proyecto.nombre}</span></h3>
              <Cronologia pasos={pasos} hoy={hoy} />
            </section>
          ))}
        </ListaPaginada>}
      {porParte.length > 0 && <p className="kv-suave">Tiempo acumulado por responsable registrado: {porParte.map((x) => `${x.parte} ${x.dias} d`).join(' · ')}.</p>}

      <h2>Observaciones de CFE y UVIE</h2>
      {observaciones.length === 0
        ? <EmptyState compacto titulo="Sin observaciones de CFE ni de UVIE" descripcion="Ningún proyecto tiene observaciones de estos orígenes (los proyectos aún no ingresan a CFE o no hay respuesta)." />
        : (
          <ListaPaginada key={folio} elementos={observaciones} etiqueta="Observaciones de CFE y UVIE">
            {(pagina) => <div className="kv-tabla-scroll">
              <table className="kv-tabla-texto" aria-label="Observaciones de CFE y UVIE">
                <thead><tr><th scope="col">Proyecto</th><th scope="col">Origen</th><th scope="col">Compuerta</th><th scope="col">Observación</th><th scope="col">Responsable</th><th scope="col">Compromiso</th><th scope="col">Seguimiento</th></tr></thead>
                <tbody>
                  {pagina.map(({ p, observacion: o, seguimiento }) => (
                    <tr key={`${p.id}:${o.id}`}>
                      <td className="kv-nowrap"><Link className="kv-mono" to={`/proyectos/${encodeURIComponent(p.id)}?tab=validaciones`}>{p.folio}</Link></td>
                      <td>{o.origen.toUpperCase()}</td><td>{o.compuerta}</td><td>{o.descripcion}</td>
                      <td>{o.responsable ?? <span className="kv-suave">Sin asignar</span>}</td>
                      <td className="kv-mono kv-nowrap">{o.fechaCompromiso ?? '—'}</td>
                      <td><StatusBadge tono={SEGUIMIENTO[seguimiento].tono}>{SEGUIMIENTO[seguimiento].texto}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
          </ListaPaginada>
        )}

      <h2>Tiempos del trámite</h2>
      {conTiempos.length === 0
        ? <EmptyState compacto titulo="Sin tiempos que medir" descripcion="Los proyectos no tienen hitos terminados que sirvan de punto de partida." />
        : <ListaPaginada key={folio} elementos={conTiempos} porPagina={3} etiqueta="Tiempos del trámite">
          {(pagina) => pagina.map(({ proyecto: p, analisis: a }) => (
            <section key={p.id} aria-label={`Tiempos de ${p.folio}`} style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 6px' }}><Link className="kv-mono" to={`/proyectos/${encodeURIComponent(p.id)}?tab=cronograma`}>{p.folio}</Link> <span className="kv-suave">{a.tiempos!.diasSinMovimiento != null && `${a.tiempos!.diasSinMovimiento} días desde el último hito terminado`}</span></h3>
              <TiemposTabla tiempos={a.tiempos!.entreHitos} etiqueta={`Tiempos de ${p.folio}`} />
            </section>
          ))}
        </ListaPaginada>}
    </>
  );
}
