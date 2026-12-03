import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info } from 'lucide-react';
import { fechaTecnica, NOMBRE_HITO, type FilaActividad } from '@/application/cronograma-vista';
import { Dialogo } from '@/components/ui/Dialogo';
import { NOMBRE_COMPUERTA } from '@/domain/compuertas/compuerta';
import { EstadoDeActividad } from './ActividadComun';

const Dato = ({ t, children }: { t: string; children: ReactNode }) => <div><dt>{t}</dt><dd>{children}</dd></div>;
const Falta = ({ children = 'Sin registrar' }: { children?: string }) => <span className="kv-cr-suave">{children}</span>;
const Fecha = ({ f }: { f: string | null }) => (f ? <span className="kv-cr-fecha">{fechaTecnica(f)}</span> : <Falta />);

/** Panel lateral de solo lectura. Las fechas y responsables se modifican en la fuente operativa, no aquí. */
export function DetalleActividad({ fila, demo, onCerrar }: { fila: FilaActividad; demo: boolean; onCerrar: () => void }) {
  const { actividad: a, estado, diasRetraso } = fila.evaluada;
  const ruta = (tab: string) => `/proyectos/${encodeURIComponent(fila.proyectoId)}?tab=${tab}`;
  return <Dialogo abierto posicion="derecha" className="kv-cr-detalle" titulo={a.nombre} onCerrar={onCerrar}>
    <p className="kv-cr-detalle__meta"><EstadoDeActividad estado={estado} />{diasRetraso > 0 && <span className="kv-cr-dias">{diasRetraso} {diasRetraso === 1 ? 'día' : 'días'} de retraso</span>}</p>
    <dl className="kv-cr-datos">
      <Dato t="Proyecto"><span className="kv-cr-folio">{fila.folio}</span> {fila.proyecto}</Dato>
      <Dato t="Compuerta">{a.compuerta} · {NOMBRE_COMPUERTA[a.compuerta]}</Dato>
      <Dato t="Responsable">{a.responsable ?? <Falta>Sin asignar</Falta>}</Dato>
      <Dato t="Inicio planeado"><Fecha f={a.inicioPlan} /></Dato>
      <Dato t="Terminación planeada"><Fecha f={a.finPlan} /></Dato>
      <Dato t="Inicio real"><Falta /></Dato>
      <Dato t="Terminación real"><Fecha f={a.finReal} /></Dato>
      <Dato t="Retraso">{diasRetraso > 0 ? <span className="kv-cr-dias">{diasRetraso} d {estado === 'completada' ? '(al terminar)' : '(a hoy)'}</span> : 'Sin retraso'}</Dato>
      <Dato t="Hito">{fila.hito ? `${NOMBRE_HITO[fila.hito]} · ${a.finReal ? 'completado' : 'pendiente'}` : <Falta />}</Dato>
      <Dato t="Dependencias"><Falta /></Dato>
    </dl>
    <p className="kv-cr-aviso"><Info size={14} aria-hidden="true" />{demo ? 'Actividad ficticia de demostración.' : 'Zoho Projects es la fuente operativa: las fechas y responsables se modifican ahí.'} La fuente no registra inicio real ni dependencias.</p>
    <div className="kv-cr-acciones">
      <Link className="kv-btn kv-btn--primario kv-btn--sm" to={ruta('cronograma')}>Cronograma del proyecto <ArrowRight size={14} aria-hidden="true" /></Link>
      <Link className="kv-btn kv-btn--secundario kv-btn--sm" to={ruta('resumen')}>Resumen del proyecto</Link>
    </div>
  </Dialogo>;
}
