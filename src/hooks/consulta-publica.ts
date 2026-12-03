/**
 * Formulario público de consulta: sesión anónima, eventos del recorrido, envío y encuesta. Los eventos no llevan datos
 * personales. En demostración todo queda en el navegador; en modo real va al backend y un fallo se informa como fallo.
 */
import { accionesSolicitudDemo } from '@/demo/solicitudes-demo';
import { esRutaDemo } from '@/demo/modo';
import type { Encuesta, TipoEvento } from '@/domain/solicitudes/metricas';
import type { DatosConsulta } from '@/domain/solicitudes/solicitud';

const llave = (nombre: string) => `kairovolt:${esRutaDemo() ? 'demo-' : ''}consulta-${nombre}`;
const CABECERAS = { 'content-type': 'application/json', 'x-requested-with': 'kairovolt' };

function leer<T>(k: string): T | null { try { return JSON.parse(window.sessionStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } }
function escribir(k: string, v: unknown) { try { window.sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }

const aleatorio = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Identificador aleatorio del recorrido: se conserva al recargar y se renueva después de enviar. */
export function sesionFormulario(): string {
  const previa = leer<string>(llave('sesion'));
  if (previa) return previa;
  const nueva = aleatorio();
  escribir(llave('sesion'), nueva);
  return nueva;
}
const cerrarSesionFormulario = () => { try { window.sessionStorage.removeItem(llave('sesion')); } catch { /* sin almacenamiento */ } };

const medidos = new Set<string>();

/** Medición best-effort: nunca interrumpe al visitante. Cada evento se envía una sola vez por recorrido. */
export function registrarEventoFormulario(tipo: Extract<TipoEvento, 'visita' | 'inicio' | 'paso'>, paso: number | null = null): void {
  const sesion = sesionFormulario();
  const llaveEvento = `${sesion}|${tipo}|${paso}`;
  if (medidos.has(llaveEvento)) return;
  medidos.add(llaveEvento);
  if (esRutaDemo()) { accionesSolicitudDemo.evento(sesion, tipo, paso); return; }
  void fetch('/api/consultas/eventos', { method: 'POST', headers: CABECERAS, keepalive: true, body: JSON.stringify({ sesion, tipo, ...(paso !== null && { paso }) }) })
    .then((r) => r.text()).catch(() => {}); // se consume la respuesta para no dejar la conexión abierta
}

/** Confirmación del último envío. El código solo sirve para responder la encuesta. */
export interface Confirmacion { referencia: string; codigo: string | null }
export const ultimaConfirmacion = (): Confirmacion | null => leer<Confirmacion>(llave('enviada'));

/** El envío en demostración lo hace `consulta-demo`; aquí solo se cierra el recorrido medido. */
export function cerrarEnvioDemo(): void {
  accionesSolicitudDemo.evento(sesionFormulario(), 'envio');
  cerrarSesionFormulario();
}

export async function enviarConsultaReal(datos: DatosConsulta): Promise<Confirmacion> {
  const noRegistrada = 'No pudimos registrar tu consulta en este momento: no se envió. Tus respuestas siguen aquí para intentarlo de nuevo.';
  const r = await fetch('/api/consultas', { method: 'POST', headers: CABECERAS, body: JSON.stringify({ ...datos, sesion: sesionFormulario() }) }).catch(() => null);
  if (r?.status === 429) throw new Error('Recibimos demasiados envíos en poco tiempo. Espera unos minutos e inténtalo de nuevo.');
  if (r?.status === 422) throw new Error('Revisa tus datos: alguno no tiene un formato válido.');
  const cuerpo = r?.ok ? await r.json().catch(() => null) as { referencia?: string; codigo?: string } | null : null;
  if (!cuerpo?.referencia) throw new Error(noRegistrada);
  const confirmacion = { referencia: cuerpo.referencia, codigo: cuerpo.codigo ?? null };
  escribir(llave('enviada'), confirmacion);
  cerrarSesionFormulario();
  return confirmacion;
}

export type RespuestaEncuesta = Pick<Encuesta, 'facilidad' | 'claridad' | 'comentario'>;

export async function enviarEncuesta(c: Confirmacion, e: RespuestaEncuesta): Promise<'enviada' | 'ya_respondida'> {
  if (esRutaDemo()) return accionesSolicitudDemo.encuesta({ referencia: c.referencia, ...e }) ? 'enviada' : 'ya_respondida';
  const r = await fetch(`/api/consultas/${encodeURIComponent(c.referencia)}/encuesta`, { method: 'POST', headers: CABECERAS, body: JSON.stringify({ ...e, codigo: c.codigo }) }).catch(() => null);
  if (r?.status === 409) return 'ya_respondida';
  if (!r?.ok) throw new Error('No pudimos guardar tu opinión. Puedes intentarlo de nuevo.');
  return 'enviada';
}
