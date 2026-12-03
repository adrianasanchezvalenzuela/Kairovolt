/** Lo que un cliente con proyecto reporta desde su portal. Hoy solo existe en la demostración. */
import { Link } from 'react-router-dom';
import { MessageSquareWarning } from 'lucide-react';
import { FOLIOS_TRAMITE_DEMO } from '@/data/demos-portal';
import { esRutaDemo } from '@/demo/modo';
import { useTramiteDemo, type TramiteDemo } from '@/demo/tramite-demo';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { SectionTitle } from './comun';

export function Aclaraciones() {
  if (!esRutaDemo()) return <AlertPanel tono="info" titulo="Aclaraciones de proyectos: sin registro todavía">El portal real aún no guarda solicitudes de ayuda ni aclaraciones de un proyecto, así que aquí no hay seguimiento de ellas. Las citas están en Agenda.</AlertPanel>;
  return <DeDemostracion />;
}

function reportes(folio: string, t: TramiteDemo) {
  const contratos = Object.entries(t.contratos).flatMap(([clave, c]) => c.reportes.map((r) => ({ folio, asunto: `Contrato de ${clave === 'interconexion' ? 'interconexión' : 'contraprestación'}: ${r.texto}`, fecha: r.fecha })));
  const d = t.instalacion.disponibilidad;
  return d?.estado === 'inconveniente' ? [...contratos, { folio, asunto: `Inconveniente para la instalación${d.texto ? `: ${d.texto}` : ''}`, fecha: d.fecha }] : contratos;
}

function DeDemostracion() {
  const lista = [useTramiteDemo(FOLIOS_TRAMITE_DEMO[0]!), useTramiteDemo(FOLIOS_TRAMITE_DEMO[1]!), useTramiteDemo(FOLIOS_TRAMITE_DEMO[2]!)]
    .flatMap((t, i) => reportes(FOLIOS_TRAMITE_DEMO[i]!, t)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  return <section className="idc-ui__panel">
    <SectionTitle icon={<MessageSquareWarning size={18} aria-hidden="true" />} title="Aclaraciones de clientes con proyecto" subtitle="Reportes enviados desde el portal de demostración." />
    {lista.length === 0 ? <p className="idc-ui__empty-state">Ningún cliente ha reportado una aclaración.</p>
      : <ul>{lista.map((r) => <li key={r.folio + r.fecha + r.asunto}><Link className="idc-ui__mono" to={'/portal/demos?abrir=' + r.folio}>{r.folio}</Link> · {r.asunto} <small>{r.fecha.slice(0, 10)}</small></li>)}</ul>}
  </section>;
}
