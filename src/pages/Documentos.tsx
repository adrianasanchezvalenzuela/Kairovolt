import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, CalendarX2, ChevronDown, CircleAlert, CircleCheck, CircleDashed, Clock3, FileQuestion, FileSearch, FileText, FileX2,
  FolderOpen, History, Info, Search, X, type LucideIcon,
} from 'lucide-react';
import {
  CATEGORIAS, claveArchivo, diasVencido, esCategoria, hayArchivoRecibido, NOMBRE_CATEGORIA, resumenExpedientes, situacionFila,
  type Categoria, type DetallesArchivo, type ResumenExpediente, type TonoDocumento,
} from '@/application/documentos-vista';
import { enVista, ETIQUETA_ORIGEN, filasDocumentos, origenDocumento, type FilaDocumento, type Origen, type VistaDocumentos } from '@/application/panel';
import { catalogoRequisitosBase } from '@/data/catalogo-requisitos.mock';
import { esFolioDocumentalDemo, FOLIO_DEMO_PREPARACION } from '@/demo/expediente-demo';
import { esRutaDemo } from '@/demo/modo';
import { esVisibleParaCliente, REQUISITOS_FUERA_DE_LOS_ONCE } from '@/domain/checklist/correspondencia-portal';
import { puede } from '@/domain/usuarios/permisos';
import { useDetallesArchivo } from '@/hooks/useDetallesArchivo';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { LecturaInteligente } from '@/components/feature/LecturaInteligente';
import { fechaCorta, NOMBRE_CORTO } from '@/components/feature/ProyectoPartes';
import { Boton } from '@/components/ui/Boton';
import { Tabs } from '@/components/ui/Tabs';
import { RevisionDocumental } from '@/features/portal-idc/RevisionDocumental';
import { Validaciones } from '@/pages/Validaciones';
import '@/features/portal-idc/portal-idc.css';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import '@/styles/documentos.css';

type Pestana = VistaDocumentos | 'readycheck';
/** Una pestaña por pregunta; «Pendiente» ya no repite estas mismas listas como filtro aparte. */
const PESTANAS: readonly { id: Pestana; etiqueta: string }[] = [
  { id: 'expediente', etiqueta: 'Expedientes' }, { id: 'global', etiqueta: 'Todos los documentos' },
  ...CATEGORIAS.map((k) => ({ id: k, etiqueta: NOMBRE_CATEGORIA[k] })), { id: 'readycheck', etiqueta: 'ReadyCheck' },
];
const VISTAS: readonly Pestana[] = PESTANAS.map((p) => p.id);
const COMPUERTAS = ['G0', 'G1', 'G2', 'G3'] as const;

const TARJETA: Record<Categoria, { Icono: LucideIcon; tono: TonoDocumento }> = {
  revision: { Icono: Clock3, tono: 'revision' }, faltantes: { Icono: FileQuestion, tono: 'alerta' },
  vencidos: { Icono: CalendarX2, tono: 'error' }, corregir: { Icono: CircleAlert, tono: 'alerta' },
};
const ALERTA: Record<Categoria, (n: number) => string> = {
  vencidos: (n) => `${n} ${n === 1 ? 'vencido' : 'vencidos'}`, corregir: (n) => `${n} por corregir`,
  faltantes: (n) => `${n} ${n === 1 ? 'faltante' : 'faltantes'}`, revision: (n) => `${n} por revisar`,
};
const SIN_PENDIENTES: Record<Categoria, string> = {
  revision: 'Nada pendiente de revisión', faltantes: 'Sin faltantes exigibles', vencidos: 'Sin documentos vencidos', corregir: 'Nada por corregir',
};
const ICONO_TONO: Record<TonoDocumento, LucideIcon> = { revision: Clock3, alerta: CircleAlert, error: CalendarX2, ok: CircleCheck, neutro: CircleDashed };

interface Contexto { detalles: DetallesArchivo; hoy: string; demo: boolean; puedeRevisar: boolean }

/** El flujo de revisión que ya existe para ese folio; null = solo queda abrir el expediente. */
function rutaRevision(f: FilaDocumento, c: Contexto): string | null {
  if (c.demo) return esFolioDocumentalDemo(f.folio) ? `/documentos?vista=revision&folio=${f.folio}` : null;
  return c.puedeRevisar ? '/bandeja' : null;
}

