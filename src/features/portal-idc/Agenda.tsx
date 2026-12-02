/** Calendario, solicitudes y detalle de cita (diseño original del Portal IDC, ahora con la agenda compartida con el portal). */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, ChevronLeft, ChevronRight, FileText, MessageCircle, RotateCcw, Send, X } from 'lucide-react';
import { FOLIOS_TRAMITE_DEMO } from '@/data/demos-portal';
import {
  ESTADOS_CITA, ETIQUETA_ESTADO_CITA, fechaHoyHermosillo, formatearFechaLargaHermosillo, INFO_TIPO_VISITA, TIPOS_VISITA, transicionValidaIDC,
  type AccionIdcCita, type CitaPortal, type EstadoCita,
} from '@/domain/citas/cita';
import { esFolioDocumentalDemo, leerExpedienteDemo, pendientesDemo } from '@/demo/expediente-demo';
import { useTramiteDemo } from '@/demo/tramite-demo';
import { esRutaDemo } from '@/demo/modo';
import { useCartera } from '@/hooks/useExpediente';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { citaPendiente, type AgendaDemo } from './agenda-demo';
import { Estado, SectionTitle, type Tono } from './comun';

/** Nombre del cliente tomado del expediente con ese folio; nunca un nombre de ejemplo. */
function useNombreCliente() {
  const { items } = useCartera();
  const { fuente } = useFuenteDatos();
  const confiable = esRutaDemo() || fuente === 'zoho';
  return (folio: string) => (confiable ? items : null)?.find((i) => i.proyecto.folio === folio)?.proyecto.cliente ?? 'Cliente sin expediente';
}

type Vista = 'Mensual' | 'Semanal' | 'Diaria';
interface Evento { id: string; fecha: string; hora: string; folio: string; motivo: string; cita: CitaPortal | null }

const tono = (e: EstadoCita): Tono => (e === 'confirmada' || e === 'reprogramada' || e === 'realizada' ? 'ok' : e === 'cancelada' ? 'bad' : 'warn');
const EstadoDeCita = ({ estado }: { estado: EstadoCita }) => <Estado tono={tono(estado)}>{ETIQUETA_ESTADO_CITA[estado].texto}</Estado>;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const mover = (fecha: string, dias: number) => iso(new Date(Date.parse(fecha + 'T12:00:00Z') + dias * 86_400_000));
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const nombreMes = (fecha: string) => new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(fecha + 'T12:00:00Z'));

/** Instalaciones que CFE comunicó en los escenarios de trámite: informativas, IDC no las administra como cita. */
function useEventosCfe(): Evento[] {
  const tramites = [useTramiteDemo(FOLIOS_TRAMITE_DEMO[0]!), useTramiteDemo(FOLIOS_TRAMITE_DEMO[1]!), useTramiteDemo(FOLIOS_TRAMITE_DEMO[2]!)];
  if (!esRutaDemo()) return [];
  return tramites.flatMap((t, i) => {
    const p = t.instalacion.programada;
    return p && t.instalacion.estado !== 'instalada'
      ? [{ id: 'cfe-' + FOLIOS_TRAMITE_DEMO[i], fecha: p.fecha, hora: p.franja.slice(0, 5), folio: FOLIOS_TRAMITE_DEMO[i]!, motivo: 'CFE · instalación del medidor (informativo)', cita: null }]
      : [];
  });
}

