import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ChevronRight, CircleCheck, CirclePause, Clock3, FileInput, FileSearch, FolderKanban, Info, MessageSquareText, MessageSquareWarning, OctagonAlert, ShieldAlert, TriangleAlert, UserPlus, Zap, type LucideIcon } from 'lucide-react';
import { alertasOperativas, resumirCartera, UMBRAL_SIN_MOVIMIENTO_DIAS, type ItemCartera } from '@/application/cartera';
import { actividadReciente, textoLegible, tituloAccion, tituloValidacion, type Evento } from '@/application/centro-control';
import { actividadesAtrasadas, distribucionPorEtapa, estaActivo, prioridades, rutaProyecto, sinMovimiento, type Etapa, type Prioridad } from '@/application/panel';
import { cronologiaCfe, estadoVisible } from '@/application/cronologia-cfe';
import { enVista, filasDocumentos } from '@/application/panel';
import { esRutaDemo } from '@/demo/modo';
import { citaPendiente } from '@/features/portal-idc/agenda-demo';
import { useSolicitudesNuevas } from '@/hooks/useSolicitudes';
import { useCartera } from '@/hooks/useExpediente';
import { useActividadPortal, type Fuente } from '@/hooks/useActividadPortal';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { puede } from '@/domain/usuarios/permisos';
import { INFO_TIPO_VISITA } from '@/domain/citas/cita';
import { NOMBRE_COMPUERTA } from '@/domain/compuertas/compuerta';
import { diasEntre } from '@/domain/fechas/fechas';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import '@/styles/centro-control.css';

const ZONA = 'America/Hermosillo';
const aFecha = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso);
const fechaCorta = (iso: string) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: ZONA }).format(aFecha(iso));
const fechaLarga = (iso: string) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA }).format(aFecha(iso));
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Nombres cortos para la vista; el nombre oficial del catálogo queda en la ayuda emergente. */
const ETAPA: Record<Etapa, string> = { G0: 'Prefactibilidad', G1: 'Documentación', G2: 'Validación', G3: 'Interconexión', Completo: 'Concluido' };
const nombreOficial = (e: Etapa) => (e === 'Completo' ? 'Trámite concluido' : NOMBRE_COMPUERTA[e]);

const SEVERIDAD: Record<Prioridad['nivel'], { texto: string; Icono: LucideIcon }> = {
  critico: { texto: 'Crítico', Icono: OctagonAlert }, alto: { texto: 'Alto', Icono: TriangleAlert }, medio: { texto: 'Medio', Icono: Info },
};
const ACCION: Record<Prioridad['accion']['tipo'], string> = { bloqueo: 'Resolver', observacion: 'Atender', actividad: 'Ver actividad', ninguna: 'Abrir' };
const EVENTO: Record<Evento['tipo'], LucideIcon> = { documento: FileInput, consulta: UserPlus, observacion: MessageSquareText, aprobacion: CircleCheck };

function Indicador({ Icono, nombre, valor, contexto, to, tono = 'neutro' }: { Icono: LucideIcon; nombre: string; valor: ReactNode; contexto: string; to: string; tono?: 'neutro' | 'error' | 'alerta' }) {
  return <li><Link to={to} className={`kv-cc-kpi kv-cc-kpi--${tono}`}>
    <span className="kv-cc-kpi__icono" aria-hidden="true"><Icono size={18} /></span>
    <span className="kv-cc-kpi__nombre">{nombre}</span>
    <span className="kv-cc-kpi__valor">{valor}</span>
    <span className="kv-cc-kpi__contexto">{contexto}</span>
  </Link></li>;
}

