import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { alertasOperativas, resumirCartera, UMBRAL_SIN_MOVIMIENTO_DIAS } from '@/application/cartera';
import { distribucionPorEtapa, estaActivo, prioridades, sinMovimiento } from '@/application/panel';
import { aVistaProyecto } from '@/application/vista-proyectos';
import { useCartera } from '@/hooks/useExpediente';
import { useActividadPortal, type Fuente } from '@/hooks/useActividadPortal';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { puede } from '@/domain/usuarios/permisos';
import { ETIQUETA_ESTADO_CITA, INFO_TIPO_VISITA } from '@/domain/citas/cita';
import { NOMBRE_COMPUERTA } from '@/domain/compuertas/compuerta';
import { ProjectTable } from '@/components/feature/ProjectTable';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

const NIVEL = { critico: { texto: 'Crítico', tono: 'error' }, alto: { texto: 'Alto', tono: 'alerta' }, medio: { texto: 'Medio', tono: 'neutro' } } as const;
const fechaCorta = (iso: string) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'America/Hermosillo' }).format(new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso));

function Metrica({ nombre, valor, detalle, to, tono }: { nombre: string; valor: ReactNode; detalle: string; to: string; tono?: 'error' | 'alerta' | undefined }) {
  return <li><Link to={to} className={'kv-metrica' + (tono ? ` kv-metrica--${tono}` : '')}>
    <span className="kv-metrica__nombre">{nombre}</span><span className="kv-metrica__valor">{valor}</span><span className="kv-metrica__detalle">{detalle}</span>
  </Link></li>;
}

function Lista<T>({ fuente, vacio, children }: { fuente: Fuente<T>; vacio: string; children: (x: T[]) => ReactNode }) {
  if (fuente === null) return <p className="kv-vacio" role="status">Consultando…</p>;
  if (!Array.isArray(fuente)) return <p className="kv-vacio">{fuente.nota}</p>;
  return fuente.length === 0 ? <p className="kv-vacio">{vacio}</p> : <ul className="kv-filas">{children(fuente.slice(0, 4))}</ul>;
}