function Estado({ f }: { f: FilaDocumento }) {
  const s = situacionFila(f);
  const Icono = f.estado === 'faltante' && s.tono === 'alerta' ? FileQuestion : ICONO_TONO[s.tono];
  return <span className={`kv-dc-estado kv-dc-estado--${s.tono}`}><Icono size={13} aria-hidden="true" />{s.texto}</span>;
}

function Documento({ f, c, conMotivo }: { f: FilaDocumento; c: Contexto; conMotivo?: boolean }) {
  const detalle = c.detalles.get(claveArchivo(f.folio, f.tipo));
  const recibido = hayArchivoRecibido(f);
  const Icono = recibido ? FileText : FileX2;
  const ruta = rutaRevision(f, c);
  const notas = [!f.obligatorio && 'Condicional', !f.visibleCliente && 'El cliente no lo ve en su lista', !recibido && 'Sin archivo recibido'].filter(Boolean).join(' · ');
  const versiones = detalle?.versiones ?? 0;
  const textoVersiones = <><History size={12} aria-hidden="true" />{versiones} versiones</>;
  return <div className="kv-dc-doc">
    <span className={'kv-dc-doc__icono' + (recibido ? '' : ' kv-dc-doc__icono--sin')} aria-hidden="true"><Icono size={16} /></span>
    <div>
      <span className="kv-dc-doc__nombre">{f.requisito}</span>
      {notas && <span className="kv-dc-sub">{notas}</span>}
      {conMotivo && <span className="kv-dc-motivo" title={detalle?.motivo ?? undefined}>{detalle?.motivo ?? 'Motivo no disponible en esta vista'}</span>}
      {versiones > 1 && (ruta ? <Link className="kv-dc-versiones" to={ruta} aria-label={`Ver historial de ${f.requisito}, ${f.folio}`}>{textoVersiones}</Link> : <span className="kv-dc-versiones">{textoVersiones}</span>)}
    </div>
  </div>;
}

function Accion({ f, c }: { f: FilaDocumento; c: Contexto }) {
  const revisable = f.estado === 'en_revision' || f.estado === 'por_corregir';
  const ruta = revisable ? rutaRevision(f, c) : null;
  const texto = !ruta ? 'Abrir' : f.estado === 'en_revision' ? 'Revisar' : 'Ver corrección';
  return <Link className={'kv-dc-accion' + (ruta ? ' kv-dc-accion--principal' : '')} to={ruta ?? f.to} aria-label={`${ruta ? texto : 'Abrir expediente'}: ${f.requisito}, ${f.folio}`}>{texto}<ArrowRight size={14} aria-hidden="true" /></Link>;
}

const Proyecto = ({ f }: { f: FilaDocumento }) => <>
  <span className="kv-dc-proyecto">{f.proyecto}</span>
  <span className="kv-dc-sub"><span className="kv-mono">{f.folio}</span> · {f.cliente}</span>
</>;

const Compuerta = ({ f }: { f: FilaDocumento }) => <>
  <span className="kv-dc-proyecto kv-mono">{f.compuerta}</span>
  <span className="kv-dc-sub">{NOMBRE_CORTO[f.compuerta]}</span>
  {f.futuro && <span className="kv-dc-sub">Etapa futura</span>}
</>;

const Origenes = ({ f }: { f: FilaDocumento }) => <>
  <span className="kv-dc-proyecto">{ETIQUETA_ORIGEN[f.origen]}</span>
  {f.fisico && <span className="kv-dc-sub">{f.estado === 'validado_fisico' ? 'Canal físico' : 'Requiere firma o entrega física'}</span>}
</>;

type Columna = 'documento' | 'proyecto' | 'compuerta' | 'origen' | 'vigencia' | 'vencio' | 'dias' | 'estado' | 'accion';
const TITULO: Record<Columna, string> = {
  documento: 'Documento o requisito', proyecto: 'Proyecto y folio', compuerta: 'Compuerta', origen: 'Origen o canal', vigencia: 'Vigencia',
  vencio: 'Venció el', dias: 'Días vencido', estado: 'Estado', accion: 'Acción',
};
const COLUMNAS: Record<Exclude<VistaDocumentos, 'revision'>, readonly Columna[]> = {
  expediente: ['documento', 'compuerta', 'origen', 'vigencia', 'estado', 'accion'],
  global: ['documento', 'proyecto', 'compuerta', 'origen', 'vigencia', 'estado', 'accion'],
  faltantes: ['documento', 'proyecto', 'compuerta', 'origen', 'estado', 'accion'],
  vencidos: ['documento', 'proyecto', 'compuerta', 'vencio', 'dias', 'estado', 'accion'],
  corregir: ['documento', 'proyecto', 'compuerta', 'origen', 'estado', 'accion'],
};

