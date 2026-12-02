import { useState } from 'react';
import { Inbox } from 'lucide-react';
import { accionesConsulta, TEXTO_ESTADO, URL_ADJUNTO, useConsultas, type ConsultaPreliminar, type EstadoConsulta } from '@/demo/consulta-demo';
import { Estado, SectionTitle } from './comun';

const PASOS: readonly { estado: EstadoConsulta; texto: string }[] = [
  { estado: 'en_revision', texto: 'Iniciar revisión' }, { estado: 'info_solicitada', texto: 'Pedir información' }, { estado: 'asesoria_programada', texto: 'Confirmar asesoría' },
  { estado: 'propuesta_en_preparacion', texto: 'Preparar propuesta' }, { estado: 'proyecto_formalizado', texto: 'Formalizar' }, { estado: 'cerrada', texto: 'Cerrar' },
];

/** Consultas de proyectos nuevos enviadas desde el portal público. No generan folio ni registro en Zoho. */
export function Consultas() {
  const { consultas } = useConsultas();
  const lista = Object.values(consultas).sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud));
  const [id, setId] = useState('');
  const c: ConsultaPreliminar | undefined = consultas[id] ?? lista[0];
  const [texto, setTexto] = useState('');

  return <section className="idc-ui__panel">
    <SectionTitle icon={<Inbox size={18} />} title="Consultas de proyectos nuevos" subtitle="Lo que envía el formulario público y lo que IDC le responde (simulado)." />
    <div className="idc-ui__table-wrap"><table>
      <thead><tr><th>Referencia</th><th>Nombre</th><th>Ubicación</th><th>Estado</th><th /></tr></thead>
      <tbody>{lista.map((x) => <tr key={x.idPreliminar}><td className="idc-ui__mono">{x.idPreliminar}</td><td>{x.nombre}</td><td>{x.ubicacion}</td><td><Estado tono="info">{TEXTO_ESTADO[x.estado]}</Estado></td><td><button type="button" className="idc-ui__button idc-ui__button--light" aria-pressed={x.idPreliminar === c?.idPreliminar} onClick={() => setId(x.idPreliminar)}>Atender</button></td></tr>)}</tbody>
    </table></div>
    {c && <div className="idc-ui__form-card" style={{ marginTop: 16 }}>
      <h2>{c.idPreliminar} · {c.nombre}</h2>
      <p>{c.descripcion}</p>
      <p className="idc-ui__hint">Contacto preferido: {c.medioContacto}, {c.horarioContacto}.{c.cita ? ` Asesoría ${c.cita.tipo} el ${c.cita.fecha} ${c.cita.hora} (${c.cita.estado === 'confirmada' ? 'confirmada' : 'por confirmar'}).` : ''}</p>
      {c.adjuntos.length > 0 && <ul>{c.adjuntos.map((a) => <li key={a.id}>{URL_ADJUNTO(a.id) ? <a href={URL_ADJUNTO(a.id)} target="_blank" rel="noreferrer">{a.nombre}</a> : a.nombre + ' (contenido disponible solo en la pestaña donde se adjuntó)'}</li>)}</ul>}
      <ul>{c.historial.map((m) => <li key={m.id}><strong>{m.de === 'idc' ? 'IDC' : m.de === 'cliente' ? 'Cliente' : 'Sistema'}:</strong> {m.texto}</li>)}</ul>
      <label>Respuesta para el cliente<textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <button type="button" className="idc-ui__button idc-ui__button--primary" disabled={!texto.trim()} onClick={() => { accionesConsulta.responderIdc(c.idPreliminar, texto.trim()); setTexto(''); }}>Enviar respuesta</button>
      <div className="idc-ui__actions" style={{ flexWrap: 'wrap' }}>{PASOS.map((p) => <button type="button" key={p.estado} className="idc-ui__button idc-ui__button--light" disabled={c.estado === p.estado || (p.estado === 'asesoria_programada' && !c.cita)} onClick={() => accionesConsulta.simularIdc(c.idPreliminar, p.estado)}>{p.texto}</button>)}</div>
    </div>}
  </section>;
}
