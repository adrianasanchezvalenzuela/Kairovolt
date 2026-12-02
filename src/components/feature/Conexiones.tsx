import { useState } from 'react';
import { SERVICIOS, type Conexion, type ResultadoVerificacion } from '@/application/conexiones';
import { integracionAdminRepositorio } from '@/infrastructure';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Boton } from '@/components/ui/Boton';
import { StatusBadge } from '@/components/ui/StatusBadge';

const nivel = (v: boolean | null) => (v === null ? <span className="kv-suave">Sin comprobar</span> : <StatusBadge tono={v ? 'ok' : 'error'} variante="suave">{v ? 'Sí' : 'No'}</StatusBadge>);
const fecha = (iso: string) => new Date(iso).toLocaleString('es-MX', { timeZone: 'America/Hermosillo', dateStyle: 'medium', timeStyle: 'short' });

/** Centro de conexiones. En la demostración no se comprueba nada porque no hay a qué conectarse. */
export function Conexiones({ demo, autorizado }: { demo: boolean; autorizado: boolean }) {
  const [resultado, setResultado] = useState<ResultadoVerificacion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const comprobar = async () => {
    setCargando(true);
    setError(null);
    try {
      setResultado(await integracionAdminRepositorio.verificar());
    } catch (e) {
      setResultado(null);
      setError(e instanceof Error ? e.message : 'No se pudo comprobar.');
    } finally {
      setCargando(false);
    }
  };

  const filas: readonly (Partial<Conexion> & (typeof SERVICIOS)[number])[] = resultado?.conexiones ?? SERVICIOS;

  return (
    <section className="kv-seccion" aria-labelledby="conexiones">
      <div className="kv-seccion__cab">
        <h2 id="conexiones">Conexiones</h2>
        {demo
          ? <p>Demostración: ningún servicio externo se consulta, escribe ni envía.</p>
          : <p>{resultado ? <>Última comprobación: <span className="kv-mono">{fecha(resultado.comprobadoEn)}</span> (hora de Hermosillo).</> : 'Todavía no se ha comprobado. La comprobación solo lee.'}</p>}
        {!demo && autorizado && <Boton variante="primario" cargando={cargando} onClick={() => void comprobar()}>Comprobar conexiones</Boton>}
      </div>
      {error && <AlertPanel tono="error" onCerrar={() => setError(null)}>{error}</AlertPanel>}
      <ul className="kv-conexiones">
        {filas.map((c) => (
          <li key={c.id}>
            <h3>{c.nombre}{demo
              ? <StatusBadge tono="neutro">Simulado en demostración</StatusBadge>
              : c.configurado === undefined ? <StatusBadge tono="neutro">Sin comprobar</StatusBadge>
              : !c.configurado ? <StatusBadge tono="alerta">Pendiente de configuración</StatusBadge>
              : c.lecturaVerificada ? <StatusBadge tono="ok">Lectura verificada</StatusBadge>
              : c.autenticado === false || c.lecturaVerificada === false ? <StatusBadge tono="error">Con error</StatusBadge>
              : <StatusBadge tono="info">Configurado, sin verificar</StatusBadge>}</h3>
            <p className="kv-suave">{c.proposito}</p>
            {!demo && c.configurado !== undefined && (
              <dl className="kv-dato">
                <dt>Configurado</dt><dd>{nivel(c.configurado)}</dd>
                <dt>Autenticado</dt><dd>{nivel(c.autenticado ?? null)}</dd>
                <dt>Lectura verificada</dt><dd>{nivel(c.lecturaVerificada ?? null)}</dd>
                <dt>Escritura verificada</dt><dd>{c.ultimaEscritura ? <span className="kv-mono">{fecha(c.ultimaEscritura)}</span> : <span className="kv-suave">Sin registro</span>}</dd>
              </dl>
            )}
            {!demo && c.detalle && <p>{c.detalle}</p>}
            {c.capacidades.length > 0 && <p><strong>Capacidades implementadas:</strong> {c.capacidades.join(' · ')}</p>}
            {!demo && c.pendientes && c.pendientes.length > 0 && <p><strong>Pendiente:</strong> {c.pendientes.join(' · ')}</p>}
            {demo && c.capacidades.length === 0 && <p>Sin integración implementada.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
