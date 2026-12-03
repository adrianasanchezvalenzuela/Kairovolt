import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, CircleDashed, CircleDot, Handshake, History, Lightbulb, MessageSquare, Paperclip, PhoneCall, StickyNote, UserRound, XCircle } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Dialogo } from '@/components/ui/Dialogo';
import { accionesSolicitudDemo, RESPONSABLES_DEMO, type Comunicacion } from '@/demo/solicitudes-demo';
import { MENSAJE_INFO_ADICIONAL, URL_ADJUNTO, useConsultas } from '@/demo/consulta-demo';
import { diasHabiles, HORAS, ocupado } from '@/prototipo/agenda';
import {
  evaluarSolicitud, MOTIVOS_CIERRE, NOMBRE_ETAPA, NOMBRE_INMUEBLE, NOMBRE_MEDIO, NOMBRE_MOTIVO, NOMBRE_TENSION, siguienteAccion,
  type AccionSolicitud, type MedioRegistrado, type ModalidadAsesoria, type Nivel, type Solicitud,
} from '@/domain/solicitudes/solicitud';
import { fechaCorta, fechaHora } from '@/application/solicitudes-vista';
import type { FuenteSolicitudes } from '@/hooks/useSolicitudes';
import { EstadoSolicitud } from './comun';

const MODALIDAD: Record<ModalidadAsesoria, string> = { telefonica: 'Telefónica', virtual: 'Virtual', presencial: 'Presencial' };
const NIVEL: Record<Nivel, { texto: string; Icono: typeof Check }> = { completo: { texto: 'Completo', Icono: Check }, parcial: { texto: 'Parcial', Icono: CircleDot }, pendiente: { texto: 'Pendiente', Icono: CircleDashed } };

function Bloque({ titulo, icono, children }: { titulo: string; icono: ReactNode; children: ReactNode }) {
  return <section className="kv-so-bloque"><h3>{icono}{titulo}</h3>{children}</section>;
}
const Dato = ({ t, children }: { t: string; children: ReactNode }) => <div><dt>{t}</dt><dd>{children}</dd></div>;

export interface DetalleProps {
  solicitud: Solicitud;
  todas: readonly Solicitud[];
  fuente: FuenteSolicitudes;
  usuario: string | null;
  onCerrar: () => void;
}

