/**
 * Gestión del portal del cliente dentro del panel IDC. En demostración opera sobre el mismo estado ficticio que ve el
 * cliente. En modo real reutiliza los servicios persistentes existentes (recepciones y citas); lo demás se declara pendiente.
 */
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, FileCheck2, Inbox, MessageCircle, Route, Settings2, UserPlus } from 'lucide-react';
import { esRutaDemo, RUTA_PANEL_DEMO } from '@/demo/modo';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Agenda, Solicitudes } from './Agenda';
import { citaPendiente, useAgendaDemo, type AgendaDemo } from './agenda-demo';
import { Atencion } from './Atencion';
import { Comunicacion } from './Comunicacion';
import { Consultas } from './Consultas';
import { Disponibilidad } from './Disponibilidad';
import { RevisionDocumental } from './RevisionDocumental';
import { Seguimiento } from './Seguimiento';
import './portal-idc.css';

const PESTANAS = [
  ['atencion', 'Bandeja de atención', Inbox], ['revision', 'Revisión documental', FileCheck2], ['agenda', 'Agenda y solicitudes', CalendarDays],
  ['disponibilidad', 'Disponibilidad', Settings2], ['consultas', 'Nuevas consultas', UserPlus], ['seguimiento', 'Seguimiento de interconexión', Route], ['comunicacion', 'Comunicación', MessageCircle],
] as const;

const PENDIENTE: Record<'consultas' | 'seguimiento' | 'comunicacion', string> = {
  consultas: 'Las consultas de proyectos nuevos todavía no tienen almacenamiento real.',
  seguimiento: 'El registro del avance CFE desde el panel todavía no está conectado. El seguimiento real se consulta en Seguimiento CFE.',
  comunicacion: 'La publicación de avisos se hace desde la Bandeja IDC. El envío por WhatsApp no existe y el de correo requiere configuración.',
};

export function PortalIdc() {
  const demo = esRutaDemo();
  const [parametros, setParametros] = useSearchParams();
  const pedida = parametros.get('tab') === 'solicitudes' ? 'agenda' : parametros.get('tab');
  const tab = PESTANAS.find(([id]) => id === pedida)?.[0] ?? (parametros.get('folio') ? 'revision' : 'atencion');
  const agenda = useAgendaDemo();
  const pendientes = agenda.datos?.citas.filter(citaPendiente).length ?? 0;

  return <div className="idc-ui">
    <PageHeader titulo="Gestión del portal" meta={demo ? 'Lo que hagas aquí se refleja en el portal del cliente de la demostración.' : 'Atención a clientes con tu sesión y permisos.'}
      acciones={demo ? <StatusBadge tono="info">Simulación · sin envíos reales</StatusBadge> : <Link className="kv-btn kv-btn--secundario kv-btn--sm" to="/bandeja">Abrir Bandeja IDC</Link>} />
    <nav className="idc-ui__tabs" aria-label="Secciones de gestión del portal">{PESTANAS.map(([id, texto, Icono]) => <button type="button" key={id} className={tab === id ? 'is-active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setParametros({ tab: id })}><Icono size={16} />{texto}{id === 'agenda' && pendientes > 0 && <b>{pendientes}</b>}</button>)}</nav>
    {tab === 'atencion' && <Atencion />}
    {tab === 'agenda' && <SeccionAgenda agenda={agenda} demo={demo} />}
    {tab === 'disponibilidad' && <><AvisoAgenda agenda={agenda} demo={demo} />{agenda.datos && <Disponibilidad agenda={agenda} />}</>}
    {demo ? <>
      {tab === 'revision' && <RevisionDocumental folio={parametros.get('folio') ?? ''} onFolio={(folio) => setParametros({ tab: 'revision', folio })} />}
      {tab === 'consultas' && <Consultas />}
      {tab === 'seguimiento' && <Seguimiento />}
      {tab === 'comunicacion' && <Comunicacion />}
    </> : <>
      {tab === 'revision' && <AlertPanel tono="info" titulo="Revisión documental real">Las recepciones, prevalidaciones y rechazos se atienden en la <Link to="/bandeja">Bandeja IDC</Link>, con archivos privados.</AlertPanel>}
      {(tab === 'consultas' || tab === 'seguimiento' || tab === 'comunicacion') && <AlertPanel tono="alerta" titulo="Pendiente de conexión">{PENDIENTE[tab]} <a href={`${RUTA_PANEL_DEMO.replace('/panel', '/portal-idc')}?tab=${tab}`}>Ver cómo funciona en la demostración</a>.</AlertPanel>}
    </>}
  </div>;
}

function AvisoAgenda({ agenda, demo }: { agenda: AgendaDemo; demo: boolean }) {
  if (!agenda.datos) return agenda.error ? <AlertPanel tono="error" titulo="Agenda no disponible">{agenda.error} Revisa tu sesión, tu rol y el servicio de citas.</AlertPanel> : <p role="status">Consultando la agenda…</p>;
  return !demo && agenda.datos.config.simulada ? <AlertPanel tono="alerta" titulo="Agenda de prueba">El servidor atiende las citas en memoria de demostración: lo que se haga aquí no es permanente.</AlertPanel> : null;
}

function SeccionAgenda({ agenda, demo }: { agenda: AgendaDemo; demo: boolean }) {
  return <>
    <AvisoAgenda agenda={agenda} demo={demo} />
    {agenda.datos && <><Solicitudes agenda={agenda} /><Agenda agenda={agenda} /></>}
  </>;
}
