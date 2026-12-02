/** Preferencias y vistas previas de comunicación (diseño original del Portal IDC). Todo es simulado. */
import { useState } from 'react';
import { Bell, Check, Mail, MessageCircle, Send, Settings2 } from 'lucide-react';
import { FOLIOS_TRAMITE_DEMO } from '@/data/demos-portal';
import { TITULAR_DEMO } from '@/data/personas-demo';
import { FOLIO_DEMO_ENTREGA, FOLIO_DEMO_PREPARACION, useExpedienteDemo } from '@/demo/expediente-demo';
import { useTramiteDemo } from '@/demo/tramite-demo';
import { SectionTitle } from './comun';

export function Comunicacion() {
  const [bitacora, setBitacora] = useState<string[]>([]);
  const correos = [
    ...[useExpedienteDemo(FOLIO_DEMO_PREPARACION), useExpedienteDemo(FOLIO_DEMO_ENTREGA)].flatMap((e) => e.avisos),
    ...[useTramiteDemo(FOLIOS_TRAMITE_DEMO[0]!), useTramiteDemo(FOLIOS_TRAMITE_DEMO[1]!), useTramiteDemo(FOLIOS_TRAMITE_DEMO[2]!)].flatMap((x) => x.avisos),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 12);
  return <>
    <Notificaciones bitacora={bitacora} probar={() => setBitacora((items) => [`Prueba simulada · ${new Date().toLocaleTimeString('es-MX')}`, ...items])} />
    <section className="idc-ui__panel"><SectionTitle icon={<Mail size={18} />} title="Correos simulados al cliente" subtitle="Generados por las acciones de revisión y seguimiento. No se envía ninguno." />
      <ul>{correos.map((a) => <li key={a.id}><strong>{a.correo.asunto}</strong> <small>Para {a.correo.para} · {a.fecha.slice(0, 10)}</small></li>)}</ul></section>
  </>;
}

function Notificaciones({ bitacora, probar }: { bitacora: string[]; probar: () => void }) { return <section className="idc-ui__panel"><SectionTitle icon={<MessageCircle size={18} />} title="Notificaciones y comunicación" subtitle="Preferencias del gestor y mensajes simulados para la demostración." /><div className="idc-ui__notify-grid"><div className="idc-ui__form-card"><h2>Preferencias del gestor</h2><label>Nombre del responsable<input defaultValue="Paola Quintero" /></label><label>Correo de trabajo<input type="email" defaultValue="paola@idc-sistemas.example" /></label><label>WhatsApp con código de país<input defaultValue="+52 662 000 0000" /></label><label>Canal preferido<select defaultValue="ambos"><option value="whatsapp">WhatsApp</option><option value="correo">Correo electrónico</option><option value="ambos">Ambos</option></select></label><h3>Avisos por evento</h3>{['Nueva cita solicitada', 'Cita cancelada por el cliente', 'Solicitud de reprogramación', 'Nuevo documento enviado para revisión', 'Documento corregido y reenviado', 'Expediente preparado para entrega física', 'Recordatorio de próximas citas'].map((x, i) => <label className="idc-ui__check-row" key={x}><input type="checkbox" defaultChecked={i < 5} />{x}</label>)}</div><div className="idc-ui__message-stack"><article className="idc-ui__message-card"><div className="idc-ui__message-head"><MessageCircle size={18} /><strong>Vista previa WhatsApp al gestor</strong></div><pre>KairóVolt | Nueva solicitud de cita{`\n\n`}Cliente: {TITULAR_DEMO.nombre}{`\n`}Folio: KV-2026-006{`\n`}Motivo: Entrega física del expediente{`\n`}Fecha: 10 de diciembre de 2026{`\n`}Hora: 10:30 h{`\n`}Estado: Pendiente de confirmación{`\n\n`}Consulta Portal IDC para gestionar esta solicitud.</pre></article><article className="idc-ui__message-card"><div className="idc-ui__message-head"><Mail size={18} /><strong>Correo de confirmación al cliente</strong></div><p><strong>Asunto: Tu cita con IDC ha sido confirmada</strong></p><p>Hola, {TITULAR_DEMO.nombre}:<br /><br />Tu cita para entregar físicamente el expediente ha sido confirmada.<br /><br />Fecha: jueves 10 de diciembre de 2026.<br />Hora: 10:30 h.<br />Folio: <span className="idc-ui__mono">KV-2026-006</span>.</p><div className="idc-ui__reminders"><span><Bell size={14} />24 h antes</span><span><Bell size={14} />2 h antes</span></div></article><button className="idc-ui__button idc-ui__button--primary idc-ui__button--wide" onClick={probar}><Send size={15} />Enviar notificación de prueba</button><div className="idc-ui__log"><h3>Bitácora simulada</h3>{bitacora.length === 0 ? <p className="idc-ui__hint">Aún no hay envíos simulados.</p> : bitacora.map((x) => <p key={x}><Check size={14} />{x} <small>No se envió ningún mensaje real.</small></p>)}</div></div></div><p className="idc-ui__integration"><Settings2 size={16} /> Preparado visualmente para una futura integración con WhatsApp Business Platform o un proveedor autorizado. No se almacenan tokens en frontend.</p></section>; }
