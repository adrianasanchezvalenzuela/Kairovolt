import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { enVista, ETIQUETA_ESTADO_FILA, ETIQUETA_ORIGEN, filasDocumentos, origenDocumento, type FilaDocumento, type Origen, type VistaDocumentos } from '@/application/panel';
import { catalogoRequisitosBase } from '@/data/catalogo-requisitos.mock';
import { esVisibleParaCliente, REQUISITOS_FUERA_DE_LOS_ONCE } from '@/domain/checklist/correspondencia-portal';
import { useCartera } from '@/hooks/useExpediente';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmentos } from '@/components/ui/Segmentos';
import { StatusBadge } from '@/components/ui/StatusBadge';

const VISTAS: readonly { id: VistaDocumentos; texto: string }[] = [
  { id: 'expediente', texto: 'Por expediente' }, { id: 'global', texto: 'Global' }, { id: 'revision', texto: 'Pendientes de revisión' },
  { id: 'faltantes', texto: 'Faltantes' }, { id: 'vencidos', texto: 'Vencidos' }, { id: 'corregir', texto: 'Por corregir' },
];

function Tabla({ filas, conProyecto }: { filas: readonly FilaDocumento[]; conProyecto: boolean }) {
  return (
    <div className="kv-tabla-scroll">
      <table className="kv-tabla-compacta kv-tabla-texto" aria-label="Documentos">
        <thead><tr>{conProyecto && <th scope="col">Expediente</th>}<th scope="col">Requisito</th><th scope="col">Compuerta</th><th scope="col">Origen</th><th scope="col">Estado</th><th scope="col"><span className="kv-solo-lectores">Abrir</span></th></tr></thead>
        <tbody>{filas.map((f) => {
          const e = ETIQUETA_ESTADO_FILA[f.estado];
          return (
            <tr key={f.clave}>
              {conProyecto && <td className="kv-nowrap"><Link to={f.to} className="kv-mono">{f.folio}</Link><span className="kv-doc__detalle">{f.cliente}</span></td>}
              <td>{f.requisito}
                <span className="kv-doc__detalle">{[!f.obligatorio && 'Condicional', f.fisico && 'Requiere firma o entrega física', f.vigencia && `Vigencia ${f.vigencia}`, !f.visibleCliente && 'El cliente no lo ve en su lista'].filter(Boolean).join(' · ')}</span></td>
              <td>{f.compuerta}{f.futuro && <span className="kv-doc__detalle">Etapa futura</span>}</td>
              <td>{ETIQUETA_ORIGEN[f.origen]}</td>
              <td><StatusBadge tono={f.futuro && f.estado === 'faltante' ? 'neutro' : e.tono} variante="suave">{f.futuro && f.estado === 'faltante' ? 'Aún no se exige' : e.texto}</StatusBadge></td>
              <td className="kv-nowrap"><Link to={f.to}>Abrir</Link></td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

/** Documentos de todos los proyectos, desde el checklist de cada compuerta. */
export function Documentos() {
  const { items, error, recargar } = useCartera();
  const [vista, setVista] = useFiltroUrl<VistaDocumentos>('vista', 'expediente', VISTAS.map((v) => v.id));
  const [q, setQ] = useFiltroUrl('q', '');
  const [compuerta, setCompuerta] = useFiltroUrl('compuerta', 'todas');
  const [origen, setOrigen] = useFiltroUrl('origen', 'todos');
  const filas = useMemo(() => filasDocumentos(items ?? []), [items]);

  if (error) return <ErrorState titulo="No se pudieron cargar los proyectos" detalle={error} onReintentar={recargar} />;
  if (!items) return <LoadingState etiqueta="Cargando documentos…" />;

  const texto = q.trim().toLowerCase();
  const base = filas.filter((f) => (compuerta === 'todas' || f.compuerta === compuerta) && (origen === 'todos' || (origen === 'fisico' ? f.fisico : f.origen === origen))
    && (texto === '' || `${f.folio} ${f.cliente} ${f.proyecto} ${f.requisito}`.toLowerCase().includes(texto)));
  const visibles = base.filter((f) => enVista(f, vista));
  const expedientes = [...new Set(visibles.map((f) => f.proyectoId))].map((id) => visibles.filter((f) => f.proyectoId === id));
  const sinExpediente = items.filter((i) => !i.analisis.disponible);

  return (
    <>
      <PageHeader titulo="Documentos" meta="Estado documental de todos los proyectos, según el checklist de cada compuerta." />
      <p className="kv-aviso-fijo">Un archivo <strong>prevalidado en digital</strong> no equivale a la <strong>recepción física</strong> ni a la <strong>aceptación de CFE</strong>.</p>
      {sinExpediente.length > 0 && <p className="kv-demo">{sinExpediente.map((i) => i.proyecto.folio).join(', ')}: la fuente no trae el expediente, no aparecen aquí.</p>}
      <Segmentos etiqueta="Vista de documentos" activa={vista} onCambiar={setVista} opciones={VISTAS.map((v) => ({ ...v, ...(v.id !== 'expediente' && v.id !== 'global' && { cuenta: base.filter((f) => enVista(f, v.id)).length }) }))} />
      <div className="kv-filtros">
        <div className="kv-campo"><label htmlFor="d-q">Buscar</label><input id="d-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Folio, cliente o requisito" /></div>
        <div className="kv-campo"><label htmlFor="d-c">Compuerta</label><select id="d-c" value={compuerta} onChange={(e) => setCompuerta(e.target.value)}><option value="todas">Todas</option>{['G0', 'G1', 'G2', 'G3'].map((g) => <option key={g} value={g}>{g}</option>)}</select></div>
        <div className="kv-campo"><label htmlFor="d-o">Origen</label><select id="d-o" value={origen} onChange={(e) => setOrigen(e.target.value)}><option value="todos">Todos</option>{(Object.keys(ETIQUETA_ORIGEN) as Origen[]).map((o) => <option key={o} value={o}>{ETIQUETA_ORIGEN[o]}</option>)}<option value="fisico">Con firma o entrega física</option></select></div>
        <span className="kv-suave" role="status">{visibles.length} requisito(s)</span>
      </div>
      {visibles.length === 0
        ? <EmptyState compacto icono="✓" titulo="Nada pendiente" descripcion="No hay documentos con este filtro." />
        : vista === 'expediente'
          ? expedientes.map((grupo) => {
            const f = grupo[0]!;
            const exigidos = grupo.filter((x) => x.obligatorio && !x.futuro);
            const listos = exigidos.filter((x) => ['recibido', 'prevalidado', 'validado_fisico'].includes(x.estado)).length;
            return (
              <details className="kv-grupo" key={f.proyectoId} open={expedientes.length === 1}>
                <summary><span className="kv-mono">{f.folio}</span><span>{f.cliente}</span><span className="kv-suave">{exigidos.length ? `${listos}/${exigidos.length} exigibles hoy` : 'Sin exigibles con este filtro'}</span><Link to={f.to}>Abrir expediente</Link></summary>
                <div className="kv-grupo__cuerpo"><Tabla filas={grupo} conProyecto={false} /></div>
              </details>
            );
          })
          : <ListaPaginada key={`${vista}-${compuerta}-${origen}-${q}`} elementos={visibles} etiqueta="Documentos">{(pagina) => <Tabla filas={pagina} conProyecto />}</ListaPaginada>}

      <details className="kv-grupo" style={{ marginTop: 20 }}>
        <summary>Correspondencia entre el catálogo interno y la lista del cliente</summary>
        <div className="kv-grupo__cuerpo">
          <div className="kv-tabla-scroll"><table className="kv-tabla-compacta kv-tabla-texto" aria-label="Correspondencia de catálogos">
            <thead><tr><th scope="col">Requisito interno</th><th scope="col">Compuerta</th><th scope="col">Origen</th><th scope="col">En el portal del cliente</th></tr></thead>
            <tbody>{catalogoRequisitosBase.map((r) => <tr key={r.id}><td>{r.nombre}</td><td>{r.compuerta}</td><td>{ETIQUETA_ORIGEN[origenDocumento(r)]}</td>
              <td>{esVisibleParaCliente(r.tipo) ? 'Uno de sus once requisitos' : REQUISITOS_FUERA_DE_LOS_ONCE[r.tipo] ? `Ve el resultado en ${REQUISITOS_FUERA_DE_LOS_ONCE[r.tipo]}` : 'Solo expediente interno'}</td></tr>)}</tbody>
          </table></div>
        </div>
      </details>
    </>
  );
}
