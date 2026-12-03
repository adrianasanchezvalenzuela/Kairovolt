/** Bandeja de atención: todo lo que espera una acción de IDC, con acceso al expediente y a la vista del cliente. */
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { rutaProyecto } from '@/application/panel';
import { INFO_TIPO_VISITA } from '@/domain/citas/cita';
import { puede } from '@/domain/usuarios/permisos';
import { leerDestinatarios } from '@/demo/destinatarios';
import { esRutaDemo } from '@/demo/modo';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useActividadPortal } from '@/hooks/useActividadPortal';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { Segmentos } from '@/components/ui/Segmentos';
import { citaPendiente } from './agenda-demo';
import { Estado, SectionTitle, type Tono } from './comun';

type Tipo = 'cita' | 'documento' | 'consulta' | 'cfe';
interface Pendiente { clave: string; tipo: Tipo; folio: string | null; titulo: string; fecha: string; to: string; accion: string }

const NOMBRE: Record<Tipo, string> = { cita: 'Cita', documento: 'Documento', consulta: 'Consulta', cfe: 'Observación externa' };
const TONO: Record<Tipo, Tono> = { cita: 'warn', documento: 'info', consulta: 'info', cfe: 'bad' };
const FILTROS = ['todos', 'cita', 'documento', 'consulta', 'cfe'] as const;

export function Atencion() {
  const demo = esRutaDemo();
  const { usuario, fuente } = useFuenteDatos();
  const portal = useActividadPortal(puede(usuario?.rol, 'gestionar_validaciones'));
  const cartera = useCartera();
  // En modo real, sin Zoho no se mezclan observaciones de datos de prueba con pendientes reales.
  const items = demo || fuente === 'zoho' ? cartera.items : [];
  const [tipo, setTipo] = useFiltroUrl<(typeof FILTROS)[number]>('tipo', 'todos', FILTROS);
  const [q, setQ] = useFiltroUrl('q', '');

  const pendientes: Pendiente[] = [
    ...(Array.isArray(portal.citas) ? portal.citas.filter(citaPendiente).map((c): Pendiente => ({ clave: c.id, tipo: 'cita', folio: c.folio, titulo: INFO_TIPO_VISITA[c.tipoVisita].titulo, fecha: `${c.fecha} ${c.horaInicio}`, to: '/atencion-cliente?tab=agenda', accion: 'Atender cita' })) : []),
    ...(Array.isArray(portal.recibidos) ? portal.recibidos.filter((d) => d.pendiente).map((d): Pendiente => ({ clave: d.id, tipo: 'documento', folio: d.folio, titulo: d.documento, fecha: d.fecha.slice(0, 10), to: demo ? `/documentos?vista=revision&folio=${d.folio}` : '/bandeja', accion: 'Revisar' })) : []),
    ...(Array.isArray(portal.consultas) ? portal.consultas.filter((c) => c.esperaIdc).map((c): Pendiente => ({ clave: c.id, tipo: 'consulta', folio: null, titulo: `${c.id} · ${c.nombre}`, fecha: c.fecha.slice(0, 10), to: `/solicitudes?ref=${encodeURIComponent(c.id)}`, accion: 'Atender' })) : []),
    ...(items ?? []).flatMap((i) => i.analisis.seguimiento.observaciones
      .filter((o) => o.seguimiento !== 'cerrada' && o.observacion.origen !== 'interna')
      .map((o): Pendiente => ({ clave: `${i.proyecto.id}:${o.observacion.id}`, tipo: 'cfe', folio: i.proyecto.folio, titulo: o.observacion.descripcion, fecha: o.observacion.fechaCompromiso ?? o.observacion.fechaRegistro, to: rutaProyecto(i.proyecto.id, 'validaciones'), accion: 'Ver observación' }))),
  ];
  const buscado = q.trim().toLowerCase();
  const visibles = pendientes.filter((p) => (tipo === 'todos' || p.tipo === tipo) && (!buscado || `${p.folio ?? ''} ${p.titulo}`.toLowerCase().includes(buscado)));
  const notas = [portal.citas, portal.recibidos, portal.consultas].flatMap((f) => (f && !Array.isArray(f) ? [f.nota] : []));
  const cargando = !items || [portal.citas, portal.recibidos].some((f) => f === null);
  const destinatarios = demo ? leerDestinatarios() : [];

  return <section className="idc-ui__panel">
    <SectionTitle icon={<Inbox size={18} />} title="Bandeja de atención" subtitle="Lo que espera una acción de IDC." />
    <div className="idc-ui__filters">
      <Segmentos etiqueta="Tipo de pendiente" activa={tipo} onCambiar={(v) => setTipo(v as (typeof FILTROS)[number])}
        opciones={FILTROS.map((f) => ({ id: f, texto: f === 'todos' ? 'Todo' : NOMBRE[f], cuenta: f === 'todos' ? pendientes.length : pendientes.filter((p) => p.tipo === f).length }))} />
      <input type="search" aria-label="Buscar por folio" placeholder="Buscar por folio o texto" value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
    {notas.map((n) => <p key={n} className="idc-ui__hint">{n}</p>)}
    {cargando && <p role="status">Reuniendo pendientes…</p>}
    {!cargando && visibles.length === 0 && <div className="idc-ui__empty-state">Nada pendiente con estos filtros.</div>}
    {visibles.length > 0 && <div className="idc-ui__table-wrap"><table>
      <thead><tr><th>Tipo</th><th>Folio</th><th>Asunto</th><th>Fecha</th><th>Acciones</th></tr></thead>
      <tbody>{visibles.map((p) => {
        const proyecto = items?.find((i) => i.proyecto.folio === p.folio)?.proyecto;
        return <tr key={p.clave}>
          <td><Estado tono={TONO[p.tipo]}>{NOMBRE[p.tipo]}</Estado></td>
          <td className="idc-ui__mono">{p.folio ?? '—'}{proyecto && <small>{proyecto.cliente}</small>}</td>
          <td>{p.titulo}{demo && p.tipo === 'cita' && <small>{destinatarios.length ? `Aviso simulado (no enviado) a ${destinatarios.join(', ')}` : 'Sin destinatarios configurados'}</small>}</td>
          <td className="idc-ui__mono">{p.fecha}</td>
          <td><div className="idc-ui__actions">
            <Link className="idc-ui__button idc-ui__button--primary" to={p.to}>{p.accion}</Link>
            {proyecto && <Link className="idc-ui__button" to={rutaProyecto(proyecto.id)}>Expediente</Link>}
            {demo && p.folio && <Link className="idc-ui__button" to={'/portal/demos?abrir=' + p.folio}>Vista del cliente</Link>}
          </div></td>
        </tr>;
      })}</tbody>
    </table></div>}
  </section>;
}