/** Centro de control: qué pasa, qué requiere atención y qué hacer. Cada cifra abre la lista que la explica. */
export function Dashboard() {
  const { items, error, recargar, hoy } = useCartera();
  const { usuario } = useFuenteDatos();
  const portal = useActividadPortal(puede(usuario?.rol, 'gestionar_validaciones'));
  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando panel…" />;
  if (items.length === 0) return <EmptyState titulo="No hay proyectos" descripcion="No hay proyectos con folio KV en la fuente de datos." />;

  const r = resumirCartera(items, hoy);
  const activos = items.filter(estaActivo).length;
  const parados = items.filter(sinMovimiento).length;
  const lista = prioridades(items, hoy);
  const alertas = alertasOperativas(items);
  const distribucion = distribucionPorEtapa(items);
  const maximo = Math.max(1, ...distribucion.map((d) => d.total));
  const pendientesDocs = Array.isArray(portal.recibidos) ? portal.recibidos.filter((x) => x.pendiente).length : '—';
  const demo = items.some((i) => i.proyecto.esMock);

  return (
    <>
      <PageHeader titulo="Centro de control" meta={<>Interconexión CFE · {r.proyectos} proyecto(s) · al <span className="kv-mono">{hoy}</span> (Hermosillo)</>} />
      {demo && <p className="kv-demo"><strong>Datos de demostración:</strong> los proyectos y trámites de esta cartera son ficticios y sirven para recorrer las etapas G0–G3.</p>}

      <ul className="kv-metricas" aria-label="Resumen de la cartera">
        <Metrica nombre="Proyectos activos" valor={activos} detalle={`${r.proyectos - activos} concluido(s)`} to="/proyectos?estado=activos" />
        <Metrica nombre="Proyectos con bloqueantes" valor={r.conBloqueantes} detalle={`${r.bloqueantesTotales} validaciones sin resolver`} to="/proyectos?estado=bloqueados" tono={r.conBloqueantes > 0 ? 'error' : undefined} />
        <Metrica nombre="Observaciones vencidas" valor={r.observacionesVencidas} detalle={`${r.observacionesAbiertas} abiertas`} to="/proyectos?estado=obs_vencidas" tono={r.observacionesVencidas > 0 ? 'error' : undefined} />
        <Metrica nombre="Actividades atrasadas" valor={r.actividadesAtrasadas} detalle="Contra su fin planeado" to="/cronograma?estado=atrasada" tono={r.actividadesAtrasadas > 0 ? 'alerta' : undefined} />
        <Metrica nombre="PPC acumulado" valor={r.ppc.porcentaje === null ? '—' : `${r.ppc.porcentaje}%`} detalle={`${r.ppc.cumplidas} de ${r.ppc.planeadas} a tiempo`} to="/indicadores" />
        <Metrica nombre="Sin movimiento" valor={parados} detalle={`${UMBRAL_SIN_MOVIMIENTO_DIAS} días o más sin terminar un hito`} to="/proyectos?estado=sin_movimiento" tono={parados > 0 ? 'alerta' : undefined} />
        <Metrica nombre="Documentos por revisar" valor={pendientesDocs} detalle="Enviados desde el portal" to="/portal-idc?tab=revision" />
        <Metrica nombre="Citas próximas" valor={Array.isArray(portal.citas) ? portal.citas.length : '—'} detalle="Solicitadas o confirmadas" to="/portal-idc?tab=agenda" />
      </ul>
      {r.sinExpediente > 0 && <p className="kv-aviso-fijo" style={{ marginTop: 12 }}>{r.sinExpediente} proyecto(s) sin expediente en la fuente: no se pueden validar y no cuentan en bloqueantes.</p>}

      <div className="kv-columnas">
        <section className="kv-seccion" aria-labelledby="d-prioridades">
          <div className="kv-seccion__cab"><h2 id="d-prioridades">Acciones prioritarias</h2><p>Por bloqueantes, observaciones, atrasos y falta de movimiento.</p></div>
          <div className="kv-caja">
            {lista.length === 0 ? <p className="kv-vacio">Sin pendientes que requieran atención.</p> : (
              <ListaPaginada elementos={lista} porPagina={5} etiqueta="Acciones prioritarias">
                {(pagina) => <ul className="kv-filas">{pagina.map((p) => (
                  <li key={p.id}>
                    <span className="kv-filas__cab"><StatusBadge tono={NIVEL[p.nivel].tono} variante={p.nivel === 'critico' ? 'solido' : 'suave'}>{NIVEL[p.nivel].texto}</StatusBadge><Link className="kv-mono" to={`/proyectos/${encodeURIComponent(p.id)}`}>{p.folio}</Link><span className="kv-suave">{p.proyecto}</span></span>
                    <span><Link to={p.accion.to}>{p.accion.texto}</Link></span>
                    <small>{p.motivo}</small>
                    <small>Responsable: {p.accion.responsable ?? 'sin asignar'}{p.accion.fecha ? ` · fecha comprometida ${p.accion.fecha}` : ''}</small>
                  </li>
                ))}</ul>}
              </ListaPaginada>
            )}
          </div>
          {alertas.length > 0 && <details className="kv-grupo" style={{ marginTop: 10 }}>
            <summary>Todas las alertas operativas ({alertas.length})</summary>
            <div className="kv-grupo__cuerpo"><ListaPaginada elementos={alertas} porPagina={8} etiqueta="Alertas operativas">
              {(pagina) => <ul className="kv-filas" aria-label="Alertas operativas">{pagina.map((a) => <li key={a.id}><span><span className="kv-mono">{a.folio}</span> · {a.titulo}</span><small>{a.detalle} <Link to={a.to}>Atender</Link></small></li>)}</ul>}
            </ListaPaginada></div>
          </details>}
        </section>

        <div>
          <section className="kv-seccion" aria-labelledby="d-etapas">
            <div className="kv-seccion__cab"><h2 id="d-etapas">Distribución por compuerta</h2></div>
            <ul className="kv-barras kv-caja">{distribucion.map((d) => <li key={d.etapa}>
              <Link to={`/proyectos?etapa=${d.etapa}`} title={d.etapa === 'Completo' ? 'Trámite concluido' : NOMBRE_COMPUERTA[d.etapa]}>{d.etapa}</Link>
              <span className="kv-barras__pista"><span className="kv-barras__valor" style={{ width: `${(d.total / maximo) * 100}%` }} /></span><strong>{d.total}</strong>
            </li>)}</ul>
          </section>
          <section className="kv-seccion" aria-labelledby="d-citas">
            <div className="kv-seccion__cab"><h2 id="d-citas">Próximas citas</h2><Link to="/portal-idc?tab=agenda">Abrir agenda</Link></div>
            <div className="kv-caja"><Lista fuente={portal.citas} vacio="No hay citas próximas.">{(c) => c.map((x) => <li key={x.id}><span><strong>{fechaCorta(x.fecha)} · {x.horaInicio}</strong> <span className="kv-mono">{x.folio}</span></span><small>{INFO_TIPO_VISITA[x.tipoVisita].titulo} · {ETIQUETA_ESTADO_CITA[x.estado].texto}</small></li>)}</Lista></div>
          </section>
          <section className="kv-seccion" aria-labelledby="d-docs">
            <div className="kv-seccion__cab"><h2 id="d-docs">Documentos recibidos</h2><Link to="/portal-idc?tab=revision">Revisar</Link></div>
            <div className="kv-caja"><Lista fuente={portal.recibidos} vacio="No hay envíos del portal.">{(d) => d.map((x) => <li key={x.id}><span className="kv-filas__cab"><Link to={`/portal-idc?tab=revision&folio=${x.folio}`}>{x.documento}</Link>{x.pendiente && <StatusBadge tono="info" variante="suave">Por revisar</StatusBadge>}</span><small><span className="kv-mono">{x.folio}</span> · {fechaCorta(x.fecha)}</small></li>)}</Lista></div>
          </section>
          <section className="kv-seccion" aria-labelledby="d-consultas">
            <div className="kv-seccion__cab"><h2 id="d-consultas">Consultas de proyectos nuevos</h2><Link to="/portal-idc?tab=consultas">Atender</Link></div>
            <div className="kv-caja"><Lista fuente={portal.consultas} vacio="No hay consultas abiertas.">{(c) => c.map((x) => <li key={x.id}><span className="kv-filas__cab"><span>{x.nombre}</span>{x.esperaIdc && <StatusBadge tono="alerta" variante="suave">Espera a IDC</StatusBadge>}</span><small><span className="kv-mono">{x.id}</span> · {fechaCorta(x.fecha)}</small></li>)}</Lista></div>
          </section>
        </div>
      </div>

      <section className="kv-seccion" aria-labelledby="d-proyectos">
        <div className="kv-seccion__cab"><h2 id="d-proyectos">Proyectos</h2><Link to="/proyectos">Ver todos los proyectos</Link></div>
        <ListaPaginada elementos={items.map(aVistaProyecto)} porPagina={5} etiqueta="Proyectos">{(pagina) => <ProjectTable proyectos={pagina} />}</ListaPaginada>
      </section>
    </>
  );
}