/** Panel lateral de una solicitud. Convertir en oportunidad siempre pide confirmación humana. */
export function DetalleSolicitud({ solicitud: s, todas, fuente, usuario, onCerrar }: DetalleProps) {
  const { demo, datos } = fuente;
  const { consultas } = useConsultas();
  const consulta = demo ? consultas[s.referencia] : undefined;
  const [ocupada, setOcupada] = useState(false);
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string } | null>(null);
  const [responsable, setResponsable] = useState(s.responsable ?? '');
  const [confirmar, setConfirmar] = useState<'vincular' | 'crear' | null>(null);
  const [trato, setTrato] = useState('');
  const evaluacion = evaluarSolicitud(s);
  const sugerencia = siguienteAccion(s);
  const abierta = s.estado !== 'cerrada';
  const opciones = [...new Set([...(demo ? RESPONSABLES_DEMO : []), ...(usuario ? [usuario] : []), ...todas.flatMap((x) => (x.responsable ? [x.responsable] : []))])];

  async function correr(f: () => Promise<void> | void, exito: string): Promise<boolean> {
    setOcupada(true); setMensaje(null);
    try { await f(); setMensaje({ error: false, texto: exito }); return true; }
    catch (e) { setMensaje({ error: true, texto: e instanceof Error ? e.message : 'No se guardó el cambio.' }); return false; }
    finally { setOcupada(false); }
  }
  const accion = (a: AccionSolicitud, exito: string) => correr(() => fuente.accion(s.referencia, a), exito);
  const comunicar = (c: Comunicacion, exito: string) => correr(() => accionesSolicitudDemo.comunicar(s.referencia, c), exito);
  const formulario = (e: FormEvent<HTMLFormElement>, leer: (d: FormData) => AccionSolicitud, exito: string) => {
    e.preventDefault();
    const f = e.currentTarget;
    void accion(leer(new FormData(f)), exito).then((ok) => { if (ok) f.reset(); });
  };
  const campo = (d: FormData, n: string) => String(d.get(n) ?? '').trim();

  return <Dialogo abierto posicion="derecha" className="kv-so-detalle" titulo={s.nombre} onCerrar={onCerrar} ocupado={ocupada}>
    <p className="kv-so-detalle__meta"><span className="kv-so-folio">{s.referencia}</span><EstadoSolicitud estado={s.estado} /><span>Recibida el {fechaHora(s.creadaEn)}</span></p>

    <div className="kv-so-sugerencia"><Lightbulb size={18} aria-hidden="true" /><div><small>Siguiente acción sugerida</small><strong>{sugerencia.titulo}</strong><p>{sugerencia.razon}</p></div></div>
    <p className={`kv-so-mensaje${mensaje?.error ? ' kv-so-mensaje--error' : ''}`} role={mensaje?.error ? 'alert' : 'status'}>{mensaje?.texto}</p>

    <Bloque titulo="Información general" icono={<UserRound size={16} aria-hidden="true" />}>
      <dl className="kv-so-datos">
        <Dato t="Motivo">{NOMBRE_MOTIVO[s.motivo]}</Dato>
        <Dato t="Instalación">{NOMBRE_INMUEBLE[s.tipoInmueble]} · {s.potenciaKw !== null ? `${s.potenciaKw} kW` : 'potencia por confirmar'}</Dato>
        <Dato t="Nivel de tensión">{NOMBRE_TENSION[s.nivelTension]}</Dato>
        <Dato t="Ubicación">{s.ubicacion}</Dato>
        <Dato t="Etapa">{NOMBRE_ETAPA[s.etapa]}</Dato>
        <Dato t="Correo"><a href={`mailto:${s.correo}`}>{s.correo}</a></Dato>
        <Dato t="Teléfono">{s.telefono ?? 'No lo compartió'}</Dato>
        <Dato t="Prefiere">{NOMBRE_MEDIO[s.medioContacto]}{s.horarioContacto ? ` · ${s.horarioContacto}` : ''}</Dato>
      </dl>
      {s.descripcion && <p className="kv-so-descripcion">{s.descripcion}</p>}
      {s.adjuntos.length > 0 && <ul className="kv-so-adjuntos">{(consulta ? consulta.adjuntos.map((a) => ({ id: a.id, nombre: a.nombre })) : s.adjuntos.map((n) => ({ id: n, nombre: n }))).map((a) => <li key={a.id}><Paperclip size={13} aria-hidden="true" />
        {demo && URL_ADJUNTO(a.id) ? <a href={URL_ADJUNTO(a.id)} target="_blank" rel="noreferrer">{a.nombre}</a> : <span>{a.nombre}</span>}</li>)}</ul>}
      {s.adjuntos.length > 0 && <p className="kv-so-ayuda">Solo se conserva el nombre; el contenido de demostración vive únicamente en la pestaña donde se adjuntó.</p>}
    </Bloque>

    <Bloque titulo="Evaluación preliminar" icono={<CircleDot size={16} aria-hidden="true" />}>
      <div className="kv-so-integridad"><span>Integridad de la información</span><progress max={100} value={evaluacion.integridad} aria-label="Integridad de la información" /><strong>{evaluacion.integridad}%</strong></div>
      <ul className="kv-so-criterios">{evaluacion.criterios.map((c) => { const n = NIVEL[c.nivel]; return <li key={c.id} data-nivel={c.nivel}>
        <p><n.Icono size={14} aria-hidden="true" /><strong>{c.titulo}</strong><small>{n.texto}</small></p>
        <ul>{c.items.map((i) => <li key={i.texto} data-ok={i.ok}>{i.ok ? <Check size={12} aria-hidden="true" /> : <CircleDashed size={12} aria-hidden="true" />}{i.texto}<span className="kv-so-oculto">{i.ok ? ': disponible' : ': pendiente'}</span></li>)}</ul></li>; })}</ul>
      {evaluacion.porConfirmar.length > 0 && <p className="kv-so-porconfirmar"><strong>Pendiente de confirmar:</strong> {evaluacion.porConfirmar.join(', ')}.</p>}
      <p className="kv-so-ayuda">Revisa solo qué información hay. No determina la viabilidad técnica ni anticipa la respuesta de CFE.</p>
    </Bloque>

    <Bloque titulo="Gestión comercial" icono={<Handshake size={16} aria-hidden="true" />}>
      <div className="kv-so-fila">
        <label>Responsable<input list="kv-so-responsables" value={responsable} onChange={(e) => setResponsable(e.target.value)} placeholder="Nombre de quien atiende" maxLength={120} disabled={!abierta} /></label>
        <datalist id="kv-so-responsables">{opciones.map((o) => <option key={o} value={o} />)}</datalist>
        <Boton tamano="sm" disabled={ocupada || !abierta || !responsable.trim() || responsable.trim() === s.responsable} onClick={() => void accion({ tipo: 'asignar', responsable: responsable.trim() }, 'Responsable asignado.')}>Asignar</Boton>
      </div>
      {s.estado !== 'convertida' && <div className="kv-so-botones" role="group" aria-label="Cambiar estado">
        {abierta ? <>
          <Boton tamano="sm" variante="secundario" disabled={ocupada || s.estado === 'en_evaluacion'} onClick={() => void accion({ tipo: 'estado', estado: 'en_evaluacion' }, 'En evaluación.')}>En evaluación</Boton>
          <Boton tamano="sm" variante="secundario" disabled={ocupada || s.estado === 'contactada' || !s.contactadaEn} title={s.contactadaEn ? undefined : 'Primero registra un contacto'} onClick={() => void accion({ tipo: 'estado', estado: 'contactada' }, 'Marcada como contactada.')}>Contactada</Boton>
          <Boton tamano="sm" variante="secundario" disabled={ocupada || s.estado === 'en_seguimiento'} onClick={() => void accion({ tipo: 'estado', estado: 'en_seguimiento' }, 'En seguimiento.')}>En seguimiento</Boton>
        </> : <Boton tamano="sm" disabled={ocupada} onClick={() => void accion({ tipo: 'estado', estado: 'en_evaluacion' }, 'Solicitud reabierta.')}>Reabrir solicitud</Boton>}
      </div>}

      {abierta && <details className="kv-so-accion" open={!s.contactadaEn}><summary><PhoneCall size={15} aria-hidden="true" /> Registrar contacto</summary>
        <form onSubmit={(e) => formulario(e, (d) => ({ tipo: 'contacto', medio: campo(d, 'medio') as MedioRegistrado, resumen: campo(d, 'resumen') }), 'Contacto registrado.')}>
          <label>Medio<select name="medio" defaultValue={s.medioContacto}>{Object.entries(NOMBRE_MEDIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Resumen<textarea name="resumen" rows={2} required maxLength={800} placeholder="¿Qué se habló?" /></label>
          <Boton tamano="sm" type="submit" disabled={ocupada}>Guardar contacto</Boton>
        </form></details>}

      <details className="kv-so-accion"><summary><StickyNote size={15} aria-hidden="true" /> Agregar nota interna</summary>
        <form onSubmit={(e) => formulario(e, (d) => ({ tipo: 'nota', texto: campo(d, 'nota') }), 'Nota guardada.')}>
          <label>Nota<textarea name="nota" rows={2} required maxLength={800} /></label>
          <Boton tamano="sm" type="submit" disabled={ocupada}>Guardar nota</Boton>
        </form></details>

      {abierta && <details className="kv-so-accion"><summary><CalendarDays size={15} aria-hidden="true" /> Asesoría{s.cita ? `: ${fechaCorta(s.cita.fecha + 'T19:00:00Z')} ${s.cita.hora}` : ''}</summary>
        {s.cita ? <p>{MODALIDAD[s.cita.modalidad]} · {fechaCorta(s.cita.fecha + 'T19:00:00Z')} a las {s.cita.hora}{consulta?.cita?.estado === 'pendiente_confirmacion' ? ' · pendiente de confirmación' : ''}</p>
          : demo ? <FormularioCita todas={todas} ocupada={ocupada} onAgendar={(a) => void accion(a, 'Asesoría agendada (demostración).')} />
            : <p>La agenda actual solo admite citas de proyectos con folio, y una consulta no genera folio. Coordina la asesoría y regístrala como contacto. <Link to="/atencion-cliente?tab=agenda">Ver la agenda</Link></p>}
      </details>}

      <div className="kv-so-oportunidad">
        <h4>Oportunidad en Zoho CRM</h4>
        {s.oportunidad ? <p><Check size={14} aria-hidden="true" /> {s.oportunidad.modo === 'simulada' ? 'Simulada en la demostración (no existe en Zoho)' : s.oportunidad.modo === 'creada' ? 'Creada en Zoho CRM' : 'Vinculada en Zoho CRM'}: <span className="kv-so-folio">{s.oportunidad.id}</span> · {fechaCorta(s.oportunidad.fecha)}. El seguimiento comercial continúa ahí.</p>
          : s.estado === 'convertida' ? <p>Formalizada en el seguimiento simulado.</p>
            : !abierta ? <p>Reabre la solicitud para convertirla.</p>
              : demo ? <><p>Simula la conversión. No se escribe en Zoho.</p><Boton tamano="sm" disabled={ocupada} onClick={() => setConfirmar('crear')}>Convertir en oportunidad</Boton></>
                : <>
                  {datos?.zoho.vincular ? <div className="kv-so-fila"><label>ID del trato existente<input value={trato} inputMode="numeric" onChange={(e) => setTrato(e.target.value.trim())} placeholder="Solo números" maxLength={30} /></label>
                    <Boton tamano="sm" variante="secundario" disabled={ocupada || !/^\d{6,30}$/.test(trato)} onClick={() => setConfirmar('vincular')}>Vincular</Boton></div> : <p>{datos?.zoho.motivoVincular}</p>}
                  {datos?.zoho.crear ? <Boton tamano="sm" disabled={ocupada} onClick={() => setConfirmar('crear')}>Crear oportunidad</Boton> : datos?.zoho.vincular && <p className="kv-so-ayuda">Crear desde KairóVolt no está disponible: {datos.zoho.motivoCrear}</p>}
                </>}
      </div>

      {abierta && s.estado !== 'convertida' && <details className="kv-so-accion kv-so-accion--cierre"><summary><XCircle size={15} aria-hidden="true" /> Cerrar sin conversión</summary>
        <form onSubmit={(e) => formulario(e, (d) => ({ tipo: 'cerrar', motivo: campo(d, 'motivo'), detalle: campo(d, 'detalle') }), 'Solicitud cerrada.')}>
          <label>Motivo<select name="motivo" required defaultValue=""><option value="" disabled>Elige un motivo</option>{MOTIVOS_CIERRE.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>Detalle (obligatorio si es «Otro»)<input name="detalle" maxLength={500} /></label>
          <Boton tamano="sm" variante="peligro" type="submit" disabled={ocupada}>Cerrar solicitud</Boton>
        </form></details>}
    </Bloque>

    {consulta && <Bloque titulo="Comunicación con el interesado (simulada)" icono={<MessageSquare size={16} aria-hidden="true" />}>
      <form onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const t = campo(new FormData(f), 'respuesta'); if (t) void comunicar({ tipo: 'responder', texto: t }, 'Respuesta visible en el seguimiento del interesado.').then((ok) => { if (ok) f.reset(); }); }}>
        <label>Respuesta para el cliente<textarea name="respuesta" rows={2} required maxLength={800} disabled={!abierta} /></label>
        <Boton tamano="sm" type="submit" disabled={ocupada || !abierta}>Enviar respuesta</Boton>
      </form>
      <div className="kv-so-botones">
        <Boton tamano="sm" variante="secundario" title={MENSAJE_INFO_ADICIONAL} disabled={ocupada || !abierta || consulta.estado === 'info_solicitada'} onClick={() => void comunicar({ tipo: 'pedir_info' }, 'Información solicitada.')}>Pedir información</Boton>
        <Boton tamano="sm" variante="secundario" disabled={ocupada || !abierta || consulta.cita?.estado !== 'pendiente_confirmacion'} title={consulta.cita ? undefined : 'No hay una asesoría solicitada'} onClick={() => void comunicar({ tipo: 'confirmar_asesoria' }, 'Asesoría confirmada.')}>Confirmar asesoría</Boton>
        <Boton tamano="sm" variante="secundario" disabled={ocupada || !abierta || consulta.estado === 'propuesta_en_preparacion'} onClick={() => void comunicar({ tipo: 'propuesta' }, 'Propuesta en preparación.')}>Preparar propuesta</Boton>
        <Boton tamano="sm" variante="secundario" disabled={ocupada || s.estado !== 'convertida' || consulta.estado === 'proyecto_formalizado'} title={s.estado === 'convertida' ? undefined : 'Primero convierte la solicitud'} onClick={() => void comunicar({ tipo: 'formalizar' }, 'Proyecto formalizado en el seguimiento simulado.')}>Formalizar proyecto</Boton>
      </div>
      <Link className="kv-so-enlace" to="/portal/consulta/seguimiento">Ver el seguimiento del interesado <ArrowRight size={13} aria-hidden="true" /></Link>
    </Bloque>}

    <Bloque titulo="Historial de seguimiento" icono={<History size={16} aria-hidden="true" />}>
      <ol className="kv-so-historial">{[...s.historial].reverse().map((h) => <li key={h.id}><small>{fechaHora(h.fecha)} · {h.autor}</small><p>{h.texto}</p></li>)}</ol>
    </Bloque>

    <ConfirmationModal abierto={confirmar !== null} tono="alerta" ocupado={ocupada}
      titulo={demo ? '¿Convertir en oportunidad (simulado)?' : confirmar === 'crear' ? '¿Crear la oportunidad en Zoho CRM?' : '¿Vincular este trato de Zoho CRM?'}
      confirmarTexto={confirmar === 'vincular' ? 'Vincular trato' : 'Convertir'} onCancelar={() => setConfirmar(null)}
      onConfirmar={() => { const modo = confirmar; if (!modo) return; void correr(() => fuente.oportunidad(s.referencia, modo === 'vincular' ? { modo, tratoId: trato } : { modo }), 'Solicitud convertida.').then(() => setConfirmar(null)); }}>
      {demo ? <p>{s.nombre} ({s.referencia}) pasará a «Convertida». No se escribe en Zoho ni se crea un proyecto.</p>
        : confirmar === 'crear' ? <p>Se escribirá un trato en Zoho CRM con el nombre «{s.referencia} · {s.nombre}» y los datos de contacto. No se crea un proyecto.</p>
          : <p>El trato {trato} quedará asociado a {s.referencia}. No se modifica en Zoho y no se crea un proyecto.</p>}
    </ConfirmationModal>
  </Dialogo>;
}

