import { Link } from 'react-router-dom';
import { ArrowRight, Inbox } from 'lucide-react';
import { useSolicitudesNuevas } from '@/hooks/useSolicitudes';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { puede } from '@/domain/usuarios/permisos';
import { SectionTitle } from './comun';

/** Las consultas de proyectos nuevos se atienden en un solo lugar: el módulo de Solicitudes comerciales. */
export function Consultas() {
  const { sesion, usuario } = useFuenteDatos();
  const nuevas = useSolicitudesNuevas(sesion.autenticado && puede(usuario?.rol, 'gestionar_portal'), 'portal');
  return <section className="idc-ui__panel">
    <SectionTitle icon={<Inbox size={18} />} title="Consultas de proyectos nuevos" subtitle="Lo que llega del formulario público se gestiona en Solicitudes comerciales." />
    <div className="idc-ui__form-card">
      <p>Ahí revisas cada consulta, la asignas, respondes, agendas la asesoría y, con confirmación, la conviertes en oportunidad.</p>
      {nuevas !== null && <p className="idc-ui__hint">{nuevas === 0 ? 'No hay solicitudes nuevas sin atender.' : `${nuevas} ${nuevas === 1 ? 'solicitud nueva' : 'solicitudes nuevas'} sin atender.`}</p>}
      <Link className="idc-ui__button idc-ui__button--primary" to="/solicitudes">Abrir Solicitudes comerciales <ArrowRight size={15} aria-hidden="true" /></Link>
    </div>
  </section>;
}
