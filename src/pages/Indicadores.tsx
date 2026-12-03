import { Link } from 'react-router-dom';
import { resumirCartera } from '@/application/cartera';
import { distribucionPorEtapa, estaActivo } from '@/application/panel';
import { Plataforma } from '@/features/resultados/Plataforma';
import { esRutaDemo } from '@/demo/modo';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { Tabs } from '@/components/ui/Tabs';
import '@/styles/resultados.css';
import { cumpleMetaPaer, META_PAER_PORCENTAJE, paerPorSemana } from '@/domain/indicadores/paer';
import { diasEntre } from '@/domain/fechas/fechas';
import { useCartera } from '@/hooks/useExpediente';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { KPI, KPIGrid } from '@/components/ui/KPI';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

const pct = (v: number | null) => (v === null ? null : `${v}%`);

const SIN = 'Sin medición disponible';
const SinMedicion = () => <span className="kv-sin-medicion">{SIN}</span>;

/** Referencias del diagnóstico y metas del proyecto KairóVolt. Son objetivos: no son resultados alcanzados. */
const METAS = [
  { id: 'energizacion', nombre: 'Obra terminada → energización', partida: '9 semanas', meta: '4.5 semanas', tipo: 'Meta propuesta' },
  { id: 'aceptacion', nombre: 'Aceptación al primer ingreso', partida: '50 %', meta: '90 %', tipo: 'Meta propuesta' },
  { id: 'gestion', nombre: 'Tiempo de gestión', partida: '12 horas por semana', meta: '6 horas por semana', tipo: 'Meta propuesta' },
  { id: 'consulta', nombre: 'Consultar el avance de un trámite', partida: 'Sin referencia', meta: 'Menos de 5 minutos', tipo: 'Meta propuesta' },
  { id: 'ahorro', nombre: 'Ahorro objetivo por obra', partida: 'Sin referencia', meta: '$188,100 MXN', tipo: 'Estimación económica' },
] as const;

const AREAS = ['desempeno', 'plataforma', 'reporte'] as const;
type Area = (typeof AREAS)[number];