function Tabla({ filas, vista, c }: { filas: readonly FilaDocumento[]; vista: Exclude<VistaDocumentos, 'revision'>; c: Contexto }) {
  const columnas = COLUMNAS[vista];
  const celda = (col: Columna, f: FilaDocumento) => {
    if (col === 'documento') return <Documento f={f} c={c} conMotivo={vista === 'corregir'} />;
    if (col === 'proyecto') return <Proyecto f={f} />;
    if (col === 'compuerta') return <Compuerta f={f} />;
    if (col === 'origen') return <Origenes f={f} />;
    if (col === 'vigencia') return f.vigencia ? fechaCorta(f.vigencia) : <span className="kv-dc-sub" aria-label="Sin fecha de vigencia">—</span>;
    if (col === 'vencio') return f.vigencia ? fechaCorta(f.vigencia) : 'Fecha no disponible';
    if (col === 'dias') { const d = diasVencido(f.vigencia, c.hoy); return d === null ? '—' : <strong className="kv-dc-dias">{d} {d === 1 ? 'día' : 'días'}</strong>; }
    if (col === 'estado') return <Estado f={f} />;
    return <Accion f={f} c={c} />;
  };
  return <table className="kv-dc-tabla" aria-label="Documentos">
    <thead><tr>{columnas.map((col) => <th scope="col" key={col} className={`kv-dc-c-${col}`}>{TITULO[col]}</th>)}</tr></thead>
    <tbody>{filas.map((f) => <tr key={f.clave}>{columnas.map((col) => <td key={col} className={`kv-dc-c-${col}`} data-etiqueta={TITULO[col]}>{celda(col, f)}</td>)}</tr>)}</tbody>
  </table>;
}

function Bandeja({ filas, c }: { filas: readonly FilaDocumento[]; c: Contexto }) {
  return <ul className="kv-dc-bandeja" aria-label="Documentos pendientes de revisión">{filas.map((f) => {
    const recibido = c.detalles.get(claveArchivo(f.folio, f.tipo))?.recibido;
    return <li key={f.clave}>
      <Documento f={f} c={c} />
      <div><span className="kv-dc-proyecto">{f.cliente}</span><span className="kv-dc-sub kv-mono">{f.folio}</span></div>
      <div><span className="kv-dc-rotulo">Recibido</span>{recibido ? fechaCorta(recibido) : <span className="kv-dc-sub">Fecha no disponible</span>}</div>
      <div><span className="kv-dc-rotulo">Origen</span><Origenes f={f} /></div>
      <div><Estado f={f} /></div>
      <Accion f={f} c={c} />
    </li>;
  })}</ul>;
}

