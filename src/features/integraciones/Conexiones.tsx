import { useState } from 'react';
import { Briefcase, Database, FolderOpen, KanbanSquare, Mail, MessageCircle, type LucideIcon } from 'lucide-react';
import type { Conexion, IdServicio } from '@/application/conexiones';
import { integracionAdminRepositorio } from '@/infrastructure';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Boton } from '@/components/ui/Boton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { fechaHora } from './formato';

const TARJETAS: readonly { id: string; nombre: string; proposito: string; Icono: LucideIcon; servicios: IdServicio[] }[] = [
  { id: 'crm', nombre: 'Zoho CRM', proposito: 'Tratos, clientes y observaciones.', Icono: Briefcase, servicios: ['zoho_crm'] },
  { id: 'projects', nombre: 'Zoho Projects', proposito: 'Proyectos, compuertas y actividades.', Icono: KanbanSquare, servicios: ['zoho_projects'] },
  { id: 'workdrive', nombre: 'Zoho WorkDrive', proposito: 'Carpetas documentales por folio.', Icono: FolderOpen, servicios: ['zoho_workdrive'] },
  { id: 'supabase', nombre: 'Supabase', proposito: 'Accesos, expediente y datos complementarios.', Icono: Database, servicios: ['supabase_auth', 'supabase_db', 'supabase_storage'] },
  { id: 'correo', nombre: 'Correo electrónico', proposito: 'Avisos del portal al cliente.', Icono: Mail, servicios: ['correo'] },
];

/** Resume varios niveles: falla si uno falla, verificado solo si todos los comprobables lo están. */
const unir = (valores: (boolean | null)[]): boolean | null => {
  const v = valores.filter((x): x is boolean => x !== null);
  return v.length === 0 ? null : v.every(Boolean);
};

const Nivel = ({ v, si, no }: { v: boolean | null; si: string; no: string }) =>
  v === null ? <span className="kv-suave">Pendiente</span> : <StatusBadge tono={v ? 'ok' : 'error'} variante="suave">{v ? si : no}</StatusBadge>;

interface Comprobacion { en: string; conexiones: Conexion[] }

export function Conexiones({ demo }: { demo: boolean }) {
  const [hechas, setHechas] = useState<Record<string, Comprobacion>>({});
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const comprobar = async (id: string, servicios: IdServicio[]) => {
    setOcupada(id);
    setErrores(({ [id]: _omitido, ...resto }) => resto);
    try {
      const r = await integracionAdminRepositorio.verificar(servicios);
      setHechas((h) => ({ ...h, [id]: { en: r.comprobadoEn, conexiones: r.conexiones } }));
    } catch (e) {
      setErrores((x) => ({ ...x, [id]: e instanceof Error ? e.message : 'No se pudo comprobar.' }));
    } finally {
      setOcupada(null);
    }
  };

  return (
    <>
      <ul className="kv-conexiones">
        {TARJETAS.map(({ id, nombre, proposito, Icono, servicios }) => {
          const hecha = hechas[id];
          const cs = hecha?.conexiones ?? [];
          const configurado = hecha ? cs.every((c) => c.configurado) : null;
          const lectura = unir(cs.map((c) => c.lecturaVerificada));
          const escritura = cs.map((c) => c.ultimaEscritura).filter((x): x is string => x !== null).sort().at(-1);
          const fallo = cs.find((c) => c.detalle && (c.lecturaVerificada === false || c.autenticado === false));
          const pendientes = [...new Set(cs.flatMap((c) => c.pendientes))];
          return (
            <li key={id}>
              <div className="kv-conexion__cab">
                <span className="kv-conexion__icono" aria-hidden="true"><Icono size={18} /></span>
                <div><h3>{nombre}</h3><p className="kv-suave">{proposito}</p></div>
                {demo ? <StatusBadge tono="neutro">Simulación</StatusBadge>
                  : !hecha ? <StatusBadge tono="neutro">Sin comprobar</StatusBadge>
                  : configurado === false ? <StatusBadge tono="alerta">Falta configurar</StatusBadge>
                  : lectura ? <StatusBadge tono="ok">Operativo (lectura)</StatusBadge>
                  : fallo ? <StatusBadge tono="error">Con error</StatusBadge>
                  : <StatusBadge tono="info">Sin verificar</StatusBadge>}
              </div>
              <dl className="kv-conexion__niveles">
                <dt>Configuración</dt><dd>{hecha ? <Nivel v={configurado} si="Completa" no="Incompleta" /> : <span className="kv-suave">Sin comprobar</span>}</dd>
                <dt>Autenticación</dt><dd><Nivel v={unir(cs.map((c) => c.autenticado))} si="Verificada" no="Rechazada" /></dd>
                <dt>Lectura</dt><dd><Nivel v={lectura} si="Verificada" no="Falló" /></dd>
                <dt>Escritura</dt><dd>{escritura ? <span className="kv-mono">{fechaHora(escritura)}</span> : <span className="kv-suave">Pendiente</span>}</dd>
                <dt>Comprobado</dt><dd>{hecha ? <span className="kv-mono">{fechaHora(hecha.en)}</span> : <span className="kv-suave">Nunca</span>}</dd>
              </dl>
              {fallo && <p className="kv-conexion__error" role="alert">{fallo.nombre}: {fallo.detalle}</p>}
              {errores[id] && <AlertPanel tono="error">{errores[id]}</AlertPanel>}
              {pendientes.length > 0 && <ul className="kv-conexion__pasos">{pendientes.map((p) => <li key={p}>{p}</li>)}</ul>}
              <div className="kv-conexion__pie">
                <Boton tamano="sm" variante="primario" cargando={ocupada === id} disabled={demo || ocupada !== null} title={demo ? 'En la demostración no hay servicios que comprobar' : 'Solo lectura'} onClick={() => void comprobar(id, servicios)}>Comprobar conexión</Boton>
              </div>
              <details>
                <summary>Ver detalles</summary>
                {!hecha ? <p className="kv-suave">{demo ? 'La demostración usa datos ficticios locales.' : 'Comprueba la conexión para ver el detalle.'}</p> : (
                  <ul className="kv-conexion__detalle">
                    {cs.flatMap((c) => [
                      ...(servicios.length > 1 || c.detalles.length === 0 ? [{ nombre: c.nombre, ok: c.lecturaVerificada, nota: c.configurado ? c.detalle : 'Sin configurar' }] : []),
                      ...c.detalles,
                    ]).map((d) => (
                      <li key={d.nombre}><span>{d.nombre}</span><Nivel v={d.ok} si="Correcto" no="Falló" />{d.nota && <small>{d.nota}</small>}</li>
                    ))}
                  </ul>
                )}
              </details>
            </li>
          );
        })}
      </ul>
      <section className="kv-seccion">
        <div className="kv-seccion__cab"><h2>Funcionalidades futuras</h2></div>
        <p className="kv-suave kv-conexion__futuro"><MessageCircle size={16} aria-hidden="true" /> WhatsApp: no está implementado; requiere una cuenta oficial de WhatsApp Business.</p>
      </section>
    </>
  );
}
