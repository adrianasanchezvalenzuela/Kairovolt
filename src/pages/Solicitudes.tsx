import { CircleCheck, FileText, FlaskConical, RefreshCw, TriangleAlert } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { PageHeader } from '@/components/ui/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { periodoDe, PERIODOS, type ClavePeriodo } from '@/application/solicitudes-vista';
import { calcularMetricas, PENDIENTES } from '@/domain/solicitudes/metricas';
import { Analitica } from '@/features/solicitudes/Analitica';
import { Bandeja } from '@/features/solicitudes/Bandeja';
import { DetalleSolicitud } from '@/features/solicitudes/Detalle';
import { Reportes } from '@/features/solicitudes/Reportes';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { useSolicitudes, type DatosSolicitudes } from '@/hooks/useSolicitudes';
import { useSearchParams } from 'react-router-dom';
import '@/styles/solicitudes.css';

const PESTANAS = ['bandeja', 'analitica', 'reportes'] as const;
const CLAVES = Object.keys(PERIODOS) as ClavePeriodo[];

function Conexion({ d }: { d: DatosSolicitudes }) {
  if (d.persistencia === 'demo') return <p className="kv-so-conexion"><FlaskConical size={14} aria-hidden="true" />Demostración: solicitudes y métricas ficticias. No se escribe en Zoho ni Supabase y no se envían correos.</p>;
  return <p className="kv-so-conexion">
    {d.persistencia === 'supabase' ? <><CircleCheck size={14} aria-hidden="true" />Recepción: base de datos consultada correctamente.</> : <><TriangleAlert size={14} aria-hidden="true" />Almacenamiento temporal en memoria: se pierde al reiniciar el servidor.</>}
    <span>Zoho CRM: {d.zoho.vincular ? 'configurado; cada trato se verifica al vincularlo.' : 'no configurado.'}</span>
  </p>;
}

export function Solicitudes() {
  const fuente = useSolicitudes();
  const { usuario } = useFuenteDatos();
  const [pestana] = useFiltroUrl<(typeof PESTANAS)[number]>('tab', 'bandeja', PESTANAS);
  const [clave, setClave] = useFiltroUrl<ClavePeriodo>('periodo', 'todo', CLAVES);
  const [desde, setDesde] = useFiltroUrl('desde', '');
  const [hasta, setHasta] = useFiltroUrl('hasta', '');
  const [ref, setRef] = useFiltroUrl('ref', '');
  const [, setParams] = useSearchParams();
  const periodo = periodoDe(clave, new Date().toISOString(), desde, hasta);
  const d = fuente.datos;
  const m = d ? calcularMetricas(d.solicitudes, d.eventos, d.encuestas, periodo) : null;
  const abierta = d?.solicitudes.find((s) => s.referencia === ref);
  const porAtender = d?.solicitudes.filter((s) => PENDIENTES.includes(s.estado)).length ?? 0;
  // Cambiar de pestaña (y opcionalmente de estado) en una sola escritura de la dirección.
  const ir = (tab: string, estado?: string) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (tab === 'bandeja') n.delete('tab'); else n.set('tab', tab);
    if (estado !== undefined) { n.set('estado', estado); ['q', 'motivo', 'inmueble', 'responsable'].forEach((k) => n.delete(k)); }
    return n;
  }, { replace: true });

  return <div className="kv-so">
    <PageHeader titulo="Solicitudes comerciales" meta="Gestiona las oportunidades que llegan desde KairóVolt." acciones={<>
      <label className="kv-so-filtro kv-so-periodo"><span>{pestana === 'bandeja' ? 'Fecha de recepción' : 'Periodo'}</span><select value={clave} onChange={(e) => setClave(e.target.value as ClavePeriodo)}>{CLAVES.map((k) => <option key={k} value={k}>{PERIODOS[k]}</option>)}</select></label>
      {clave === 'rango' && <><label className="kv-so-filtro"><span>Desde</span><input type="date" value={desde} max={hasta || periodo.hasta} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="kv-so-filtro"><span>Hasta</span><input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} /></label></>}
      <Boton onClick={() => ir('reportes')} disabled={!d}><FileText size={15} aria-hidden="true" /> Generar reporte</Boton>
    </>} />

    {fuente.fallo ? <section className="kv-so-fallo" role="alert"><TriangleAlert size={22} aria-hidden="true" /><div><h2>{fuente.fallo.titulo}</h2><p>{fuente.fallo.detalle}</p><p className="kv-so-ayuda">No se muestran datos de ejemplo en el modo real.</p></div>
      <Boton variante="secundario" onClick={fuente.recargar} cargando={fuente.cargando}><RefreshCw size={14} aria-hidden="true" /> Reintentar</Boton></section>
      : !d || !m ? <p className="kv-so-vacio" role="status">Consultando solicitudes…</p>
        : <>
          <Conexion d={d} />
          <Tabs etiqueta="Secciones de solicitudes comerciales" activa={pestana} onCambiar={(t) => ir(t)}
            tabs={[{ id: 'bandeja', etiqueta: 'Bandeja de solicitudes', extra: porAtender > 0 ? <span className="kv-cuenta">{porAtender}</span> : undefined }, { id: 'analitica', etiqueta: 'Analítica' }, { id: 'reportes', etiqueta: 'Reportes' }]}>
            {pestana === 'bandeja' && <Bandeja solicitudes={d.solicitudes} periodo={periodo} onAbrir={setRef} />}
            {pestana === 'analitica' && <Analitica m={m} onVerEstado={(e) => ir('bandeja', e)} />}
            {pestana === 'reportes' && <Reportes m={m} solicitudes={d.solicitudes} periodo={periodo} demo={fuente.demo} />}
          </Tabs>
          {abierta && <DetalleSolicitud key={abierta.referencia} solicitud={abierta} todas={d.solicitudes} fuente={fuente} usuario={usuario?.nombre ?? null} onCerrar={() => setRef('')} />}
        </>}
  </div>;
}