/** PPC, PAER, atrasos, bloqueos y tiempos, calculados con los datos de los proyectos. Un periodo sin datos se muestra «—», nunca 0 %. */
export function Indicadores() {
  const [area, setArea] = useFiltroUrl<Area>('area', 'desempeno', AREAS);
  const demo = esRutaDemo();
  const { items, error, recargar, hoy } = useCartera();
  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Calculando indicadores…" />;
  if (items.length === 0) return <EmptyState titulo="No hay proyectos" descripcion="Sin proyectos no hay indicadores que calcular." />;

  const r = resumirCartera(items, hoy);
  const meta = cumpleMetaPaer(r.paer);
  const semanas = paerPorSemana(items.flatMap((i) => i.proyecto.acciones)).slice(-8);
  const distribucion = distribucionPorEtapa(items);
  const maximo = Math.max(1, ...distribucion.map((d) => d.total));
  // Solo recorridos completos y confirmados: obra terminada e interconexión con fecha real.
  const recorridos = items.flatMap((i) => {
    const t = i.analisis.tiempos?.entreHitos.find((x) => x.id === 'obra_a_interconexion');
    return t?.desde && t.hasta && !t.inconsistente ? [diasEntre(t.desde, t.hasta)] : [];
  });
  const concluidos = items.filter((i) => !estaActivo(i)).length;
  const promedio = recorridos.length ? Math.round(recorridos.reduce((s, x) => s + x, 0) / recorridos.length) : null;

  return (
    <>
      <PageHeader titulo="Resultados e impacto" meta={<>Calculados al <span className="kv-mono">{hoy}</span> {demo ? 'con datos ficticios de demostración.' : 'con los datos de los proyectos.'}</>} />
      <Tabs etiqueta="Áreas de resultados" activa={area} onCambiar={(v) => setArea(v as Area)}
        tabs={[{ id: 'desempeno', etiqueta: 'Desempeño operativo' }, { id: 'plataforma', etiqueta: 'Evaluación de la plataforma' }, { id: 'reporte', etiqueta: 'Reporte ejecutivo' }]}>
      {area === 'plataforma' && <Plataforma />}
      {area === 'desempeno' && <>
      <KPIGrid etiqueta="Indicadores de la cartera">
        <KPI etiqueta="PPC acumulado" valor={pct(r.ppc.porcentaje)} detalle={`${r.ppc.cumplidas} de ${r.ppc.planeadas} actividades terminadas a tiempo`} />
        <KPI etiqueta="PAER acumulado" tono={meta === false ? 'alerta' : 'ok'} valor={pct(r.paer.porcentaje)} detalle={`${r.paer.completadas} de ${r.paer.total} acciones · ${meta === null ? 'sin acciones' : meta ? 'cumple la meta' : 'no cumple la meta'}`} />
        <KPI etiqueta="Actividades atrasadas" tono={r.actividadesAtrasadas > 0 ? 'alerta' : 'ok'} valor={String(r.actividadesAtrasadas)} />
        <KPI etiqueta="Proyectos con bloqueantes" tono={r.conBloqueantes > 0 ? 'error' : 'ok'} valor={String(r.conBloqueantes)} detalle={`${r.bloqueantesTotales} validaciones`} />
        <KPI etiqueta="Obra → interconexión" tono="info" valor={promedio === null ? null : `${promedio} d`} detalle={recorridos.length ? `Promedio de ${recorridos.length} recorrido(s) completo(s)` : 'Sin recorridos completos'} />
        <KPI etiqueta="Proyectos concluidos" valor={String(concluidos)} detalle={`De ${items.length}`} />
      </KPIGrid>
      <KPIGrid etiqueta="Indicadores sin medición">
        <KPI etiqueta="Reingresos a CFE" valor={SIN} detalle="La fuente no registra reingresos" />
        <KPI etiqueta="Aceptación al primer ingreso" valor={SIN} detalle="No se registra el resultado de cada ingreso" />
      </KPIGrid>
      <details className="kv-grupo" style={{ marginTop: 12 }}>
        <summary>Cómo se calculan</summary>
        <div className="kv-grupo__cuerpo">
          <dl className="kv-dato">
            <dt>PPC</dt><dd>Actividades con fin planeado hasta hoy que se terminaron en o antes de esa fecha ÷ actividades planeadas × 100.</dd>
            <dt>PAER</dt><dd>Acciones acordadas completadas ÷ acciones acordadas × 100. Meta: mayor a {META_PAER_PORCENTAJE}%.</dd>
            <dt>Atrasada</dt><dd>Actividad sin fin real cuyo fin planeado ya pasó.</dd>
            <dt>Bloqueante</dt><dd>Validación de severidad bloqueante que no cumple y no tiene excepción aprobada.</dd>
            <dt>Obra → interconexión</dt><dd>Días naturales entre las dos fechas reales; no incluye trámites en curso.</dd>
          </dl>
        </div>
      </details>

      <div className="kv-columnas">
        <section className="kv-seccion">
          <div className="kv-seccion__cab"><h2>PAER por semana (%)</h2><p>{semanas.length < 3 ? 'Hacen falta al menos 3 semanas para hablar de tendencia.' : `Últimas ${semanas.length} semanas con acciones.`}</p></div>
          {semanas.length === 0 ? <p className="kv-vacio kv-caja">Sin acciones acordadas.</p> : <ul className="kv-barras kv-caja">{semanas.map((s) => <li key={s.semana}>
            <span className="kv-mono">{s.semana.slice(5)}</span><span className="kv-barras__pista"><span className="kv-barras__valor" style={{ width: `${s.resultado.porcentaje ?? 0}%` }} /></span><strong title={`${s.resultado.completadas} de ${s.resultado.total}`}>{s.resultado.porcentaje === null ? '—' : Math.round(s.resultado.porcentaje)}</strong>
          </li>)}</ul>}
        </section>
        <section className="kv-seccion">
          <div className="kv-seccion__cab"><h2>Proyectos por etapa</h2></div>
          <ul className="kv-barras kv-caja">{distribucion.map((d) => <li key={d.etapa}><Link to={`/proyectos?etapa=${d.etapa}`}>{d.etapa}</Link><span className="kv-barras__pista"><span className="kv-barras__valor" style={{ width: `${(d.total / maximo) * 100}%` }} /></span><strong>{d.total}</strong></li>)}</ul>
        </section>
      </div>

      <h2>Cumplimiento por proyecto</h2>
      <ListaPaginada elementos={items} etiqueta="Indicadores por proyecto">
        {(pagina) => <div className="kv-tabla-scroll">
          <table className="kv-tabla-texto" aria-label="Indicadores por proyecto">
            <thead><tr><th scope="col">Proyecto</th><th scope="col">PPC</th><th scope="col">PAER (última sesión)</th><th scope="col">PAER acumulado</th><th scope="col">Atrasadas</th><th scope="col">Bloqueantes</th><th scope="col">Sin movimiento</th></tr></thead>
            <tbody>
              {pagina.map(({ proyecto: p, analisis: a }) => {
                const ultima = a.seguimiento.paerSemanal.at(-1);
                const acumulado = a.seguimiento.paerSemanal.reduce((s, x) => ({ t: s.t + x.resultado.total, c: s.c + x.resultado.completadas }), { t: 0, c: 0 });
                const atrasadas = a.seguimiento.actividades.filter((e) => e.estado === 'atrasada').length;
                return (
                  <tr key={p.id}>
                    <td><Link className="kv-mono" to={`/proyectos/${encodeURIComponent(p.id)}?tab=cronograma`}>{p.folio}</Link></td>
                    <td>{pct(a.seguimiento.ppc.porcentaje) ?? <span className="kv-suave">—</span>} <span className="kv-suave">({a.seguimiento.ppc.cumplidas}/{a.seguimiento.ppc.planeadas})</span></td>
                    <td>{ultima ? <>{pct(ultima.resultado.porcentaje) ?? '—'} {cumpleMetaPaer(ultima.resultado) === false && <StatusBadge tono="alerta" variante="suave">Bajo la meta</StatusBadge>}{cumpleMetaPaer(ultima.resultado) === true && <StatusBadge tono="ok" variante="suave">Cumple</StatusBadge>}</> : <span className="kv-suave">Sin acciones</span>}</td>
                    <td>{acumulado.t === 0 ? <span className="kv-suave">—</span> : `${Math.round((acumulado.c / acumulado.t) * 1000) / 10}% (${acumulado.c}/${acumulado.t})`}</td>
                    <td>{atrasadas > 0 ? <StatusBadge tono="error" variante="suave">{atrasadas}</StatusBadge> : 0}</td>
                    <td>{a.disponible ? a.pendientes.length : <span className="kv-suave">—</span>}</td>
                    <td>{a.tiempos?.diasSinMovimiento == null ? <span className="kv-suave">—</span> : `${a.tiempos.diasSinMovimiento} d`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}
      </ListaPaginada>

      </>}
      {area === 'reporte' && <>
        <p className="kv-aviso-fijo">Resumen para dirección. La línea base viene del diagnóstico, la meta es una propuesta y solo la columna «Resultado medido» sale de registros{demo ? ' (aquí, ficticios)' : ''}. No se exporta todavía: el PDF disponible es el de Solicitudes comerciales.</p>
        <section className="kv-seccion" aria-labelledby="metas">
          <div className="kv-seccion__cab"><h2 id="metas">Metas e impacto esperado</h2></div>
          <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Metas e impacto esperado">
            <thead><tr><th scope="col">Qué se busca</th><th scope="col">Línea base del diagnóstico</th><th scope="col">Meta</th><th scope="col">Resultado medido</th><th scope="col">Naturaleza de la meta</th></tr></thead>
            <tbody>{METAS.map((m) => <tr key={m.nombre}><td>{m.nombre}</td><td>{m.partida}</td><td><strong>{m.meta}</strong></td>
              <td>{m.id === 'energizacion' && promedio !== null ? <>{(promedio / 7).toFixed(1)} semanas <span className="kv-suave">({recorridos.length} recorrido(s){demo ? ', dato demostrativo' : ''})</span></> : <SinMedicion />}</td>
              <td><StatusBadge tono="neutro">{m.tipo}</StatusBadge></td></tr>)}</tbody>
          </table></div>
        </section>
        <section className="kv-seccion" aria-labelledby="ejecutivo">
          <div className="kv-seccion__cab"><h2 id="ejecutivo">Situación de la cartera</h2><p>{demo ? 'Datos demostrativos.' : 'A la fecha de consulta.'}</p></div>
          <dl className="kv-dato">
            <dt>Proyectos</dt><dd>{items.length - concluidos} activos · {concluidos} concluidos</dd>
            <dt>PPC acumulado</dt><dd>{pct(r.ppc.porcentaje) ?? SIN}</dd>
            <dt>PAER acumulado</dt><dd>{pct(r.paer.porcentaje) ?? SIN}</dd>
            <dt>Actividades atrasadas</dt><dd>{r.actividadesAtrasadas}</dd>
            <dt>Proyectos con bloqueantes</dt><dd>{r.conBloqueantes}</dd>
          </dl>
        </section>
      </>}
      </Tabs>
    </>
  );
}
