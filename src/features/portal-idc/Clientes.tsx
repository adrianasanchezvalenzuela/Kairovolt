/** Clientes con proyecto: su acceso al portal y un resumen de lo pendiente, con enlace a la pantalla donde se resuelve. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { enVista, filasDocumentos, rutaProyecto } from '@/application/panel';
import { demosPortal } from '@/data/demos-portal';
import { esRutaDemo } from '@/demo/modo';
import { puede } from '@/domain/usuarios/permisos';
import { useActividadPortal } from '@/hooks/useActividadPortal';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { AccesoPortalPanel } from '@/components/feature/AccesoPortalPanel';
import { ErrorState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { SectionTitle } from './comun';

export function Clientes() {
  const demo = esRutaDemo();
  const { usuario, fuente } = useFuenteDatos();
  const portal = useActividadPortal(puede(usuario?.rol, 'gestionar_validaciones'));
  const cartera = useCartera();
  const [q, setQ] = useFiltroUrl('q', '');
  const [folio, setFolio] = useFiltroUrl('folio', '');
  const [abierto, setAbierto] = useState(folio);
  const administra = !demo && puede(usuario?.rol, 'gestionar_portal');
  const elegir = (f: string) => { setAbierto(f); setFolio(f); };

  // Sin Zoho, el panel real no lista clientes de prueba.
  const confiable = demo || fuente === 'zoho';
  const buscado = q.trim().toLowerCase();
  const filas = (confiable ? cartera.items ?? [] : []).filter((i) => !buscado || `${i.proyecto.folio} ${i.proyecto.cliente} ${i.proyecto.nombre}`.toLowerCase().includes(buscado));
  // En demostración, lo que muestra Documentos; en real, las recepciones que atiende la Bandeja.
  const recibidos = demo ? filasDocumentos(cartera.items ?? []).filter((f) => enVista(f, 'revision')).map((f) => ({ folio: f.folio, pendiente: true }))
    : Array.isArray(portal.recibidos) ? portal.recibidos : null;

  return <section className="idc-ui__panel">
    <SectionTitle icon={<Users size={18} aria-hidden="true" />} title="Clientes y accesos" subtitle="Proyectos por cliente y su acceso al portal." />
    <p className="idc-ui__hint">{demo ? 'En demostración los accesos son fijos: generar y revocar códigos existe en el panel real, con tu sesión.' : administra ? 'Cada código se muestra una sola vez; se define su vigencia y se puede revocar.' : 'Tu rol no administra accesos del portal.'}</p>
    <div className="idc-ui__filters"><input type="search" aria-label="Buscar cliente o folio" placeholder="Buscar cliente, folio o proyecto" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    {!confiable && <p className="idc-ui__empty-state">Sin datos de Zoho no se pueden listar los clientes.</p>}
    {confiable && cartera.error && <ErrorState titulo="No se pudieron cargar los proyectos" detalle={cartera.error} onReintentar={cartera.recargar} />}
    {confiable && !cartera.error && !cartera.items && <p role="status">Consultando proyectos…</p>}
    {confiable && cartera.items && filas.length === 0 && <p className="idc-ui__empty-state">Ningún cliente coincide con la búsqueda.</p>}
    {filas.length > 0 && <ListaPaginada key={buscado} elementos={filas} porPagina={8} etiqueta="Clientes">{(pagina) => <div className="idc-ui__table-wrap"><table aria-label="Clientes y proyectos">
      <thead><tr><th>Cliente</th><th>Proyecto</th><th>Pendientes</th><th>Acceso al portal</th></tr></thead>
      <tbody>{pagina.map(({ proyecto: p, analisis: a }) => {
        const docs = recibidos?.filter((d) => d.folio === p.folio && d.pendiente).length ?? null;
        const externas = a.seguimiento.observaciones.filter((o) => o.seguimiento !== 'cerrada' && o.observacion.origen !== 'interna').length;
        return <tr key={p.id}>
          <td>{p.cliente}</td>
          <td><Link className="idc-ui__mono" to={rutaProyecto(p.id)}>{p.folio}</Link><small>{p.nombre}</small></td>
          <td>
            {docs === null ? <small>Documentos: sin consultar</small> : docs > 0 ? <Link to={demo ? `/documentos?vista=revision&folio=${p.folio}` : '/bandeja'}>{docs} {docs === 1 ? 'documento por revisar' : 'documentos por revisar'}</Link> : <small>Sin documentos por revisar</small>}
            {externas > 0 && <><br /><Link to={`/interconexion?folio=${p.folio}`}>{externas} {externas === 1 ? 'observación' : 'observaciones'} de CFE o UVIE</Link></>}
          </td>
          <td><div className="idc-ui__actions">
            {administra && <button type="button" className="idc-ui__button" aria-expanded={abierto === p.folio} onClick={() => elegir(abierto === p.folio ? '' : p.folio)}>{abierto === p.folio ? 'Cerrar' : 'Administrar acceso'}</button>}
            {demo && (demosPortal.some((d) => d.folio === p.folio) ? <Link className="idc-ui__button" to={'/portal/demos?abrir=' + p.folio}>Ver como cliente</Link> : <small>Sin portal de demostración</small>)}
          </div></td>
        </tr>;
      })}</tbody>
    </table></div>}</ListaPaginada>}
    {administra && abierto && <div className="idc-ui__form-card"><h2>Acceso de <span className="idc-ui__mono">{abierto}</span></h2><AccesoPortalPanel key={abierto} folio={abierto} /></div>}
  </section>;
}