export function Agenda({ agenda }: { agenda: AgendaDemo }) {
  const hoy = fechaHoyHermosillo(Date.now());
  const [dia, setDia] = useState(hoy);
  const [vista, setVista] = useState<Vista>('Mensual');
  const [tipo, setTipo] = useState('');
  const [estado, setEstado] = useState('');
  const [abierta, setAbierta] = useState<string | null>(null);
  const cfe = useEventosCfe();
  const nombre = useNombreCliente();
  const citas = agenda.datos?.citas ?? [];
  const eventos: Evento[] = [
    ...citas.filter((c) => (!tipo || c.tipoVisita === tipo) && (!estado || c.estado === estado))
      .map((c) => ({ id: c.id, fecha: c.fecha, hora: c.horaInicio, folio: c.folio, motivo: INFO_TIPO_VISITA[c.tipoVisita].titulo, cita: c })),
    ...(tipo || estado ? [] : cfe),
  ];
  const delDia = eventos.filter((e) => e.fecha === dia).sort((a, b) => a.hora.localeCompare(b.hora));
  const primero = dia.slice(0, 8) + '01';
  const hueco = (new Date(primero + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const largo = new Date(Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)), 0)).getUTCDate();
  const lunes = mover(dia, -((new Date(dia + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const dias = vista === 'Diaria' ? [dia] : vista === 'Semanal' ? Array.from({ length: 7 }, (_, i) => mover(lunes, i)) : Array.from({ length: largo }, (_, i) => mover(primero, i));
  const saltar = (sentido: 1 | -1) => setDia(vista === 'Diaria' ? mover(dia, sentido) : vista === 'Semanal' ? mover(dia, 7 * sentido) : mover(primero, sentido === 1 ? largo : -1));
  const seleccion = citas.find((c) => c.id === abierta);

  return <>
    <section className="idc-ui__agenda">
      <div className="idc-ui__calendar">
        <div className="idc-ui__section-head"><div><span className="idc-ui__eyebrow">Agenda principal</span><h2 style={{ textTransform: 'none' }}>{mayuscula(nombreMes(dia))}</h2></div>
          <div className="idc-ui__actions">
            <button type="button" className="idc-ui__icon" aria-label="Anterior" onClick={() => saltar(-1)}><ChevronLeft size={17} /></button>
            <button type="button" className="idc-ui__button idc-ui__button--light" onClick={() => setDia(hoy)}>Hoy</button>
            <button type="button" className="idc-ui__icon" aria-label="Siguiente" onClick={() => saltar(1)}><ChevronRight size={17} /></button>
            <div className="idc-ui__segmented">{(['Mensual', 'Semanal', 'Diaria'] as const).map((v) => <button type="button" key={v} className={vista === v ? 'is-active' : ''} onClick={() => setVista(v)}>{v}</button>)}</div>
          </div>
        </div>
        <div className="idc-ui__filters">
          <select aria-label="Tipo de visita" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos los tipos</option>{TIPOS_VISITA.map((t) => <option key={t} value={t}>{INFO_TIPO_VISITA[t].titulo}</option>)}</select>
          <select aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos los estados</option>{ESTADOS_CITA.map((e) => <option key={e} value={e}>{ETIQUETA_ESTADO_CITA[e].texto}</option>)}</select>
        </div>
        {vista !== 'Diaria' && <div className="idc-ui__weekdays">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => <span key={d}>{d}</span>)}</div>}
        <div className={'idc-ui__days idc-ui__days--' + vista.toLowerCase()}>
          {vista === 'Mensual' && Array.from({ length: hueco }, (_, i) => <span className="idc-ui__empty" key={i} />)}
          {dias.map((f) => { const total = eventos.filter((e) => e.fecha === f).length; return <button type="button" key={f} className={f === dia ? 'is-selected' : ''} onClick={() => setDia(f)} aria-label={f + ': ' + total + ' eventos'}><span>{Number(f.slice(8))}</span>{total > 0 && <small>{total} cita{total > 1 ? 's' : ''}</small>}</button>; })}
        </div>
      </div>
      <aside className="idc-ui__day">
        <div className="idc-ui__section-head"><div><span className="idc-ui__eyebrow">Agenda diaria</span><h2 style={{ textTransform: 'none' }}>{mayuscula(formatearFechaLargaHermosillo(dia))}</h2></div><span className="idc-ui__count" style={{ whiteSpace: 'nowrap' }}>{delDia.length} eventos</span></div>
        {delDia.length === 0 ? <div className="idc-ui__empty-state">Sin citas este día.{esRutaDemo() && <> Las solicitudes llegan cuando el cliente agenda desde el <Link to="/portal/demos?abrir=KV-2026-006">Demo 3</Link>.</>}</div>
          : <div className="idc-ui__appointments">{delDia.map((e) => <button type="button" key={e.id} className={'idc-ui__appointment' + (e.cita ? '' : ' is-info')} disabled={!e.cita} onClick={() => setAbierta(e.id)}>
            <time>{e.hora}</time><div><strong>{nombre(e.folio)}</strong><span className="idc-ui__mono">{e.folio}</span><small>{e.motivo}</small></div>{e.cita && <EstadoDeCita estado={e.cita.estado} />}
          </button>)}</div>}
      </aside>
    </section>
    {seleccion && <Detalle key={seleccion.id} cita={seleccion} agenda={agenda} cerrar={() => setAbierta(null)} />}
  </>;
}

export function Solicitudes({ agenda }: { agenda: AgendaDemo }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const pendientes = (agenda.datos?.citas ?? []).filter(citaPendiente);
  const seleccion = agenda.datos?.citas.find((c) => c.id === abierta);
  const nombre = useNombreCliente();
  return <section className="idc-ui__panel">
    <SectionTitle icon={<Bell size={18} />} title="Solicitudes de clientes" subtitle="Citas que requieren confirmación o una nueva fecha." />
    {pendientes.length === 0 ? <div className="idc-ui__empty-state">No hay solicitudes pendientes.</div> : <div className="idc-ui__table-wrap"><table>
      <thead><tr><th>Cliente</th><th>Folio</th><th>Motivo</th><th>Fecha solicitada</th><th>Estado</th><th /></tr></thead>
      <tbody>{pendientes.map((c) => <tr key={c.id}><td><strong>{nombre(c.folio)}</strong></td><td className="idc-ui__mono">{c.folio}</td><td>{INFO_TIPO_VISITA[c.tipoVisita].titulo}</td><td>{c.propuestaFecha ?? c.fecha} · {c.propuestaHoraInicio ?? c.horaInicio}</td><td><EstadoDeCita estado={c.estado} /></td><td><button type="button" className="idc-ui__button idc-ui__button--light" onClick={() => setAbierta(c.id)}>Abrir detalle</button></td></tr>)}</tbody>
    </table></div>}
    {seleccion && <Detalle key={seleccion.id} cita={seleccion} agenda={agenda} cerrar={() => setAbierta(null)} />}
  </section>;
}

const ACCIONES: readonly { id: AccionIdcCita; texto: string; Icono: typeof Check }[] = [
  { id: 'confirmar', texto: 'Confirmar', Icono: Check }, { id: 'proponer_horario', texto: 'Proponer horario', Icono: Send },
  { id: 'reprogramar', texto: 'Reprogramar', Icono: RotateCcw }, { id: 'cancelar', texto: 'Cancelar', Icono: X }, { id: 'realizada', texto: 'Realizada', Icono: Check },
];
const CLAVE_NOTAS = 'kairovolt:demo-notas-idc:';

function Detalle({ cita, agenda, cerrar }: { cita: CitaPortal; agenda: AgendaDemo; cerrar: () => void }) {
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [nota, setNota] = useState(() => localStorage.getItem(CLAVE_NOTAS + cita.id) ?? '');
  const [guardada, setGuardada] = useState(false);
  const demo = esRutaDemo();
  const nombre = useNombreCliente();
  const pendientes = demo && esFolioDocumentalDemo(cita.folio) ? pendientesDemo(leerExpedienteDemo(cita.folio)) : null;

  return <div className="idc-ui__drawer-backdrop" onClick={cerrar}><aside className="idc-ui__drawer" role="dialog" aria-label="Detalle de cita" onClick={(e) => e.stopPropagation()}>
    <header><div><span className="idc-ui__eyebrow">Detalle de cita · {cita.referencia}</span><h2>{nombre(cita.folio)}</h2><span className="idc-ui__mono">{cita.folio}</span></div><button type="button" className="idc-ui__icon" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button></header>
    <EstadoDeCita estado={cita.estado} />
    <dl className="idc-ui__details">
      <dt>Motivo</dt><dd>{INFO_TIPO_VISITA[cita.tipoVisita].titulo}</dd>
      <dt>Fecha y hora</dt><dd>{formatearFechaLargaHermosillo(cita.fecha)} · {cita.horaInicio} h</dd>
      <dt>Duración</dt><dd>{cita.duracionMinutos} minutos</dd>
      {cita.propuestaFecha && <><dt>Propuesta de {cita.propuestaPor === 'idc' ? 'IDC' : 'el cliente'}</dt><dd>{cita.propuestaFecha} · {cita.propuestaHoraInicio}</dd></>}
      {cita.notasCliente && <><dt>Notas del cliente</dt><dd>{cita.notasCliente}</dd></>}
    </dl>
    {pendientes && <section className="idc-ui__drawer-section"><h3><FileText size={16} /> Preparación documental</h3>
      {pendientes.length === 0 ? <p>Los 11 documentos tienen revisión digital favorable.</p> : <ul>{pendientes.map((p) => <li key={p.id}>{p.nombre}</li>)}</ul>}
      <p className="idc-ui__hint">La prevalidación digital no implica recepción física ni aprobación de CFE.</p></section>}
    {demo && <section className="idc-ui__drawer-section"><h3><MessageCircle size={16} /> Notas internas <span>Privadas para IDC</span></h3>
      <textarea value={nota} onChange={(e) => { setNota(e.target.value); setGuardada(false); }} placeholder="Escribe una nota interna..." />
      <button type="button" className="idc-ui__button idc-ui__button--light" onClick={() => { localStorage.setItem(CLAVE_NOTAS + cita.id, nota); setGuardada(true); }}>{guardada ? 'Nota guardada' : 'Guardar nota'}</button></section>}
    <section className="idc-ui__drawer-section">
      <div className="idc-ui__inline-fields">
        <label>Nueva fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <label>Hora<select value={hora} onChange={(e) => setHora(e.target.value)}><option value="">—</option>{agenda.datos?.config.horariosInicio.map((h) => <option key={h}>{h}</option>)}</select></label>
        <label>Mensaje o motivo<input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Visible para el cliente" /></label>
      </div>
      {agenda.error && <p role="alert" className="idc-ui__hint">{agenda.error}</p>}
    </section>
    <div className="idc-ui__drawer-actions">{ACCIONES.map((a) => <button type="button" key={a.id} disabled={!transicionValidaIDC(cita.estado, a.id).ok}
      onClick={() => void agenda.accion(cita.id, a.id, { ...(fecha && { nuevaFecha: fecha }), ...(hora && { nuevaHoraInicio: hora }), ...(motivo.trim() && { motivo: motivo.trim() }) })}><a.Icono size={15} />{a.texto}</button>)}</div>
  </aside></div>;
}
