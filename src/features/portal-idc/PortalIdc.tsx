/**
 * Atención al cliente: accesos, agenda, solicitudes, avisos y vista previa del portal. Lo que se resuelve en otro módulo
 * (documentos, interconexión, consultas nuevas) aquí solo se resume y se enlaza. En demostración opera sobre el mismo estado
 * ficticio que ve el cliente; en modo real reutiliza los servicios persistentes existentes y declara lo que falta.
 */
import { Link } from 'react-router-dom';
import { Bell, CalendarDays, Eye, Inbox, Users } from 'lucide-react';
import { esRutaDemo } from '@/demo/modo';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmentos } from '@/components/ui/Segmentos';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Agenda, Solicitudes } from './Agenda';
import { citaPendiente, useAgendaDemo, type AgendaDemo } from './agenda-demo';
import { Aclaraciones } from './Aclaraciones';
import { Atencion } from './Atencion';
import { Avisos } from './Avisos';
import { Clientes } from './Clientes';
import { Consultas } from './Consultas';
import { Disponibilidad } from './Disponibilidad';
import { VistaPrevia } from './VistaPrevia';
import './portal-idc.css';

const PESTANAS = [
  ['clientes', 'Clientes y accesos', Users], ['agenda', 'Agenda', CalendarDays], ['solicitudes', 'Solicitudes y aclaraciones', Inbox],
  ['avisos', 'Avisos y notificaciones', Bell], ['vista', 'Vista previa del portal', Eye],
] as const;
type Pestana = (typeof PESTANAS)[number][0];
const AGENDA = ['citas', 'disponibilidad'] as const;

export function PortalIdc() {
  const demo = esRutaDemo();
  const [tab, setTab] = useFiltroUrl<Pestana>('tab', 'clientes', PESTANAS.map(([id]) => id));
  const agenda = useAgendaDemo();
  const pendientes = agenda.datos?.citas.filter(citaPendiente).length ?? 0;

  return <div className="idc-ui">
    <PageHeader titulo="Atención al cliente" meta={demo ? 'Lo que hagas aquí se refleja en el portal del cliente de la demostración.' : 'Atención a clientes con tu sesión y permisos.'}
      acciones={demo ? <StatusBadge tono="info">Simulación · sin envíos reales</StatusBadge> : <Link className="kv-btn kv-btn--secundario kv-btn--sm" to="/bandeja">Abrir Bandeja IDC</Link>} />
    <nav className="idc-ui__tabs" aria-label="Secciones de atención al cliente">{PESTANAS.map(([id, texto, Icono]) => <button type="button" key={id} className={tab === id ? 'is-active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icono size={16} aria-hidden="true" />{texto}{id === 'agenda' && pendientes > 0 && <b aria-label={`${pendientes} citas por confirmar`}>{pendientes}</b>}</button>)}</nav>
    {tab === 'clientes' && <Clientes />}
    {tab === 'agenda' && <SeccionAgenda agenda={agenda} demo={demo} />}
    {tab === 'solicitudes' && <><Aclaraciones /><Atencion /><Consultas /></>}
    {tab === 'avisos' && <Avisos />}
    {tab === 'vista' && <VistaPrevia />}
  </div>;
}

function SeccionAgenda({ agenda, demo }: { agenda: AgendaDemo; demo: boolean }) {
  const [vista, setVista] = useFiltroUrl<(typeof AGENDA)[number]>('agenda', 'citas', AGENDA);
  return <>
    <Segmentos etiqueta="Agenda" activa={vista} onCambiar={(v) => setVista(v as (typeof AGENDA)[number])} opciones={[{ id: 'citas', texto: 'Citas' }, { id: 'disponibilidad', texto: 'Disponibilidad' }]} />
    {!agenda.datos
      ? agenda.error ? <AlertPanel tono="error" titulo="Agenda no disponible">{agenda.error} Revisa tu sesión, tu rol y el servicio de citas.</AlertPanel> : <p role="status">Consultando la agenda…</p>
      : <>
        {!demo && agenda.datos.config.simulada && <AlertPanel tono="alerta" titulo="Agenda de prueba">El servidor atiende las citas en memoria de demostración: lo que se haga aquí no es permanente.</AlertPanel>}
        {vista === 'citas' ? <><Solicitudes agenda={agenda} /><Agenda agenda={agenda} /></> : <Disponibilidad agenda={agenda} />}
      </>}
  </>;
}