function Expediente({ e, abierto, alternar, filtrando, c }: { e: ResumenExpediente; abierto: boolean; alternar: () => void; filtrando: boolean; c: Contexto }) {
  const pct = e.exigibles ? Math.round((e.cumplidos / e.exigibles) * 100) : null;
  const alertas = (['vencidos', 'corregir', 'faltantes', 'revision'] as const).filter((k) => e.alertas[k] > 0);
  const tono = e.alertas.vencidos ? 'error' : e.alertas.corregir || e.alertas.faltantes ? 'alerta' : 'neutro';
  const id = `exp-${e.proyectoId}`;
  const cuantos = filtrando ? `${e.filas.length} ${e.filas.length === 1 ? 'coincidencia' : 'coincidencias'}` : `${e.total} requisitos`;
  return <li className={abierto ? 'kv-dc-expediente kv-dc-expediente--abierto' : 'kv-dc-expediente'}>
    <article className={`kv-dc-tarjeta kv-dc-tarjeta--${tono}`}>
      <div className="kv-dc-tarjeta__cab">
        <span className="kv-dc-tarjeta__icono" aria-hidden="true"><FolderOpen size={18} /></span>
        <span className="kv-mono">{e.folio}</span>
        <span className="kv-dc-tarjeta__etapa">{e.compuerta ? <><span className="kv-mono">{e.compuerta}</span> {NOMBRE_CORTO[e.compuerta]}</> : 'Concluido'}</span>
      </div>
      <div>
        <h3><Link className="kv-dc-tarjeta__enlace" to={e.to} aria-label={`Abrir expediente ${e.folio}: ${e.proyecto}`}>{e.proyecto}</Link></h3>
        <p className="kv-dc-sub">{e.cliente}</p>
      </div>
      {pct === null
        ? <p className="kv-dc-sub">Sin requisitos exigibles todavía</p>
        : <div className="kv-dc-avance">
          <div className="kv-dc-avance__barra" role="progressbar" aria-label={`Requisitos exigibles cumplidos de ${e.folio}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${e.cumplidos} de ${e.exigibles}`}><i style={{ width: `${pct}%` }} /></div>
          <strong>{pct}%</strong>
          <p>{e.cumplidos} de {e.exigibles} requisitos exigibles cumplidos</p>
        </div>}
      <ul className="kv-dc-alertas" aria-label="Atención requerida">
        {alertas.map((k) => { const { Icono, tono: t } = TARJETA[k]; return <li key={k} className={`kv-dc-estado kv-dc-estado--${t}`}><Icono size={13} aria-hidden="true" />{ALERTA[k](e.alertas[k])}</li>; })}
        {alertas.length === 0 && (pct === 100
          ? <li className="kv-dc-estado kv-dc-estado--ok"><CircleCheck size={13} aria-hidden="true" />Sin pendientes exigibles</li>
          : <li className="kv-dc-estado kv-dc-estado--neutro"><CircleDashed size={13} aria-hidden="true" />Sin alertas</li>)}
      </ul>
      <div className="kv-dc-tarjeta__pie">
        <button type="button" aria-expanded={abierto} aria-controls={abierto ? id : undefined} onClick={alternar}><ChevronDown size={14} aria-hidden="true" />{abierto ? 'Ocultar' : 'Ver'} {cuantos}</button>
        <span className="kv-dc-tarjeta__abrir" aria-hidden="true">Abrir expediente<ArrowRight size={14} /></span>
      </div>
    </article>
    {abierto && <div className="kv-dc-lienzo" id={id}><Tabla filas={e.filas} vista="expediente" c={c} /></div>}
  </li>;
}

function Correspondencia() {
  return <details className="kv-dc-correspondencia">
    <summary>Correspondencia entre el catálogo interno y la lista del cliente</summary>
    <div className="kv-tabla-scroll"><table className="kv-tabla-compacta kv-tabla-texto" aria-label="Correspondencia de catálogos">
      <thead><tr><th scope="col">Requisito interno</th><th scope="col">Compuerta</th><th scope="col">Origen</th><th scope="col">En el portal del cliente</th></tr></thead>
      <tbody>{catalogoRequisitosBase.map((r) => <tr key={r.id}><td>{r.nombre}</td><td>{r.compuerta}</td><td>{ETIQUETA_ORIGEN[origenDocumento(r)]}</td>
        <td>{esVisibleParaCliente(r.tipo) ? 'Uno de sus once requisitos' : REQUISITOS_FUERA_DE_LOS_ONCE[r.tipo] ? `Ve el resultado en ${REQUISITOS_FUERA_DE_LOS_ONCE[r.tipo]}` : 'Solo expediente interno'}</td></tr>)}</tbody>
    </table></div>
  </details>;
}

