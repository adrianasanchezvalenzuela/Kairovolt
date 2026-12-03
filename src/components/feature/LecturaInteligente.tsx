import { ArrowRight, ChevronDown, ScanText } from 'lucide-react';

const FLUJO = ['Carga del documento', 'Extracción automática', 'Confirmación humana', 'Registro de datos', 'Validación con ReadyCheck'];
const PROPUESTAS = [
  'Extracción automática de información de documentos PDF.', 'Reconocimiento de documentos escaneados mediante OCR.',
  'Comparación de los datos extraídos entre documentos.', 'Detección asistida de inconsistencias.',
  'Sugerencias de corrección.', 'Revisión y confirmación humana antes de registrar cualquier dato.',
];
const BENEFICIOS = [
  'Reducción del tiempo de captura manual.', 'Disminución de errores de transcripción.', 'Identificación de datos técnicos y administrativos.',
  'Alimentación automática del motor ReadyCheck, previa confirmación humana.',
];

/** Tarjeta solo informativa: la lectura automática de documentos NO está implementada. */
export function LecturaInteligente() {
  return <details className="kv-li">
    <summary>
      <span className="kv-li__icono" aria-hidden="true"><ScanText size={19} /></span>
      <span className="kv-li__titulo"><strong>Evolución de ReadyCheck</strong><small>Lectura inteligente de documentos: menos captura manual.</small></span>
      <span className="kv-li__etiqueta">Trabajo futuro</span>
      <span className="kv-li__accion">Conocer propuesta<ChevronDown size={15} aria-hidden="true" /></span>
    </summary>
    <div className="kv-li__cuerpo">
      <p>Como parte de la evolución tecnológica de KairóVolt, se contempla incorporar herramientas de lectura de PDF, reconocimiento óptico de caracteres (OCR) y extracción inteligente de información para identificar automáticamente los datos técnicos y administrativos contenidos en los documentos del expediente.</p>
      <ol className="kv-li__flujo" aria-label="Flujo propuesto">{FLUJO.map((paso, i) => <li key={paso}>
        <span>{paso}</span>{i < FLUJO.length - 1 && <ArrowRight size={15} aria-hidden="true" />}
      </li>)}</ol>
      <div>
        <h3>Capacidades propuestas (no disponibles hoy)</h3>
        <ul>{PROPUESTAS.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
      <div>
        <h3>Beneficios esperados</h3>
        <ul>{BENEFICIOS.map((b) => <li key={b}>{b}</li>)}</ul>
      </div>
      <p>La extracción podría realizarse mediante lectura convencional de PDF, OCR local o inteligencia artificial, sin depender obligatoriamente de servicios de pago.</p>
      <p className="kv-li__aviso">Esta funcionalidad es una propuesta de trabajo futuro. Su implementación estará sujeta a la evaluación de costos operativos, precisión y protección de información confidencial.</p>
    </div>
  </details>;
}
