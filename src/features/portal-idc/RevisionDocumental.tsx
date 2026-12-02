import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ClipboardCheck, ExternalLink, FileSearch, Mail, MessageSquareWarning, RotateCcw, Send, ShieldCheck, Upload } from 'lucide-react';
import { Cargador, fecha, Pastilla, VisorArchivo, Versiones } from '@/components/portal/DocumentosPorResponsable';
import { Dialogo } from '@/components/ui/Dialogo';
import { registrarArchivoSubido } from '@/demo/archivos-demo';
import type { VersionParticipantes } from '@/application/participantes';
import { demosPortal } from '@/data/demos-portal';
import { TITULAR_DEMO } from '@/data/personas-demo';
import { CLAVE_ESTADO_DEMO, puenteDemo } from '@/demo/modo';
import {
  accionesDemo, DOCUMENTOS_DEMO, definicion, esFavorable, esFolioDocumentalDemo, FOLIO_DEMO_PREPARACION,
  LEYENDA_DEMO, textoEstado, useExpedienteDemo, type DefDocumento, type DocEstado, type Grupo,
} from '@/demo/expediente-demo';
import '@/styles/idc-demo.css';

/** Folios con expediente documental en la demostración (todos del mismo titular ficticio). */
const FOLIOS = demosPortal.map((d) => ({ folio: d.folio as string, nombre: d.titulo as string }));
const SECCIONES: { id: Grupo; titulo: string; nota: string }[] = [
  { id: 'cliente', titulo: 'Documentos del cliente', nota: 'El cliente los sube; IDC los revisa y prevalida.' },
  { id: 'conjunto', titulo: 'Solicitud compartida', nota: 'IDC la prepara con los datos del cliente; el cliente la firma y la devuelve.' },
  { id: 'idc', titulo: 'Documentación técnica de IDC', nota: 'Solo IDC la carga y la sustituye. El cliente únicamente la consulta.' },
];
const FRASES = ['Falta firma o sello.', 'El archivo está borroso o cortado.', 'Los datos no coinciden con el recibo CFE.'];

export function RevisionDocumental({ folio, onFolio }: { folio: string; onFolio: (folio: string) => void }) {
  const [busqueda, setBusqueda] = useState('');
  const [noEncontrado, setNoEncontrado] = useState('');
  const actual = FOLIOS.some((f) => f.folio === folio) ? folio : FOLIO_DEMO_PREPARACION;

  function buscar(e: FormEvent) {
    e.preventDefault();
    const q = busqueda.trim().toUpperCase();
    const hallado = FOLIOS.find((f) => f.folio === q || f.folio.endsWith('-' + q.padStart(3, '0')));
    setNoEncontrado(hallado || !q ? '' : q);
    if (hallado) { onFolio(hallado.folio); setBusqueda(''); }
  }

  return <div className="kvp kv-idc kv-idc--integrado">
    <div className="kv-idc__consulta">
      <form onSubmit={buscar} role="search">
        <label>Consultar por folio <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="KV-2026-005" list="folios-demo" /></label>
        <datalist id="folios-demo">{FOLIOS.map((f) => <option key={f.folio} value={f.folio}>{f.nombre}</option>)}</datalist>
        <button type="submit" className="kvp-boton kvp-boton--suave"><FileSearch size={16} aria-hidden="true" /> Buscar</button>
      </form>
      <nav aria-label="Expedientes de demostración">{FOLIOS.map((f) => <button key={f.folio} type="button" aria-current={f.folio === actual ? 'page' : undefined} onClick={() => onFolio(f.folio)} title={f.nombre}>{f.folio}</button>)}</nav>
      <Link className="kv-idc__cliente" to={'/portal/demos?abrir=' + actual}><ExternalLink size={15} aria-hidden="true" /> Ver como cliente</Link>
      {noEncontrado && <p role="alert">No hay un expediente de demostración con el folio «{noEncontrado}».</p>}
    </div>
    {esFolioDocumentalDemo(actual) ? <Panel key={actual} folio={actual} /> : <Captura key={actual} folio={actual} />}
  </div>;
}

