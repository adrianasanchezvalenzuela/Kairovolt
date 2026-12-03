import { useState } from 'react';
import { CircleCheck, Send } from 'lucide-react';
import { enviarEncuesta, type Confirmacion } from '@/hooks/consulta-publica';
import { NOMBRE_CLARIDAD, type Claridad } from '@/domain/solicitudes/metricas';

/** Opinión opcional tras enviar la consulta. No condiciona nada del recorrido. */
export function EncuestaConsulta({ confirmacion }: { confirmacion: Confirmacion }) {
  const [facilidad, setFacilidad] = useState(0);
  const [claridad, setClaridad] = useState<Claridad | null>(null);
  const [comentario, setComentario] = useState('');
  const [estado, setEstado] = useState<'abierta' | 'enviando' | 'enviada' | 'ya_respondida'>('abierta');
  const [error, setError] = useState('');

  if (estado === 'enviada' || estado === 'ya_respondida') return <section className="kv-co-tarjeta kv-co-encuesta" role="status"><p><CircleCheck size={18} aria-hidden="true" /> {estado === 'enviada' ? '¡Gracias por tu opinión!' : 'Ya recibimos tu opinión sobre esta consulta.'}</p></section>;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!facilidad) return;
    setEstado('enviando'); setError('');
    try { setEstado(await enviarEncuesta(confirmacion, { facilidad, claridad, comentario: comentario.trim() })); }
    catch (x) { setError(x instanceof Error ? x.message : 'No pudimos guardar tu opinión.'); setEstado('abierta'); }
  }

  return <form className="kv-co-tarjeta kv-co-encuesta" onSubmit={enviar} aria-label="Encuesta opcional">
    <h2>Tu opinión <span>(opcional)</span></h2>
    <fieldset><legend>¿Qué tan fácil fue realizar tu consulta?</legend>
      <div className="kv-co-escala">{[1, 2, 3, 4, 5].map((n) => <label key={n} data-on={facilidad === n || undefined}><input type="radio" name="facilidad" checked={facilidad === n} onChange={() => setFacilidad(n)} />{n}</label>)}</div>
      <small>1 = muy difícil · 5 = muy fácil</small></fieldset>
    <fieldset><legend>¿La plataforma te ayudó a entender el siguiente paso?</legend>
      <div className="kv-co-escala">{(Object.keys(NOMBRE_CLARIDAD) as Claridad[]).map((c) => <label key={c} data-on={claridad === c || undefined}><input type="radio" name="claridad" checked={claridad === c} onChange={() => setClaridad(c)} />{NOMBRE_CLARIDAD[c]}</label>)}</div></fieldset>
    <label className="kv-co-campo">Comentario <span>(opcional, sin datos personales)</span><textarea rows={2} maxLength={600} value={comentario} onChange={(e) => setComentario(e.target.value)} /></label>
    {error && <p className="kv-co-error" role="alert">{error}</p>}
    <button type="submit" className="kvp-boton kvp-boton--suave" disabled={!facilidad || estado === 'enviando'}><Send size={15} aria-hidden="true" /> {estado === 'enviando' ? 'Enviando…' : 'Enviar opinión'}</button>
  </form>;
}
