/** Qué puede ver el cliente de un proyecto. No suplanta sesiones: en real el cliente entra con su propio código. */
import { Link } from 'react-router-dom';
import { ExternalLink, Eye } from 'lucide-react';
import { demosPortal } from '@/data/demos-portal';
import { esRutaDemo } from '@/demo/modo';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { EstadoPortalProyecto } from './EstadoPortalProyecto';
import { SectionTitle } from './comun';

export function VistaPrevia() {
  const demo = esRutaDemo();
  const [pedido, setFolio] = useFiltroUrl('folio', '');
  const folio = demosPortal.find((d) => d.folio === pedido)?.folio ?? demosPortal[0]!.folio;
  return <section className="idc-ui__panel">
    <SectionTitle icon={<Eye size={18} aria-hidden="true" />} title="Vista previa del portal" subtitle="La información que el cliente puede consultar." />
    {demo ? <>
      <div className="idc-ui__filters"><label>Proyecto <select value={folio} onChange={(e) => setFolio(e.target.value)}>{demosPortal.map((d) => <option key={d.folio} value={d.folio}>{d.folio} · {d.titulo}</option>)}</select></label></div>
      <EstadoPortalProyecto folio={folio} />
      <p><Link className="idc-ui__button idc-ui__button--primary" to={'/portal/demos?abrir=' + folio}>Abrir como cliente de demostración</Link></p>
    </> : <>
      <p>El portal real muestra el avance y los documentos autorizados de un solo folio, y exige el código que se entrega al cliente. El panel no abre la sesión de un cliente en su nombre.</p>
      <p className="idc-ui__hint">Para revisar un caso: genera un acceso en <Link to="/atencion-cliente?tab=clientes">Clientes y accesos</Link> y entra por la página de acceso.</p>
      <p><a className="idc-ui__button idc-ui__button--primary" href="/portal/acceso" target="_blank" rel="noopener noreferrer">Abrir la página de acceso <ExternalLink size={15} aria-hidden="true" /></a></p>
    </>}
  </section>;
}
