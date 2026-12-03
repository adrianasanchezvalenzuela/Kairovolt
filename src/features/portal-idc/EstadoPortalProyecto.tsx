/** Ficha del proyecto en demostración: lo que el cliente ve hoy de este folio, sin reemplazar el expediente interno. */
import { Link } from 'react-router-dom';
import { catalogoRequisitosBase } from '@/data/catalogo-requisitos.mock';
import { demosPortal } from '@/data/demos-portal';
import { REQUISITOS_FUERA_DE_LOS_ONCE } from '@/domain/checklist/correspondencia-portal';
import { esRutaDemo } from '@/demo/modo';
import { DOCUMENTOS_DEMO, esFavorable, esFolioDocumentalDemo, useExpedienteDemo } from '@/demo/expediente-demo';
import { esFolioTramite, faseTramite, hitosTramite, progresoTramite, useTramiteDemo } from '@/demo/tramite-demo';

const FASES = { revision: 'En revisión de CFE', aprobada: 'Solicitud aprobada', instalacion: 'Instalación del medidor', concluida: 'Interconexión concluida' } as const;

export function EstadoPortalProyecto({ folio }: { folio: string }) {
  if (!esRutaDemo() || !demosPortal.some((d) => d.folio === folio)) return null;
  return <Ficha folio={folio} />;
}

function Ficha({ folio }: { folio: string }) {
  const nombre = (tipo: string) => catalogoRequisitosBase.find((r) => r.tipo === tipo)?.nombre ?? tipo;
  return <section className="kv-demo" aria-label="Portal del cliente">
    <p><strong>Portal del cliente · {folio}</strong> (demostración)</p>
    {esFolioDocumentalDemo(folio) && <Documentos folio={folio} />}
    {esFolioTramite(folio) && <Tramite folio={folio} />}
    <details><summary>Requisitos internos fuera de los once que ve el cliente</summary>
      <ul>{Object.entries(REQUISITOS_FUERA_DE_LOS_ONCE).map(([tipo, lugar]) => <li key={tipo}>{nombre(tipo)} — {lugar ? 'el cliente ve el resultado en ' + lugar : 'solo IDC'}</li>)}</ul></details>
    <p><Link to={'/documentos?vista=revision&folio=' + folio}>Gestionar documentos</Link> · <Link to={'/portal/demos?abrir=' + folio}>Ver como cliente</Link></p>
  </section>;
}

function Documentos({ folio }: { folio: string }) {
  const e = useExpedienteDemo(folio);
  const listos = DOCUMENTOS_DEMO.filter((d) => esFavorable(e.docs[d.id]?.estado ?? 'pendiente')).length;
  return <p>{listos} de {DOCUMENTOS_DEMO.length} requisitos visibles con revisión digital favorable.</p>;
}

function Tramite({ folio }: { folio: string }) {
  const t = useTramiteDemo(folio);
  const p = progresoTramite(hitosTramite(t, folio));
  return <p>{FASES[faseTramite(t)]} · {p.hechos} de {p.total} hitos registrados.</p>;
}