/** Folio en captura inicial: todavía no hay documentos, solo los datos que el cliente registra en «Mis datos». */
function Captura({ folio }: { folio: string }) {
  const [version, setVersion] = useState<VersionParticipantes | null>(null);
  useEffect(() => {
    const cargar = () => void puenteDemo()?.participantes(folio).then(setVersion);
    cargar();
    const alCambiar = (e: StorageEvent) => { if (e.key === CLAVE_ESTADO_DEMO) cargar(); };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, [folio]);
  const d = version?.datos;
  const filas = d ? [['Titular', d.titular], ['Apoderado', d.apoderado], ['Representante', d.representante], ['Testigos', d.testigos.filter(Boolean).join(' · ')]].filter(([, v]) => v) : [];

  return <main className="kv-idc__contenido">
    <section className="kv-idc__titulo"><span className="kv-cliente-etiqueta">Expediente {folio}</span><h1>Datos capturados</h1>
      <p>Este escenario está en la captura inicial: los documentos se habilitan en etapas posteriores.</p></section>
    <section className="kv-idc__grupo kv-idc__grupo--cliente"><header><h2>Mis datos del cliente</h2><p>{!version ? 'El cliente aún no ha guardado sus datos.' : version.confirmado ? 'Confirmados por el cliente.' : 'Borrador sin confirmar.'}</p></header>
      {filas.length > 0 && <ul>{filas.map(([k, v]) => <li key={k}><div><strong>{k}</strong><small>{v}</small></div></li>)}</ul>}
    </section>
  </main>;
}

function Panel({ folio }: { folio: string }) {
  const e = useExpedienteDemo(folio);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const def = abierto ? definicion(abierto) : undefined;
  const listos = DOCUMENTOS_DEMO.filter((d) => esFavorable(e.docs[d.id]?.estado ?? 'pendiente')).length;
  const porRevisar = DOCUMENTOS_DEMO.filter((d) => e.docs[d.id]?.estado === 'en_revision').length;
  const reportes = DOCUMENTOS_DEMO.reduce((n, d) => n + (e.docs[d.id]?.reportes.length ?? 0), 0);
  const flash = (t: string) => { setAviso(t); setTimeout(() => setAviso(''), 5000); };
  const get = (id: string): DocEstado => e.docs[id] ?? { estado: 'pendiente', versiones: [], reportes: [] };

  return <>
    <main className="kv-idc__contenido">
      <section className="kv-idc__titulo">
        <span className="kv-cliente-etiqueta">Expediente {folio} · {TITULAR_DEMO.nombre}</span>
        <h1>Documentos del expediente</h1>
        <p>Lo que hagas aquí se refleja al instante en el portal del cliente. Datos ficticios; no se envían correos ni se escribe en Supabase o Zoho.</p>
        <div className="kv-idc__cifras">
          <div><strong>{listos}<small>/ {DOCUMENTOS_DEMO.length}</small></strong><span>prevalidados o disponibles</span></div>
          <div><strong>{porRevisar}</strong><span>por revisar</span></div>
          <div><strong>{reportes}</strong><span>reportes del cliente</span></div>
          <button type="button" className="kvp-boton kvp-boton--suave" onClick={() => { accionesDemo.reiniciar(folio); flash('Expediente reiniciado.'); }}><RotateCcw size={15} aria-hidden="true" /> Reiniciar este folio</button>
        </div>
      </section>
      {aviso && <div className="kv-gr-toast" role="status"><Check size={18} aria-hidden="true" /> {aviso}</div>}

      {SECCIONES.map((s) => <section key={s.id} className={'kv-idc__grupo kv-idc__grupo--' + s.id}>
        <header><h2>{s.titulo}</h2><p>{s.nota}</p></header>
        <ul>{DOCUMENTOS_DEMO.filter((d) => d.grupo === s.id).map((d) => {
          const doc = get(d.id);
          const rev = doc.estado === 'en_revision';
          return <li key={d.id}>
            <div><strong>{d.nombre}</strong>
              <small>{doc.versiones.length ? `v${doc.versiones.length} · ${doc.versiones.at(-1)!.autor === 'idc' ? 'cargada por IDC' : 'enviada por el cliente'} · ${fecha(doc.versiones.at(-1)!.fecha)}` : 'Sin archivo'}
                {doc.reportes.length > 0 && <b className="kv-idc__reporte"> · {doc.reportes.length} reporte(s) del cliente</b>}</small></div>
            <Pastilla id={d.id} estado={doc.estado} />
            <button type="button" className={'kvp-boton' + (rev || (d.grupo === 'idc' && doc.estado !== 'disponible') ? '' : ' kvp-boton--suave')} onClick={() => setAbierto(d.id)}>
              {rev ? <><FileSearch size={16} aria-hidden="true" /> Revisar</> : d.grupo === 'idc' ? <><Upload size={16} aria-hidden="true" /> Gestionar</> : d.id === 'solicitud' && doc.estado === 'en_preparacion' ? <><ClipboardCheck size={16} aria-hidden="true" /> Preparar</> : <>Abrir <ArrowRight size={15} aria-hidden="true" /></>}
            </button>
          </li>;
        })}</ul>
      </section>)}

      <section className="kv-idc__correos">
        <h2><Mail size={18} aria-hidden="true" /> Correos simulados al cliente</h2>
        {e.avisos.length === 0 ? <p className="kv-suave">Aún no se ha generado ninguno en este recorrido.</p> :
          <ul>{e.avisos.slice(0, 6).map((a) => <li key={a.id}><strong>{a.correo.asunto}</strong><small>Para {a.correo.para} · {fecha(a.fecha)} · simulado, sin envío real</small></li>)}</ul>}
      </section>
      <p className="kv-cliente-legal">{LEYENDA_DEMO}.</p>
    </main>

    <Dialogo abierto={!!def} titulo={def?.nombre ?? ''} onCerrar={() => setAbierto(null)} posicion="derecha">
      {def && <Gestion def={def} doc={get(def.id)} folio={folio} onListo={(m) => { flash(m); setAbierto(null); }} />}
    </Dialogo>
  </>;
}

function Gestion({ def, doc, folio, onListo }: { def: DefDocumento; doc: DocEstado; folio: string; onListo: (m: string) => void }) {
  const [texto, setTexto] = useState('');
  const [nota, setNota] = useState('');
  const ultima = doc.versiones.at(-1);
  const [ver, setVer] = useState(ultima?.n ?? 0);
  const version = doc.versiones.find((x) => x.n === ver) ?? ultima;
  const e = doc.estado;
  const clienteSube = def.grupo === 'cliente' || (def.grupo === 'conjunto' && doc.versiones.some((v) => v.autor === 'cliente'));

  return <div className="kv-gr-detalle kv-idc__gestion">
    <p><Pastilla id={def.id} estado={e} /> <span className="kv-suave">{textoEstado(def.id, e)}</span></p>

    {version && <VisorArchivo def={def} version={version} doc={doc} folio={folio} />}

    {def.grupo === 'cliente' && e === 'pendiente' && <p className="kv-suave">Esperando que el cliente suba este documento.</p>}
    {def.grupo === 'cliente' && e === 'por_corregir' && <p className="kv-suave">Esperando la versión corregida del cliente. Comentario enviado: «{doc.observacion?.texto}»</p>}

    {(e === 'en_revision' && clienteSube) && <section className="kv-idc__decision">
      <h3>Decisión de revisión</h3>
      <div className="kv-chips">{FRASES.map((f) => <button key={f} type="button" onClick={() => setTexto((t) => (t ? t + ' ' : '') + f)}>{f}</button>)}</div>
      <label>Comentario visible para el cliente
        <textarea rows={4} value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Explica con claridad qué debe corregir." />
      </label>
      <div className="kv-idc__botones">
        <button type="button" className="kvp-boton" onClick={() => { accionesDemo.prevalidar(folio, def.id); onListo(`${def.corto} prevalidado. El cliente ya lo ve y recibió un correo simulado.`); }}><ShieldCheck size={16} aria-hidden="true" /> Prevalidar</button>
        <button type="button" className="kvp-boton kvp-boton--suave" disabled={!texto.trim()} onClick={() => { accionesDemo.solicitarCorreccion(folio, def.id, texto.trim()); onListo('Corrección solicitada. Aparece en Avisos del cliente y en su correo simulado.'); }}><MessageSquareWarning size={16} aria-hidden="true" /> Solicitar corrección</button>
      </div>
      <small className="kv-suave">La prevalidación es digital: no equivale a la recepción física ni a la aceptación de CFE.</small>
    </section>}

    {def.id === 'solicitud' && e === 'en_preparacion' && <section className="kv-idc__decision">
      <h3>Preparar la solicitud</h3>
      <p>IDC genera la solicitud con los datos del cliente y del proyecto (datos ficticios). El cliente recibirá un aviso para revisarla y firmarla.</p>
      <button type="button" className="kvp-boton" onClick={() => { accionesDemo.prepararSolicitud(folio); onListo('Solicitud preparada y enviada al cliente para revisión y firma.'); }}><Send size={16} aria-hidden="true" /> Generar y enviar al cliente</button>
    </section>}
    {def.id === 'solicitud' && e === 'lista_para_firmar' && <p className="kv-suave">Esperando que el cliente revise, firme y suba la solicitud.</p>}

    {def.grupo === 'idc' && <section className="kv-idc__decision">
      <h3>{doc.versiones.length ? 'Sustituir archivo' : 'Cargar archivo'}</h3>
      <Cargador etiqueta={doc.versiones.length ? 'Sube una nueva versión (se conserva el historial)' : 'Sube el archivo técnico'} boton="Cargar" onEnviar={(a, f) => { accionesDemo.cargarTecnico(folio, def.id, a); if (f) registrarArchivoSubido(folio, def.id, doc.versiones.length + 1, f); onListo(`${def.corto}: archivo cargado (en revisión técnica). Márcalo disponible para que el cliente lo vea.`); }} />
      <div className="kv-idc__botones">
        {e === 'en_revision_tecnica' && <button type="button" className="kvp-boton" onClick={() => { accionesDemo.marcarDisponible(folio, def.id); onListo(`${def.corto} disponible. El cliente recibió un aviso y un correo simulado.`); }}><Check size={16} aria-hidden="true" /> Marcar como disponible</button>}
        {e === 'disponible' && <button type="button" className="kvp-boton kvp-boton--suave" onClick={() => { accionesDemo.marcarEnPreparacion(folio, def.id); onListo(`${def.corto} volvió a preparación.`); }}>Volver a preparación</button>}
      </div>
    </section>}

    <section className="kv-idc__decision">
      <h3>Comentario sin cambiar el estado</h3>
      <label>Mensaje visible para el cliente<textarea rows={2} value={nota} onChange={(ev) => setNota(ev.target.value)} /></label>
      <div className="kv-idc__botones"><button type="button" className="kvp-boton kvp-boton--suave" disabled={!nota.trim()} onClick={() => { accionesDemo.comentar(folio, def.id, nota.trim()); onListo('Comentario enviado a los avisos del cliente (simulado).'); }}><Send size={16} aria-hidden="true" /> Enviar comentario</button></div>
    </section>

    {doc.reportes.length > 0 && <section className="kv-idc__reportes"><h3>Reportes del cliente</h3>
      <ul>{doc.reportes.map((r) => <li key={r.fecha}><time>{fecha(r.fecha)}</time> {r.texto}</li>)}</ul></section>}

    <details className="kv-gr-acordeon"><summary>Historial de versiones</summary><div><Versiones def={def} doc={doc} onVer={setVer} activa={ver} /></div></details>
  </div>;
}
