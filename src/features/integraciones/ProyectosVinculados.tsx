/** Proyectos que ya existen en Zoho Projects y su expediente KairóVolt. En la demostración, solo proyectos ficticios. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { rutaProyecto, etapaDe } from '@/application/panel';
import type { EstadoVinculo, ListadoVinculos, ProyectoVinculado } from '@/application/vinculos';
import { puede } from '@/domain/usuarios/permisos';
import { useConfirmacion } from '@/hooks/useConfirmacion';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useCartera } from '@/hooks/useExpediente';
import { integracionAdminRepositorio } from '@/infrastructure';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Boton } from '@/components/ui/Boton';
import { EmptyState, LoadingState } from '@/components/ui/Estados';
import { Segmentos } from '@/components/ui/Segmentos';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { fechaHora } from './formato';

const VINCULO: Record<EstadoVinculo, { texto: string; tono: 'ok' | 'alerta' | 'error' | 'neutro' | 'info' }> = {
  vinculado: { texto: 'Vinculado', tono: 'ok' }, sin_vincular: { texto: 'Sin vincular', tono: 'alerta' }, conflicto: { texto: 'Conflicto', tono: 'error' },
  sin_folio: { texto: 'Sin folio KV', tono: 'neutro' }, sin_comprobar: { texto: 'Sin comprobar', tono: 'info' },
};
const FILTROS = ['todos', 'sin_vincular', 'vinculado', 'conflicto', 'sin_folio'] as const;

export function ProyectosVinculados({ demo }: { demo: boolean }) {
  return demo ? <Demostracion /> : <Reales />;
}

function Demostracion() {
  const { items } = useCartera();
  if (!items) return <LoadingState etiqueta="Cargando proyectos de demostración…" />;
  const proyectos = items.map(({ proyecto: p, ...i }): ProyectoVinculado => ({
    zohoId: `DEMO-${p.folio.slice(-3)}`, nombre: p.nombre, folio: p.folio, cliente: p.cliente,
    compuerta: etapaDe({ proyecto: p, ...i }), responsable: p.cronograma.find((a) => !a.finReal)?.responsable ?? null,
    estadoZoho: null, tratoId: null, vinculo: 'vinculado', expediente: true, ultimaSincronizacion: null, urlZoho: null, problemas: [],
  }));
  return <>
    <AlertPanel tono="info" variante="en-linea" acciones={<a className="kv-btn kv-btn--primario kv-btn--sm" href="/admin/integraciones?pestana=proyectos">Ver mis proyectos reales</a>}>
      Estos proyectos son ficticios. Los de tu portal de Zoho se consultan en el panel real, con tu usuario.
    </AlertPanel>
    <Tabla listado={{ leidoEn: '', proyectos, sinProyecto: [], advertencias: [], puedeVincular: false }} />
  </>;
}

function Reales() {
  const { usuario } = useFuenteDatos();
  const [listado, setListado] = useState<ListadoVinculos | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { confirmar, modal } = useConfirmacion();

  const leer = async () => {
    setCargando(true);
    setError(null);
    try { setListado(await integracionAdminRepositorio.proyectos()); }
    catch (e) { setListado(null); setError(e instanceof Error ? e.message : 'No se pudo leer Zoho.'); }
    finally { setCargando(false); }
  };

  // Al entrar se leen directamente de Zoho (solo lectura); el botón sirve para volver a leer.
  useEffect(() => { void leer(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const vincular = async (p: ProyectoVinculado) => {
    const ok = await confirmar({
      titulo: `Vincular ${p.folio}`, confirmarTexto: 'Guardar vínculo en Supabase', tono: 'alerta',
      mensaje: <>Se escribirá la referencia <span className="kv-mono">{p.folio}</span> ↔ proyecto <span className="kv-mono">{p.zohoId}</span> («{p.nombre}»). El folio coincide con el nombre en Zoho y no hay duplicados ni otras referencias. {p.expediente === false && 'Todavía no existe expediente con este folio en Supabase.'} Zoho no se modifica.</>,
    });
    if (!ok) return;
    try { await integracionAdminRepositorio.vincular(p.folio!, p.zohoId); await leer(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo vincular.'); }
  };

  return <>
    <div className="kv-filtros">
      <Boton variante="primario" cargando={cargando} onClick={() => void leer()}><RefreshCw size={15} aria-hidden="true" /> {listado ? 'Volver a leer' : 'Leer proyectos de Zoho'}</Boton>
      <span className="kv-suave">{listado ? <>Leído el <span className="kv-mono">{fechaHora(listado.leidoEn)}</span>.</> : 'Consulta de solo lectura: no crea ni modifica proyectos.'}</span>
    </div>
    {error && <AlertPanel tono="error" titulo="No se pudo completar" onCerrar={() => setError(null)}>{error}</AlertPanel>}
    {cargando && !listado && <LoadingState etiqueta="Leyendo el portal de Zoho Projects…" />}
    {listado && <>
      {listado.advertencias.length > 0 && <AlertPanel tono="alerta" titulo="Lectura incompleta"><ul>{listado.advertencias.map((a) => <li key={a}>{a}</li>)}</ul></AlertPanel>}
      <Tabla listado={listado} puedeUsuario={puede(usuario?.rol, 'gestionar_portal')} onVincular={vincular} />
      {listado.sinProyecto.length > 0 && <p className="kv-suave">Expedientes en Supabase sin proyecto en Zoho: <span className="kv-mono">{listado.sinProyecto.join(', ')}</span></p>}
    </>}
    {modal}
  </>;
}

function Tabla({ listado, puedeUsuario = false, onVincular }: { listado: ListadoVinculos; puedeUsuario?: boolean; onVincular?: (p: ProyectoVinculado) => void }) {
  const [q, setQ] = useFiltroUrl('q', '');
  const [filtro, setFiltro] = useFiltroUrl<(typeof FILTROS)[number]>('vinculo', 'todos', FILTROS);
  const buscado = q.trim().toLowerCase();
  const visibles = listado.proyectos.filter((p) => (filtro === 'todos' || p.vinculo === filtro)
    && (!buscado || `${p.folio ?? ''} ${p.nombre} ${p.cliente ?? ''} ${p.zohoId}`.toLowerCase().includes(buscado)));
  return <>
    <div className="kv-filtros">
      <div className="kv-campo"><label htmlFor="pv-q">Buscar</label><input id="pv-q" type="search" placeholder="Folio, nombre, cliente o identificador" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Segmentos etiqueta="Estado de vinculación" activa={filtro} onCambiar={(v) => setFiltro(v as (typeof FILTROS)[number])}
        opciones={FILTROS.map((f) => ({ id: f, texto: f === 'todos' ? 'Todos' : VINCULO[f].texto, cuenta: f === 'todos' ? listado.proyectos.length : listado.proyectos.filter((p) => p.vinculo === f).length }))} />
    </div>
    {listado.proyectos.length === 0 ? <EmptyState compacto titulo="El portal no devolvió proyectos" descripcion="Revisa que ZOHO_PROJECTS_PORTAL_ID sea el portal donde los creaste." />
      : visibles.length === 0 ? <EmptyState compacto titulo="Sin resultados" descripcion="Cambia la búsqueda o el filtro." />
      : <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Proyectos de Zoho y su expediente">
        <thead><tr><th scope="col">Folio</th><th scope="col">Proyecto</th><th scope="col">Cliente</th><th scope="col">Compuerta</th><th scope="col">Responsable</th><th scope="col">Supabase</th><th scope="col">Sincronizado</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{visibles.map((p) => <tr key={p.zohoId}>
          <td className="kv-mono kv-nowrap">{p.folio ?? '—'}</td>
          <td>{p.nombre}<span className="kv-doc__detalle kv-mono">{p.zohoId}</span></td>
          <td>{p.cliente ?? <span className="kv-suave">—</span>}</td>
          <td>{p.compuerta ?? <span className="kv-suave">—</span>}</td>
          <td>{p.responsable ?? <span className="kv-suave">—</span>}</td>
          <td><StatusBadge tono={VINCULO[p.vinculo].tono} variante="suave">{VINCULO[p.vinculo].texto}</StatusBadge>
            {p.folio && <span className="kv-doc__detalle">{p.expediente === null ? 'Expediente sin comprobar' : p.expediente ? 'Con expediente' : 'Sin expediente'}</span>}
            {p.problemas.map((x) => <span key={x} className="kv-doc__detalle">{x}</span>)}</td>
          <td>{p.ultimaSincronizacion ? <span className="kv-mono">{fechaHora(p.ultimaSincronizacion)}</span> : <span className="kv-suave">Sin registro</span>}</td>
          <td><div className="kv-acciones-fila">
            {p.folio && <Link className="kv-btn kv-btn--secundario kv-btn--sm" to={rutaProyecto(p.folio)}>Expediente</Link>}
            {p.urlZoho && <a className="kv-btn kv-btn--secundario kv-btn--sm" href={p.urlZoho} target="_blank" rel="noreferrer">Zoho <ExternalLink size={13} aria-hidden="true" /></a>}
            {p.vinculo === 'sin_vincular' && onVincular && <Boton tamano="sm" disabled={!puedeUsuario || !listado.puedeVincular}
              title={!puedeUsuario ? 'Tu rol no puede vincular' : !listado.puedeVincular ? 'La escritura de vínculos está deshabilitada en el servidor (KV_PERMITIR_VINCULOS)' : undefined}
              onClick={() => onVincular(p)}>Vincular</Boton>}
          </div></td>
        </tr>)}</tbody>
      </table></div>}
    {onVincular && !listado.puedeVincular && listado.proyectos.some((p) => p.vinculo === 'sin_vincular') && <p className="kv-suave">Vincular está deshabilitado: el servidor no autoriza escrituras de vínculos.</p>}
  </>;
}
