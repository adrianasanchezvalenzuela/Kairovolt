/**
 * Gestión del portal del cliente dentro del panel IDC. En demostración opera sobre el mismo estado ficticio que ve el
 * cliente. En modo real la revisión y las citas se atienden en la Bandeja IDC (Supabase), sin datos de prueba.
 */
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, CalendarDays, FileCheck2, Inbox, MessageCircle, Route, Settings2 } from 'lucide-react';
import { esRutaDemo, RUTA_PANEL_DEMO } from '@/demo/modo';
import { Agenda, Solicitudes } from './Agenda';
import { citaPendiente, useAgendaDemo } from './agenda-demo';
import { Comunicacion } from './Comunicacion';
import { Consultas } from './Consultas';
import { Disponibilidad } from './Disponibilidad';
import { RevisionDocumental } from './RevisionDocumental';
import { Seguimiento } from './Seguimiento';
import './portal-idc.css';

const PESTANAS = [
  ['revision', 'Revisión documental', FileCheck2], ['agenda', 'Agenda de citas', CalendarDays], ['solicitudes', 'Solicitudes de cita', Bell],
  ['disponibilidad', 'Disponibilidad', Settings2], ['consultas', 'Consultas nuevas', Inbox], ['seguimiento', 'Interconexión', Route], ['comunicacion', 'Comunicación', MessageCircle],
] as const;

export function PortalIdc() {
  return esRutaDemo() ? <Demostracion /> : <ModoReal />;
}

function ModoReal() {
  return <div className="idc-ui">
    <header className="idc-ui__hero"><div><span className="idc-ui__eyebrow">Gestión del portal</span><h1>Atención a <em>clientes</em></h1>
      <p>Con datos reales, la revisión documental, las publicaciones y las citas se atienden en la Bandeja IDC, con tu sesión y permisos.</p></div></header>
    <div className="idc-ui__actions" style={{ flexWrap: 'wrap' }}>
      <Link className="idc-ui__button idc-ui__button--primary" to="/bandeja">Abrir Bandeja IDC</Link>
      <a className="idc-ui__button idc-ui__button--light" href={RUTA_PANEL_DEMO.replace('/panel', '/portal-idc')}>Recorrer la versión de demostración</a>
    </div>
    <p className="idc-ui__hint">Todavía sin conexión real: consultas de proyectos nuevos, registro del seguimiento CFE desde el panel y envíos por WhatsApp.</p>
  </div>;
}

function Demostracion() {
  const [parametros, setParametros] = useSearchParams();
  const tab = PESTANAS.find(([id]) => id === parametros.get('tab'))?.[0] ?? 'revision';
  const agenda = useAgendaDemo();
  const pendientes = agenda.datos?.citas.filter(citaPendiente).length ?? 0;

  return <div className="idc-ui">
    <header className="idc-ui__hero"><div><span className="idc-ui__eyebrow">Gestión del portal</span><h1>Documentos, citas y <em>comunicación</em></h1><p>Lo que hagas aquí se refleja en el portal del cliente de la demostración.</p></div><span className="idc-ui__demo"><i /> Simulación · sin envíos reales</span></header>
    <nav className="idc-ui__tabs" aria-label="Secciones de gestión del portal">{PESTANAS.map(([id, texto, Icono]) => <button type="button" key={id} className={tab === id ? 'is-active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setParametros({ tab: id })}><Icono size={16} />{texto}{id === 'solicitudes' && pendientes > 0 && <b>{pendientes}</b>}</button>)}</nav>
    {tab === 'revision' && <RevisionDocumental folio={parametros.get('folio') ?? ''} onFolio={(folio) => setParametros({ tab: 'revision', folio })} />}
    {tab === 'agenda' && <Agenda agenda={agenda} />}
    {tab === 'solicitudes' && <Solicitudes agenda={agenda} />}
    {tab === 'disponibilidad' && <Disponibilidad agenda={agenda} />}
    {tab === 'consultas' && <Consultas />}
    {tab === 'seguimiento' && <Seguimiento />}
    {tab === 'comunicacion' && <Comunicacion />}
  </div>;
}