/** Documentos de todos los proyectos, desde el checklist de cada compuerta. */
export function Documentos() {
  const { items, error, recargar, hoy } = useCartera();
  const { usuario } = useFuenteDatos();
  const demo = esRutaDemo();
  const puedeRevisar = demo || puede(usuario?.rol, 'gestionar_validaciones');
  const { detalles, nota } = useDetallesArchivo(puedeRevisar, items);
  const [pestana] = useFiltroUrl<Pestana>('vista', 'expediente', VISTAS);
  const vista: VistaDocumentos = pestana === 'readycheck' ? 'expediente' : pestana;
  const [folio] = useFiltroUrl('folio', '');
  /** Mesa de revisión: vive aquí (antes en Gestión del portal). En real, la revisión es la Bandeja de recepciones. */
  const mesa = demo && pestana === 'revision' && folio !== '';
  const [q, setQ] = useFiltroUrl('q', '');
  const [compuerta, setCompuerta] = useFiltroUrl('compuerta', 'todas');
  const [origen, setOrigen] = useFiltroUrl('origen', 'todos');
  const [, setParams] = useSearchParams();
  /** El folio pertenece a la pestaña en la que se eligió: no se arrastra a otra. */
  const cambiar = (v: string) => setParams((p) => { const n = new URLSearchParams(p); n.delete('folio'); if (v === 'expediente') n.delete('vista'); else n.set('vista', v); return n; }, { replace: true });
  const abrirMesa = (f: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('vista', 'revision'); if (f) n.set('folio', f); else n.delete('folio'); return n; }, { replace: true });
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const filas = useMemo(() => filasDocumentos(items ?? []), [items]);

  const texto = q.trim().toLowerCase();
  const base = filas.filter((f) => (compuerta === 'todas' || f.compuerta === compuerta) && (origen === 'todos' || (origen === 'fisico' ? f.fisico : f.origen === origen))
    && (texto === '' || `${f.folio} ${f.cliente} ${f.proyecto} ${f.requisito}`.toLowerCase().includes(texto)));
  const visibles = base.filter((f) => enVista(f, vista));
  const expedientes = vista === 'expediente' ? resumenExpedientes(items ?? [], filas, visibles) : [];
  const sinExpediente = (items ?? []).filter((i) => !i.analisis.disponible);
  const consultable = filas.length > 0;
  const filtrando = texto !== '' || compuerta !== 'todas' || origen !== 'todos';
  const categoria = esCategoria(vista) ? vista : null;
  const c: Contexto = { detalles, hoy, demo, puedeRevisar };
  const recibidoDe = (f: FilaDocumento) => detalles.get(claveArchivo(f.folio, f.tipo))?.recibido ?? '';
  const listado = vista === 'revision' ? [...visibles].sort((a, b) => recibidoDe(b).localeCompare(recibidoDe(a))) : visibles;

  /** Quita búsqueda y filtros en una sola actualización de la dirección; la pestaña se conserva. */
  const limpiar = () => setParams((p) => {
    const n = new URLSearchParams(p);
    for (const k of ['q', 'compuerta', 'origen']) n.delete(k);
    return n;
  }, { replace: true });

  const lista = <>
    {error && <ErrorState titulo="No se pudo conectar con los proyectos" detalle={error} onReintentar={recargar} />}
    {!error && !items && <LoadingState etiqueta="Cargando documentos…" />}
    {!error && items && items.length === 0 && <EmptyState titulo="No hay expedientes" descripcion="No hay proyectos con folio KV en la fuente de datos." />}
    {!error && items && items.length > 0 && <>
      {sinExpediente.length > 0 && <p className="kv-dc-nota kv-dc-nota--alerta"><CircleAlert size={15} aria-hidden="true" />{sinExpediente.map((i) => i.proyecto.folio).join(', ')}: la fuente no trae el expediente, no aparecen aquí.</p>}
      {nota && consultable && <p className="kv-dc-nota kv-dc-nota--alerta"><CircleAlert size={15} aria-hidden="true" />{nota}</p>}
      {!consultable
        ? <EmptyState compacto titulo="Información documental no disponible" descripcion={`${sinExpediente.length === items.length ? 'La fuente de datos no trae el expediente de estos proyectos' : 'No hay requisitos documentales publicados para estos expedientes'}, así que no se puede afirmar qué falta ni qué está vencido.`} acciones={<Boton onClick={recargar}>Volver a consultar</Boton>} />
        : <>
            <div className="kv-dc-barra" role="search" aria-label="Filtros de documentos">
              <label className="kv-dc-buscar"><Search size={16} aria-hidden="true" /><span className="kv-dc-oculto">Buscar por folio, cliente o requisito</span>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por folio, cliente o requisito" /></label>
              <label className={'kv-dc-filtro' + (compuerta !== 'todas' ? ' kv-dc-filtro--activo' : '')}><span>Compuerta</span>
                <select value={compuerta} onChange={(e) => setCompuerta(e.target.value)}><option value="todas">Todas</option>{COMPUERTAS.map((g) => <option key={g} value={g}>{g} · {NOMBRE_CORTO[g]}</option>)}</select></label>
              <label className={'kv-dc-filtro' + (origen !== 'todos' ? ' kv-dc-filtro--activo' : '')}><span>Origen</span>
                <select value={origen} onChange={(e) => setOrigen(e.target.value)}><option value="todos">Todos</option>{(Object.keys(ETIQUETA_ORIGEN) as Origen[]).map((o) => <option key={o} value={o}>{ETIQUETA_ORIGEN[o]}</option>)}<option value="fisico">Con firma o entrega física</option></select></label>
              {filtrando && <Boton variante="fantasma" tamano="sm" onClick={limpiar}><X size={14} aria-hidden="true" />Limpiar filtros</Boton>}
            </div>

            <div className="kv-dc-controles">
              <span className="kv-dc-sub" role="status">{visibles.length} {visibles.length === 1 ? 'requisito' : 'requisitos'}{vista === 'expediente' && ` en ${expedientes.length} ${expedientes.length === 1 ? 'expediente' : 'expedientes'}`}</span>
              {vista === 'revision' && demo && <Boton tamano="sm" onClick={() => abrirMesa(FOLIO_DEMO_PREPARACION)}><FileSearch size={14} aria-hidden="true" />Abrir mesa de revisión</Boton>}
              {vista === 'revision' && !demo && puedeRevisar && <Link className="kv-btn kv-btn--secundario kv-btn--sm" to="/bandeja"><FileSearch size={14} aria-hidden="true" />Abrir bandeja de recepciones</Link>}
            </div>

            {visibles.length === 0
              ? filtrando || !categoria
                ? <EmptyState compacto titulo="Sin coincidencias" descripcion="Ningún requisito coincide con la búsqueda y los filtros." acciones={<Boton onClick={limpiar}>Limpiar filtros</Boton>} />
                : <p className="kv-dc-vacio"><CircleCheck size={17} aria-hidden="true" />{SIN_PENDIENTES[categoria]}{sinExpediente.length > 0 ? ' en los expedientes consultables' : ''}.</p>
              : vista === 'expediente'
                ? <ul className="kv-dc-expedientes" aria-label="Expedientes">{expedientes.map((e) => {
                  const abierto = abiertos[e.proyectoId] ?? expedientes.length === 1;
                  return <Expediente key={e.proyectoId} e={e} abierto={abierto} filtrando={filtrando} c={c} alternar={() => setAbiertos((a) => ({ ...a, [e.proyectoId]: !abierto }))} />;
                })}</ul>
                : <ListaPaginada key={`${vista}-${compuerta}-${origen}-${q}`} elementos={listado} etiqueta="Documentos">
                  {(pagina) => <div className="kv-dc-lienzo">{vista === 'revision' ? <Bandeja filas={pagina} c={c} /> : <Tabla filas={pagina} vista={vista} c={c} />}</div>}
                </ListaPaginada>}
        </>}
    </>}
  </>;

  return (
    <div className="kv-dc-pagina">
      <div className="kv-dc">
        <PageHeader titulo="Documentos" meta="Gestiona y supervisa los expedientes de interconexión." />
        <p className="kv-dc-nota"><Info size={15} aria-hidden="true" />La prevalidación digital no sustituye la recepción física, la validación interna ni la aceptación de CFE.</p>
      </div>
      <Tabs etiqueta="Secciones de documentos" activa={pestana} onCambiar={cambiar}
        tabs={PESTANAS.map((p) => { const k = CATEGORIAS.find((x) => x === p.id); return { ...p, extra: k ? <span className={'kv-dc-cuenta kv-dc-cuenta--' + TARJETA[k].tono}>{consultable ? base.filter((f) => enVista(f, k)).length : '—'}</span> : null }; })}>
        {pestana === 'readycheck' ? <div className="kv-dc-ready"><Validaciones /></div>
          : mesa ? <div className="idc-ui kv-dc-mesa">
            <button type="button" className="kv-btn kv-btn--secundario kv-btn--sm" onClick={() => abrirMesa('')}><ArrowLeft size={14} aria-hidden="true" /> Volver a la lista de pendientes</button>
            <RevisionDocumental folio={folio} onFolio={abrirMesa} />
          </div>
            : <div className="kv-dc">{lista}</div>}
      </Tabs>
      <div className="kv-dc">
        {pestana !== 'readycheck' && !mesa && items && items.length > 0 && <Correspondencia />}
        <LecturaInteligente />
      </div>
    </div>
  );
}
