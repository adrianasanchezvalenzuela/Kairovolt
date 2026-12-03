/** Analítica de captación. Todas las cifras salen de registros; sin base suficiente se dice, no se inventa. */
import { useState, type ReactNode } from 'react';
import { Gauge, Handshake, Inbox, Smile, Timer, TimerReset } from 'lucide-react';
import { textoHoras, textoPct, type Metricas, type Valor } from '@/domain/solicitudes/metricas';
import type { EstadoComercial } from '@/domain/solicitudes/solicitud';

const SIN_DATOS = 'Sin datos suficientes';

function Panel({ titulo, nota, children, tabla, ancho }: { titulo: string; nota?: string; children: ReactNode; tabla?: [string, string][]; ancho?: boolean }) {
  return <section className={`kv-so-panel${ancho ? ' kv-so-panel--ancho' : ''}`}>
    <h2>{titulo}</h2>
    {nota && <p className="kv-so-ayuda">{nota}</p>}
    {children}
    {tabla && tabla.length > 0 && <details className="kv-so-tabla"><summary>Ver datos</summary><table><tbody>{tabla.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table></details>}
  </section>;
}

const Vacio = () => <p className="kv-so-sindatos">{SIN_DATOS}</p>;

/** Barras horizontales de una sola serie. Al pasar el cursor o enfocar se muestra el detalle. */
function Barras({ datos, detalle, onElegir }: { datos: readonly Valor[]; detalle: (v: Valor) => string; onElegir?: (clave: string) => void }) {
  const max = Math.max(1, ...datos.map((d) => d.valor ?? 0));
  return <ul className="kv-so-barras">{datos.map((d) => {
    const contenido = <><span className="kv-so-barras__etiqueta">{d.etiqueta}</span>
      <span className="kv-so-barras__pista"><span style={{ width: `${((d.valor ?? 0) / max) * 100}%` }} data-cero={!d.valor || undefined} /></span>
      <strong>{d.valor ?? '—'}</strong><span className="kv-so-globo" role="tooltip">{detalle(d)}</span></>;
    return <li key={d.etiqueta}>{onElegir && d.clave
      ? <button type="button" onClick={() => onElegir(d.clave!)} aria-label={`${detalle(d)}. Ver en la bandeja`}>{contenido}</button>
      : <div tabIndex={0} aria-label={detalle(d)}>{contenido}</div>}</li>;
  })}</ul>;
}

/** Columnas por periodo. */
function Columnas({ datos }: { datos: readonly Valor[] }) {
  const [activa, setActiva] = useState<number | null>(null);
  const max = Math.max(1, ...datos.map((d) => d.valor ?? 0));
  const cada = Math.max(1, Math.ceil(datos.length / 6));
  const d = activa === null ? null : datos[activa];
  return <div className="kv-so-columnas">
    <p className="kv-so-columnas__lectura" aria-live="polite">{d ? <><strong>{d.valor}</strong> {d.valor === 1 ? 'solicitud' : 'solicitudes'} · {d.etiqueta}</> : `Máximo en una columna: ${max}. Pasa el cursor para ver cada una.`}</p>
    <ul onMouseLeave={() => setActiva(null)}>{datos.map((v, i) => <li key={v.clave ?? v.etiqueta}>
      <button type="button" aria-label={`${v.etiqueta}: ${v.valor}`} data-activa={i === activa || undefined} onMouseEnter={() => setActiva(i)} onFocus={() => setActiva(i)} onClick={() => setActiva(i)}>
        <span style={{ height: `${((v.valor ?? 0) / max) * 100}%` }} data-cero={!v.valor || undefined} /></button>
    </li>)}</ul>
    <div className="kv-so-columnas__eje" aria-hidden="true">{datos.filter((_, i) => i % cada === 0).map((v) => <span key={v.clave ?? v.etiqueta}>{v.etiqueta}</span>)}</div>
  </div>;
}

const suma = (v: readonly Valor[]) => v.reduce((a, x) => a + (x.valor ?? 0), 0);
const comoTabla = (v: readonly Valor[]): [string, string][] => v.map((x) => [x.etiqueta, x.valor === null ? SIN_DATOS : String(x.valor)]);

export function Analitica({ m, onVerEstado }: { m: Metricas; onVerEstado: (e: EstadoComercial) => void }) {
  const cifras: [string, string, string, typeof Inbox][] = [
    ['Consultas recibidas', String(m.recibidas), 'en el periodo', Inbox],
    ['Finalización del formulario', textoPct(m.finalizacion.pct), m.finalizacion.pct === null ? 'sin inicios registrados' : `${m.finalizacion.completados} de ${m.finalizacion.iniciados} iniciados`, Gauge],
    ['Conversión comercial', textoPct(m.conversion), m.conversion === null ? 'sin solicitudes' : `${m.convertidas} de ${m.recibidas} solicitudes`, Handshake],
    ['Primera respuesta', textoHoras(m.respuesta.horas), m.respuesta.horas === null ? 'sin contactos registrados' : `promedio de ${m.respuesta.atendidas} con contacto`, Timer],
    ['Pendientes de atención', String(m.pendientes), 'nuevas o en evaluación', TimerReset],
    ['Satisfacción', m.satisfaccion.promedio === null ? SIN_DATOS : `${m.satisfaccion.promedio.toFixed(1)} / 5`, m.satisfaccion.respuestas === 0 ? 'sin respuestas a la encuesta' : `${m.satisfaccion.respuestas} respuestas`, Smile],
  ];
  const base = m.embudo[0]?.valor ?? null;
  const hayAbandono = m.abandono.some((a) => a.llegaron > 0);
  return <div className="kv-so-analitica">
    <ul className="kv-so-cifras">{cifras.map(([t, v, n, I]) => <li key={t}><span><I size={15} aria-hidden="true" />{t}</span><strong className={v === SIN_DATOS ? 'kv-so-cifras__vacia' : undefined}>{v}</strong><small>{n}</small></li>)}</ul>
    <div className="kv-so-paneles">
      <Panel titulo="Embudo de captación" nota="Las tres primeras etapas cuentan sesiones del formulario; las dos últimas, solicitudes." tabla={comoTabla(m.embudo)}>
        {m.embudo.every((e) => !e.valor) ? <Vacio /> : <Barras datos={m.embudo} detalle={(v) => v.valor === null ? `${v.etiqueta}: sin datos suficientes` : `${v.etiqueta}: ${v.valor}${base ? ` (${Math.round((v.valor / base) * 100)}% de las visitas)` : ''}`} />}
      </Panel>
      <Panel titulo="Solicitudes por periodo" tabla={comoTabla(m.serie)}>
        {m.serie.length === 0 ? <Vacio /> : <Columnas datos={m.serie} />}
      </Panel>
      <Panel titulo="Motivo de consulta" tabla={comoTabla(m.motivos)}>
        {suma(m.motivos) === 0 ? <Vacio /> : <Barras datos={m.motivos} detalle={(v) => `${v.etiqueta}: ${v.valor} de ${m.recibidas}`} />}
      </Panel>
      <Panel titulo="Abandono por paso" nota="De quienes llegan a cada paso, cuántos no lo completan." tabla={m.abandono.map((a) => [a.paso, a.llegaron ? `${a.abandonaron} de ${a.llegaron}` : SIN_DATOS])}>
        {!hayAbandono ? <Vacio /> : <Barras datos={m.abandono.map((a) => ({ etiqueta: a.paso, valor: a.llegaron ? a.abandonaron : null }))}
          detalle={(v) => { const a = m.abandono.find((x) => x.paso === v.etiqueta)!; return a.llegaron ? `${a.paso}: ${a.abandonaron} de ${a.llegaron} abandonan (${a.pct}%)` : `${a.paso}: sin datos suficientes`; }} />}
      </Panel>
      <Panel titulo="Estado comercial" nota="Elige un estado para verlo en la bandeja." tabla={comoTabla(m.estados)}>
        {m.recibidas === 0 ? <Vacio /> : <Barras datos={m.estados} detalle={(v) => `${v.etiqueta}: ${v.valor} de ${m.recibidas}`} onElegir={(c) => onVerEstado(c as EstadoComercial)} />}
      </Panel>
      <Panel titulo="Tiempo hasta el primer contacto" nota={m.recibidas ? `${m.respuesta.sinContacto} sin contacto registrado.` : undefined} tabla={comoTabla(m.respuesta.tramos)}>
        {m.respuesta.atendidas === 0 ? <Vacio /> : <Barras datos={m.respuesta.tramos} detalle={(v) => `${v.etiqueta}: ${v.valor} de ${m.respuesta.atendidas}`} />}
      </Panel>
      <Panel titulo="Experiencia al consultar" nota="Encuesta opcional después de enviar el formulario." ancho>
        {m.satisfaccion.respuestas === 0 ? <Vacio /> : <div className="kv-so-experiencia">
          <div><h3>Facilidad (1 = difícil, 5 = muy fácil)</h3><Barras datos={m.satisfaccion.escala} detalle={(v) => `Calificación ${v.etiqueta}: ${v.valor} de ${m.satisfaccion.respuestas}`} /></div>
          <div><h3>¿Ayudó a entender el siguiente paso?</h3><Barras datos={m.satisfaccion.claridad} detalle={(v) => `${v.etiqueta}: ${v.valor}`} /></div>
          <div><h3>Comentarios recientes</h3>{m.satisfaccion.comentarios.length === 0 ? <p className="kv-so-ayuda">Sin comentarios.</p> : <ul className="kv-so-comentarios">{m.satisfaccion.comentarios.map((c, i) => <li key={i}>«{c}»</li>)}</ul>}</div>
        </div>}
      </Panel>
    </div>
  </div>;
}
