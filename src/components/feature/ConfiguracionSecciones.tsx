/** Secciones de Configuración que leen o guardan fuera del dominio: equipo, agenda, notificaciones y auditoría. */
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { INFO_TIPO_VISITA, type ConfigAgendaIDC } from '@/domain/citas/cita';
import { ROLES_USUARIO } from '@/domain/usuarios/rol';
import { correoValido, guardarDestinatarios, leerDestinatarios } from '@/demo/destinatarios';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Boton } from '@/components/ui/Boton';
import { StatusBadge } from '@/components/ui/StatusBadge';

export const Modalidad = ({ editable, nota }: { editable: boolean; nota: string }) => (
  <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
    <StatusBadge tono={editable ? 'info' : 'neutro'}>{editable ? 'Editable' : 'Solo lectura'}</StatusBadge><span className="kv-suave">{nota}</span>
  </p>
);

export function Equipo({ puedeGestionar }: { puedeGestionar: boolean }) {
  return (
    <>
      <Modalidad editable={puedeGestionar} nota={puedeGestionar ? 'Las altas, bajas y cambios de rol se hacen en Usuarios.' : 'Solo un administrador gestiona usuarios.'} />
      {puedeGestionar && <p><Link to="/configuracion?seccion=cuentas" className="kv-btn kv-btn--secundario kv-btn--sm">Gestionar usuarios</Link></p>}
      <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Roles del equipo IDC">
        <thead><tr><th scope="col">Rol</th><th scope="col">Alcance</th></tr></thead>
        <tbody>{ROLES_USUARIO.map((r) => <tr key={r.valor}><th scope="row">{r.etiqueta}</th><td>{r.descripcion}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function AgendaConfigurada() {
  const [config, setConfig] = useState<ConfigAgendaIDC | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    void fetch('/api/admin/citas/config', { cache: 'no-store' })
      .then(async (r) => { if (!r.ok) throw new Error(); setConfig(((await r.json()) as { config: ConfigAgendaIDC }).config); })
      .catch(() => setError(true));
  }, []);
  return (
    <>
      <Modalidad editable={false} nota="Se modifica en Atención al cliente › Agenda › Disponibilidad." />
      <p><Link to="/atencion-cliente?tab=agenda&agenda=disponibilidad" className="kv-btn kv-btn--secundario kv-btn--sm">Editar disponibilidad</Link></p>
      {error && <AlertPanel tono="alerta" titulo="Agenda no disponible">No se pudo consultar. Requiere sesión con permiso y el servicio de citas activo.</AlertPanel>}
      {!config && !error && <p role="status">Consultando la agenda…</p>}
      {config && <dl className="kv-dato">
        <dt>Publicada</dt><dd>{config.disponibilidadPublicada ? 'Sí' : 'No'}</dd>
        <dt>Días de atención</dt><dd>{config.diasLaborables.map((d) => DIAS[d - 1]).join(', ') || 'Ninguno'}</dd>
        <dt>Horarios de inicio</dt><dd className="kv-mono">{config.horariosInicio.join(' · ') || 'Ninguno'}</dd>
        <dt>Fechas bloqueadas</dt><dd className="kv-mono">{config.diasNoLaborables.join(' · ') || 'Ninguna'}</dd>
        <dt>Tipos de visita</dt><dd>{config.tiposHabilitados.map((t) => INFO_TIPO_VISITA[t].titulo).join(' · ')}</dd>
        <dt>Zona horaria</dt><dd>{config.zonaHoraria}</dd>
      </dl>}
    </>
  );
}

export function Notificaciones({ demo }: { demo: boolean }) {
  const [lista, setLista] = useState(() => (demo ? leerDestinatarios() : []));
  const [nuevo, setNuevo] = useState('');
  const cambiar = (l: string[]) => { guardarDestinatarios(l); setLista(l); };
  const agregar = (e: FormEvent) => {
    e.preventDefault();
    const c = nuevo.trim().toLowerCase();
    if (!correoValido(c) || lista.includes(c)) return;
    cambiar([...lista, c]);
    setNuevo('');
  };
  return (
    <>
      <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Canales de aviso">
        <thead><tr><th scope="col">Aviso</th><th scope="col">Canal</th><th scope="col">Estado</th></tr></thead>
        <tbody>
          <tr><td>Cita nueva → gestor</td><td>Bandeja del panel</td><td><StatusBadge tono="ok" variante="suave">Disponible</StatusBadge></td></tr>
          <tr><td>Cita nueva → gestor</td><td>Correo</td><td><StatusBadge tono="alerta" variante="suave">{demo ? 'Simulado' : 'No implementado'}</StatusBadge></td></tr>
          <tr><td>Avisos documentales → cliente</td><td>Portal</td><td><StatusBadge tono="ok" variante="suave">Disponible</StatusBadge></td></tr>
          <tr><td>Avisos documentales → cliente</td><td>Correo (contacto verificado)</td><td><StatusBadge tono="alerta" variante="suave">{demo ? 'Simulado' : 'Requiere configurar y programar el envío'}</StatusBadge></td></tr>
          <tr><td>Cualquier aviso</td><td>WhatsApp</td><td><StatusBadge tono="neutro">Pendiente de integración oficial</StatusBadge></td></tr>
        </tbody>
      </table></div>
      <h3>Destinatarios del aviso de cita</h3>
      {!demo && <><Modalidad editable={false} nota="El modo real todavía no guarda destinatarios del gestor: necesita una tabla nueva y el envío de correo activo." /></>}
      {demo && <>
        <Modalidad editable nota="Demostración: la lista se guarda en este navegador y no se envía ningún correo." />
        <ul className="kv-filas kv-caja">
          {lista.length === 0 && <li>Sin destinatarios.</li>}
          {lista.map((c) => <li key={c} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}><span>{c}</span><Boton variante="fantasma" onClick={() => cambiar(lista.filter((x) => x !== c))}>Quitar</Boton></li>)}
        </ul>
        <form className="kv-filtros" onSubmit={agregar}>
          <div className="kv-campo"><label htmlFor="cfg-dest">Correo</label><input id="cfg-dest" type="email" value={nuevo} onChange={(e) => setNuevo(e.target.value)} /></div>
          <Boton variante="secundario" type="submit" disabled={!correoValido(nuevo.trim())}>Agregar</Boton>
        </form>
      </>}
    </>
  );
}

interface Evento { fecha: string; entidad: string; accion: string; folio: string | null; actor: string }

export function Auditoria({ demo, autorizado }: { demo: boolean; autorizado: boolean }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (demo || !autorizado) return;
    void fetch('/api/admin/auditoria', { cache: 'no-store' })
      .then(async (r) => { if (!r.ok) throw new Error(`La bitácora no está disponible (${r.status}).`); setEventos(((await r.json()) as { eventos: Evento[] }).eventos); })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudo consultar.'));
  }, [demo, autorizado]);
  return (
    <>
      <Modalidad editable={false} nota="La bitácora solo admite altas desde el servidor; no se edita ni se borra." />
      {demo ? <p className="kv-vacio kv-caja">La demostración no genera bitácora de auditoría.</p>
        : !autorizado ? <AlertPanel tono="alerta" titulo="Sin permiso">Solo un administrador puede consultarla.</AlertPanel>
        : error ? <AlertPanel tono="error">{error}</AlertPanel>
        : !eventos ? <p role="status">Consultando la bitácora…</p>
        : eventos.length === 0 ? <p className="kv-vacio kv-caja">Sin eventos registrados.</p>
        : <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Eventos de auditoría">
          <thead><tr><th scope="col">Fecha</th><th scope="col">Quién</th><th scope="col">Acción</th><th scope="col">Entidad</th><th scope="col">Folio</th></tr></thead>
          <tbody>{eventos.map((e, i) => <tr key={i}><td className="kv-mono">{e.fecha.slice(0, 16).replace('T', ' ')} UTC</td><td>{e.actor}</td><td>{e.accion.replaceAll('_', ' ')}</td><td>{e.entidad.replaceAll('_', ' ')}</td><td className="kv-mono">{e.folio ?? '—'}</td></tr>)}</tbody>
        </table></div>}
    </>
  );
}