function Seccion({ id, titulo, extra, children }: { id: string; titulo: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="kv-cc-panel" aria-labelledby={id}>
    <div className="kv-cc-panel__cab"><h2 id={id}>{titulo}</h2>{extra}</div>
    {children}
  </section>;
}

function FilaPrioridad({ p, item, hoy }: { p: Prioridad; item: ItemCartera; hoy: string }) {
  const { Icono, texto } = SEVERIDAD[p.nivel];
  const { fecha, responsable, to, tipo } = p.accion;
  const atraso = fecha && fecha < hoy ? diasEntre(fecha, hoy) : 0;
  const bloqueantes = item.analisis.pendientes.length;
  const titulo = tituloAccion(item, p.accion);
  return <li className={`kv-cc-prioridad kv-cc-prioridad--${p.nivel}`}>
    <span className="kv-cc-prioridad__icono" title={texto}><Icono size={18} aria-label={`Severidad: ${texto}`} role="img" /></span>
    <div className="kv-cc-prioridad__cuerpo">
      <p className="kv-cc-prioridad__titulo" title={p.motivo}>{titulo}</p>
      <p className="kv-cc-meta">
        <Link className="kv-mono" to={rutaProyecto(p.id)} title={p.proyecto}>{p.folio}</Link>
        <span>{responsable ?? 'Sin responsable'}</span>
        {atraso > 0 ? <span className="kv-cc-atraso">{plural(atraso, 'día', 'días')} de atraso</span> : <span>{fecha ? `Compromiso ${fechaCorta(fecha)}` : 'Sin fecha'}</span>}
        {bloqueantes > 0 && <StatusBadge tono="error" variante="suave">{plural(bloqueantes, 'bloqueante', 'bloqueantes')}</StatusBadge>}
      </p>
    </div>
    <Link to={to} className="kv-cc-accion" aria-label={`${ACCION[tipo]} ${p.folio}: ${titulo}`}><span>{ACCION[tipo]}</span><ChevronRight size={15} aria-hidden="true" /></Link>
  </li>;
}

function Pendiente({ Icono, nombre, valor, nota, to, urgente = false }: { Icono: LucideIcon; nombre: string; valor: number | null; nota?: string | undefined; to: string; urgente?: boolean }) {
  return <li><Link to={to} className={'kv-cc-bandeja' + (valor === 0 ? ' kv-cc-bandeja--vacia' : '') + (urgente && valor ? ' kv-cc-bandeja--urgente' : '')}>
    <Icono size={16} aria-hidden="true" />
    <span className="kv-cc-bandeja__texto"><span>{nombre}</span>{valor !== 0 && nota && <small>{nota}</small>}</span>
    <strong>{valor ?? '—'}</strong>
    <ChevronRight size={15} aria-hidden="true" />
  </Link></li>;
}

/** Cantidad y nota de una fuente del portal; sin fuente disponible no se muestra un cero. */
function leer<T>(fuente: Fuente<T>, nota: (x: T[]) => string | undefined, contar: (x: T[]) => number = (x) => x.length): { valor: number | null; nota: string | undefined } {
  if (fuente === null) return { valor: null, nota: 'Consultando…' };
  return Array.isArray(fuente) ? { valor: contar(fuente), nota: nota(fuente) } : { valor: null, nota: fuente.nota };
}

/** Centro de control: estado de la cartera, qué requiere atención y dónde atenderlo. */
export function Dashboard() {
  const { items, error, recargar, hoy } = useCartera();
  const { usuario, sesion } = useFuenteDatos();
  const nuevas = useSolicitudesNuevas(sesion.autenticado && puede(usuario?.rol, 'gestionar_portal'), 'centro');
  const portal = useActividadPortal(puede(usuario?.rol, 'gestionar_validaciones'));
  const [todas, setTodas] = useState(false);
  const [todaActividad, setTodaActividad] = useState(false);
  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando panel…" />;
  if (items.length === 0) return <EmptyState titulo="No hay proyectos" descripcion="No hay proyectos con folio KV en la fuente de datos." />;

  const r = resumirCartera(items, hoy);
  const activos = items.filter(estaActivo).length;
  const conAtraso = items.filter((i) => actividadesAtrasadas(i).length > 0).length;
  const lista = prioridades(items, hoy);
  const alertas = alertasOperativas(items);
  const distribucion = distribucionPorEtapa(items);
  const porId = new Map(items.map((i) => [i.proyecto.id, i]));
  const fila = (p: Prioridad) => <FilaPrioridad key={p.id} p={p} item={porId.get(p.id)!} hoy={hoy} />;
  const tituloAlerta = (id: string, titulo: string) => {
    const i = items.find((x) => id.startsWith(`${x.proyecto.id}:val:`));
    return i ? tituloValidacion(i, id.slice(`${i.proyecto.id}:val:`.length), titulo) : textoLegible(titulo);
  };

  // Cada cifra sale de la misma fuente que la pantalla que la resuelve: en demostración, Documentos; en real, la Bandeja.
  const demo = esRutaDemo();
  const documentos = demo ? { valor: filasDocumentos(items).filter((f) => enVista(f, 'revision')).length, nota: 'En los expedientes' }
    : leer(portal.recibidos, () => 'Enviados desde el portal', (x) => x.filter((d) => d.pendiente).length);
  const citas = leer(portal.citas, (x) => { const c = x.find(citaPendiente); return c ? `Siguiente: ${fechaCorta(c.fecha)} ${c.horaInicio} · ${c.folio} · ${INFO_TIPO_VISITA[c.tipoVisita].titulo}` : undefined; }, (x) => x.filter(citaPendiente).length);
  // Misma regla que en Interconexión CFE: obras terminadas con una fecha planeada vencida y sin terminación registrada.
  const porVerificar = items.filter((i) => i.proyecto.hitos?.some((h) => h.tipo === 'obra_terminada' && h.finReal)
    && cronologiaCfe(i.proyecto, hoy).some((s) => estadoVisible(s, hoy) === 'por_verificar')).length;
  const consultas = leer(portal.consultas, () => 'Nuevas o en evaluación', (x) => x.filter((c) => c.esperaIdc).length);

  const recibidos = Array.isArray(portal.recibidos) ? portal.recibidos : [];
  const eventos = actividadReciente(items, recibidos, Array.isArray(portal.consultas) ? portal.consultas : [], hoy);
  const notaRecibidos = portal.recibidos !== null && !Array.isArray(portal.recibidos) ? portal.recibidos.nota : null;
  const filaEvento = (e: Evento) => {
    const Icono = EVENTO[e.tipo];
    return <li key={e.id}><Link to={e.to} className="kv-cc-evento">
      <Icono size={15} aria-hidden="true" />
      <span className="kv-cc-evento__tipo">{e.titulo}</span>
      <span className="kv-mono kv-cc-evento__folio">{e.folio}</span>
      <span className="kv-cc-evento__fecha">{fechaCorta(e.fecha)}</span>
      <span className="kv-cc-evento__estado">{e.estado && <StatusBadge tono={e.estado.tono} variante="suave">{e.estado.texto}</StatusBadge>}</span>
    </Link></li>;
  };

  return (
    <div className="kv-cc">
      <PageHeader titulo="Centro de control" meta={<>Interconexión CFE · {plural(r.proyectos, 'proyecto', 'proyectos')} · consulta del {fechaLarga(hoy)} (Hermosillo)</>} />

      <ul className="kv-cc-kpis" aria-label="Indicadores principales">
        <Indicador Icono={FolderKanban} nombre="Proyectos activos" valor={activos} contexto={`De ${r.proyectos} · ${plural(r.proyectos - activos, 'concluido', 'concluidos')}`} to="/proyectos?estado=activos" />
        <Indicador Icono={ShieldAlert} nombre="Proyectos con bloqueantes" valor={r.conBloqueantes} tono={r.conBloqueantes > 0 ? 'error' : 'neutro'}
          contexto={`${plural(r.bloqueantesTotales, 'validación', 'validaciones')} sin resolver${r.sinExpediente > 0 ? ` · ${r.sinExpediente} sin expediente, no evaluables` : ''}`} to="/proyectos?estado=bloqueados" />
        <Indicador Icono={Clock3} nombre="Actividades atrasadas" valor={r.actividadesAtrasadas} tono={r.actividadesAtrasadas > 0 ? 'alerta' : 'neutro'}
          contexto={r.actividadesAtrasadas > 0 ? `En ${plural(conAtraso, 'proyecto', 'proyectos')}, contra su fin planeado` : 'Contra su fin planeado'} to="/cronograma?estado=atrasada" />
        <Indicador Icono={UserPlus} nombre="Solicitudes nuevas" valor={nuevas ?? '—'} contexto={nuevas === null ? 'No consultadas' : 'Del formulario público, sin atender'} to="/solicitudes?estado=nueva" />
      </ul>

      <div className="kv-cc-columnas">
        <Seccion id="cc-bandeja" titulo="Requieren tu atención">
          <ul className="kv-cc-lista">
            <Pendiente Icono={UserPlus} nombre="Solicitudes comerciales por atender" {...consultas} to="/solicitudes?estado=pendientes" />
            <Pendiente Icono={FileSearch} nombre="Documentos pendientes de revisión" {...documentos} to={demo || !puede(usuario?.rol, 'gestionar_validaciones') ? '/documentos?vista=revision' : '/bandeja'} />
            <Pendiente Icono={CalendarClock} nombre="Citas por confirmar" {...citas} to="/atencion-cliente?tab=agenda" />
            <Pendiente Icono={Zap} nombre="Interconexión por verificar" valor={porVerificar} nota="Fecha planeada vencida sin terminación" to="/interconexion" />
            <Pendiente Icono={MessageSquareWarning} nombre="Observaciones vencidas" valor={r.observacionesVencidas} nota={`${r.observacionesAbiertas} abiertas en total`} to="/proyectos?estado=obs_vencidas" urgente />
            <Pendiente Icono={CirclePause} nombre="Proyectos sin movimiento" valor={items.filter(sinMovimiento).length} nota={`${UMBRAL_SIN_MOVIMIENTO_DIAS} días o más sin terminar un hito`} to="/proyectos?estado=sin_movimiento" />
          </ul>
        </Seccion>

        <Seccion id="cc-atencion" titulo="Proyectos prioritarios" extra={<Link className="kv-cc-enlace" to="/proyectos">Ver todos los proyectos<ChevronRight size={14} aria-hidden="true" /></Link>}>
          {lista.length === 0 ? <p className="kv-cc-vacio">Sin pendientes que requieran atención.</p>
            : !todas ? <ul className="kv-cc-lista">{lista.slice(0, 3).map(fila)}</ul>
              : <ListaPaginada elementos={lista} porPagina={8} etiqueta="Prioridades">{(pagina) => <ul className="kv-cc-lista">{pagina.map(fila)}</ul>}</ListaPaginada>}
          {todas && alertas.length > 0 && <details className="kv-cc-alertas">
            <summary>Todas las alertas operativas ({alertas.length})</summary>
            <ListaPaginada elementos={alertas} porPagina={8} etiqueta="Alertas operativas">
              {(pagina) => <ul className="kv-cc-lista" aria-label="Alertas operativas">{pagina.map((a) => <li key={a.id}><Link to={a.to} className="kv-cc-alerta"><span className="kv-mono">{a.folio}</span><span>{tituloAlerta(a.id, a.titulo)}</span><ChevronRight size={15} aria-hidden="true" /></Link></li>)}</ul>}
            </ListaPaginada>
          </details>}
          {(lista.length > 3 || alertas.length > 0) && <button type="button" className="kv-cc-mas" aria-expanded={todas} onClick={() => setTodas(!todas)}>
            {todas ? 'Mostrar solo las tres principales' : `Ver todas las prioridades (${lista.length}) y alertas (${alertas.length})`}
          </button>}
        </Seccion>
      </div>

      <Seccion id="cc-etapas" titulo="Avance por compuertas" extra={<Link className="kv-cc-enlace" to="/resultados">PPC {r.ppc.porcentaje === null ? 'sin medición' : `${r.ppc.porcentaje}%`}<ChevronRight size={14} aria-hidden="true" /></Link>}>
        <div className="kv-cc-barra" role="img" aria-label={distribucion.map((d) => `${ETAPA[d.etapa]}: ${d.total}`).join(', ')}>
          {distribucion.filter((d) => d.total > 0).map((d) => <Link key={d.etapa} to={`/proyectos?etapa=${d.etapa}`} tabIndex={-1} className={`kv-cc-tramo kv-cc-etapa--${d.etapa}`} style={{ flexGrow: d.total }} title={`${nombreOficial(d.etapa)}: ${d.total}`} />)}
        </div>
        <ul className="kv-cc-leyenda">
          {distribucion.map((d) => <li key={d.etapa}><Link to={`/proyectos?etapa=${d.etapa}`} title={nombreOficial(d.etapa)} className={d.total === 0 ? 'kv-cc-leyenda--vacia' : undefined}>
            <span className={`kv-cc-punto kv-cc-etapa--${d.etapa}`} aria-hidden="true" />
            <span>{d.etapa !== 'Completo' && <span className="kv-mono">{d.etapa} </span>}{ETAPA[d.etapa]}</span><strong>{d.total}</strong>
          </Link></li>)}
        </ul>
      </Seccion>

      <Seccion id="cc-actividad" titulo="Actividad reciente" extra={<Link className="kv-cc-enlace" to="/documentos?vista=revision">Documentos recibidos{Array.isArray(portal.recibidos) ? ` (${recibidos.length})` : ''}<ChevronRight size={14} aria-hidden="true" /></Link>}>
        {notaRecibidos && <p className="kv-cc-vacio">{notaRecibidos}</p>}
        {eventos.length === 0 ? <p className="kv-cc-vacio">Sin actividad registrada.</p>
          : !todaActividad ? <ul className="kv-cc-lista">{eventos.slice(0, 4).map(filaEvento)}</ul>
            : <ListaPaginada elementos={eventos} porPagina={10} etiqueta="Actividad">{(pagina) => <ul className="kv-cc-lista">{pagina.map(filaEvento)}</ul>}</ListaPaginada>}
        {eventos.length > 4 && <button type="button" className="kv-cc-mas" aria-expanded={todaActividad} onClick={() => setTodaActividad(!todaActividad)}>{todaActividad ? 'Mostrar menos' : `Ver toda la actividad (${eventos.length})`}</button>}
      </Seccion>
    </div>
  );
}
