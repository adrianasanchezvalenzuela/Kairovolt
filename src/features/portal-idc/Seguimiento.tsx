import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Route } from 'lucide-react';
import { demosPortal, FOLIOS_TRAMITE_DEMO } from '@/data/demos-portal';
import { accionesTramite, bloqueo, ESCENARIO, hitosTramite, progresoTramite, useTramiteDemo, type ClaveContrato } from '@/demo/tramite-demo';
import { Estado, SectionTitle } from './comun';

const CONTRATOS: readonly [ClaveContrato, string][] = [['interconexion', 'interconexión'], ['contraprestacion', 'contraprestación']];

/** Registro simulado del avance CFE: cambia la etapa, el recorrido y los avisos del portal del cliente. */
export function Seguimiento() {
  const [folio, setFolio] = useState<string>(FOLIOS_TRAMITE_DEMO[0]!);
  return <section className="idc-ui__panel">
    <SectionTitle icon={<Route size={18} />} title="Seguimiento de interconexión" subtitle="Registro simulado de lo que comunica CFE. No hay conexión con CFE ni escritura en Zoho." />
    <div className="idc-ui__segmented">{FOLIOS_TRAMITE_DEMO.map((f) => <button type="button" key={f} className={f === folio ? 'is-active' : ''} onClick={() => setFolio(f)}>{f} · {demosPortal.find((d) => d.folio === f)?.titulo}</button>)}</div>
    <Expediente key={folio} folio={folio} />
  </section>;
}

function Expediente({ folio }: { folio: string }) {
  const t = useTramiteDemo(folio);
  const hitos = hitosTramite(t, folio);
  const p = progresoTramite(hitos);
  const [numero, setNumero] = useState<string>(ESCENARIO.numeroSolicitud);
  const [fecha, setFecha] = useState('');
  const [franja, setFranja] = useState('09:00 – 13:00');
  const [motivo, setMotivo] = useState('');

  const acciones: { texto: string; razon: string | null; hacer: () => void }[] = [
    { texto: 'Registrar recepción física', razon: t.recepcionFisica ? 'Ya registrada.' : null, hacer: () => accionesTramite.recepcionFisica(folio) },
    { texto: 'Registrar ingreso ante CFE', razon: t.ingresoCfe ? 'Ya registrado.' : bloqueo.ingreso(t), hacer: () => accionesTramite.ingresoCfe(folio) },
    { texto: 'Capturar número de solicitud', razon: t.numeroSolicitud ? 'Ya capturado.' : bloqueo.numero(t), hacer: () => accionesTramite.numeroSolicitud(folio, numero) },
    { texto: 'Registrar resolución favorable', razon: t.resolucion ? 'Ya registrada.' : bloqueo.resolucion(t), hacer: () => accionesTramite.resolucion(folio, 'oficio-resolutivo-demostracion.pdf') },
    { texto: 'Publicar contratos', razon: t.contratos.interconexion.estado !== 'no_disponible' ? 'Ya publicados.' : bloqueo.contratos(t), hacer: () => accionesTramite.publicarContratos(folio) },
    ...CONTRATOS.map(([k, nombre]) => ({ texto: 'Formalizar contrato de ' + nombre, razon: bloqueo.formalizar(t, k), hacer: () => accionesTramite.formalizar(folio, k) })),
    { texto: 'Programar instalación', razon: bloqueo.programar(t) ?? (fecha ? null : 'Elige la fecha.'), hacer: () => accionesTramite.programarInstalacion(folio, fecha, franja) },
    { texto: 'Reprogramar instalación', razon: bloqueo.reprogramar(t) ?? (fecha && motivo.trim() ? null : 'Indica nueva fecha y motivo.'), hacer: () => accionesTramite.reprogramarInstalacion(folio, { fecha, franja }, motivo.trim()) },
    { texto: 'Registrar medidor instalado', razon: bloqueo.instalar(t) ?? (fecha ? null : 'Elige la fecha.'), hacer: () => accionesTramite.registrarInstalacion(folio, fecha, ESCENARIO.medidor) },
    { texto: 'Confirmar interconexión física', razon: bloqueo.fisica(t), hacer: () => accionesTramite.confirmarFisica(folio) },
    { texto: 'Confirmar sistema comercial', razon: bloqueo.comercial(t), hacer: () => accionesTramite.confirmarComercial(folio) },
    { texto: 'Cerrar trámite', razon: bloqueo.cerrar(t), hacer: () => accionesTramite.cerrar(folio) },
  ];

  return <div className="idc-ui__notify-grid" style={{ marginTop: 16 }}>
    <div className="idc-ui__form-card">
      <h2>Acciones de IDC · {p.hechos}/{p.total} hitos</h2>
      <div className="idc-ui__inline-fields">
        <label>Número de solicitud<input value={numero} onChange={(e) => setNumero(e.target.value)} /></label>
        <label>Fecha de instalación<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <label>Franja<input value={franja} onChange={(e) => setFranja(e.target.value)} /></label>
        <label>Motivo de cambio<input value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
      </div>
      {acciones.map((a) => <div key={a.texto}><button type="button" className="idc-ui__button idc-ui__button--light" disabled={a.razon !== null} onClick={a.hacer}>{a.texto}</button>{a.razon && <small className="idc-ui__hint"> {a.razon}</small>}</div>)}
      <div className="idc-ui__actions"><button type="button" className="idc-ui__button idc-ui__button--light" onClick={() => accionesTramite.reiniciar(folio)}><RotateCcw size={15} /> Reiniciar este folio</button><Link className="idc-ui__button idc-ui__button--primary" to={'/portal/demos?abrir=' + folio}>Ver como cliente</Link></div>
    </div>
    <div className="idc-ui__form-card"><h2>Recorrido que ve el cliente</h2>
      {t.instalacion.programada && t.instalacion.estado !== 'instalada' && <p><Estado tono="info">Fecha confirmada</Estado> Instalación del medidor: <span className="idc-ui__mono">{t.instalacion.programada.fecha} · {t.instalacion.programada.franja}</span></p>}
      <ul>{hitos.map((h) => <li key={h.id}><Estado tono={h.hecho ? 'ok' : 'warn'}>{h.hecho ? 'Hecho' : 'Pendiente'}</Estado> {h.titulo} <small>· {h.responsable}</small></li>)}</ul>
    </div>
  </div>;
}
