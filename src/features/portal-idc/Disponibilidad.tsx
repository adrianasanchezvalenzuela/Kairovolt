import { useState } from 'react';
import { Clock3, Settings2 } from 'lucide-react';
import { INFO_TIPO_VISITA, type ConfigAgendaIDC } from '@/domain/citas/cita';
import type { AgendaDemo } from './agenda-demo';
import { SectionTitle } from './comun';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function Disponibilidad({ agenda }: { agenda: AgendaDemo }) {
  return agenda.datos ? <Formulario config={agenda.datos.config} agenda={agenda} /> : <p role="status">Consultando la agenda…</p>;
}

/** Lo que se publica aquí es lo que el cliente ve en el calendario de «Mi visita». */
function Formulario({ config, agenda }: { config: ConfigAgendaIDC; agenda: AgendaDemo }) {
  const [dias, setDias] = useState(config.diasLaborables);
  const [horarios, setHorarios] = useState(config.horariosInicio);
  const [bloqueadas, setBloqueadas] = useState(config.diasNoLaborables);
  const [publicada, setPublicada] = useState(config.disponibilidadPublicada);
  const [ubicacion, setUbicacion] = useState(config.ubicacionAutorizada ?? '');
  const [hora, setHora] = useState('');
  const [fecha, setFecha] = useState('');
  const [guardado, setGuardado] = useState(false);

  async function publicar() {
    setGuardado(await agenda.configurar({ diasLaborables: dias, horariosInicio: horarios, diasNoLaborables: bloqueadas, disponibilidadPublicada: publicada, ubicacionAutorizada: ubicacion.trim() || null }));
  }

  return <section className="idc-ui__panel" onChange={() => setGuardado(false)}>
    <SectionTitle icon={<Settings2 size={18} />} title="Disponibilidad" subtitle="Días, horarios y fechas bloqueadas que verá el cliente (demostración)." />
    <div className="idc-ui__settings-grid">
      <div>
        <div className="idc-ui__setting-block"><h3>Días de atención</h3>{DIAS.map((nombre, i) => {
          const activo = dias.includes(i + 1);
          return <label className="idc-ui__switch-row" key={nombre}><span>{nombre}</span>
            <button type="button" role="switch" aria-checked={activo} aria-label={nombre} className={'idc-ui__switch' + (activo ? ' is-on' : '')} onClick={() => { setDias(activo ? dias.filter((d) => d !== i + 1) : [...dias, i + 1].sort()); setGuardado(false); }}><i /></button>
            <small>{activo ? 'Disponible' : 'No disponible'}</small></label>;
        })}</div>
        <div className="idc-ui__setting-block"><h3>Horarios de inicio</h3>{horarios.map((h) => <div className="idc-ui__time-row" key={h}><span>{h}</span><button type="button" onClick={() => { setHorarios(horarios.filter((x) => x !== h)); setGuardado(false); }}>Quitar</button></div>)}
          <div className="idc-ui__time-row"><input type="time" aria-label="Nuevo horario" value={hora} onChange={(e) => setHora(e.target.value)} /><button type="button" disabled={!hora || horarios.includes(hora)} onClick={() => { setHorarios([...horarios, hora].sort()); setHora(''); setGuardado(false); }}>+ Agregar</button></div></div>
        <div className="idc-ui__blocked"><h3>Fechas bloqueadas</h3>{bloqueadas.map((f) => <span key={f}>{f} <button type="button" aria-label={'Liberar ' + f} onClick={() => { setBloqueadas(bloqueadas.filter((x) => x !== f)); setGuardado(false); }}>×</button></span>)}
          <div className="idc-ui__time-row"><input type="date" aria-label="Fecha a bloquear" value={fecha} onChange={(e) => setFecha(e.target.value)} /><button type="button" disabled={!fecha || bloqueadas.includes(fecha)} onClick={() => { setBloqueadas([...bloqueadas, fecha].sort()); setFecha(''); setGuardado(false); }}>+ Bloquear fecha</button></div></div>
        <div className="idc-ui__inline-fields">
          <label>Ubicación autorizada<input value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} placeholder="Sin dirección fija" /></label>
          <label>Zona horaria<input value={config.zonaHoraria} readOnly /></label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={publicada} onChange={(e) => setPublicada(e.target.checked)} /> Disponibilidad publicada</label>
        </div>
        {agenda.error && <p role="alert" className="idc-ui__hint">{agenda.error}</p>}
        <button type="button" className="idc-ui__button idc-ui__button--primary idc-ui__button--wide" onClick={() => void publicar()}>{guardado ? 'Publicado en el portal' : 'Publicar disponibilidad'}</button>
      </div>
      <div className="idc-ui__preview"><span className="idc-ui__eyebrow">Vista previa del cliente</span><h2>Elige un horario</h2>
        <div className="idc-ui__slot-list">{publicada ? horarios.map((h) => <button type="button" key={h} tabIndex={-1}><Clock3 size={14} />{h}</button>) : <p>La agenda no está publicada.</p>}</div>
        <p className="idc-ui__hint">La duración depende del tipo de visita: {config.tiposHabilitados.map((t) => INFO_TIPO_VISITA[t].titulo + ' (' + INFO_TIPO_VISITA[t].duracionPorDefectoMin + ' min)').join(' · ')}.</p></div>
    </div>
  </section>;
}