function FormularioCita({ todas, ocupada, onAgendar }: { todas: readonly Solicitud[]; ocupada: boolean; onAgendar: (a: AccionSolicitud) => void }) {
  const dias = diasHabiles(6);
  const [fecha, setFecha] = useState(dias[0] ?? '');
  const [hora, setHora] = useState('');
  const [modalidad, setModalidad] = useState<ModalidadAsesoria>('telefonica');
  const tomada = (h: string) => ocupado(fecha, h) || todas.some((x) => x.estado !== 'cerrada' && x.cita?.fecha === fecha && x.cita.hora === h);
  return <form onSubmit={(e) => { e.preventDefault(); if (hora && !tomada(hora)) onAgendar({ tipo: 'cita', fecha, hora, modalidad }); }}>
    <label>Día<select value={fecha} onChange={(e) => { setFecha(e.target.value); setHora(''); }}>{dias.map((d) => <option key={d} value={d}>{fechaCorta(d + 'T19:00:00Z')}</option>)}</select></label>
    <label>Hora<select value={hora} required onChange={(e) => setHora(e.target.value)}><option value="" disabled>Elige un horario</option>{HORAS.map((h) => <option key={h} value={h} disabled={tomada(h)}>{h}{tomada(h) ? ' (ocupado)' : ''}</option>)}</select></label>
    <label>Modalidad<select value={modalidad} onChange={(e) => setModalidad(e.target.value as ModalidadAsesoria)}>{Object.entries(MODALIDAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <Boton tamano="sm" type="submit" disabled={ocupada || !hora}>Agendar asesoría</Boton>
    <p className="kv-so-ayuda">Usa la misma agenda de asesorías del seguimiento de la consulta (horarios ficticios).</p>
  </form>;
}
