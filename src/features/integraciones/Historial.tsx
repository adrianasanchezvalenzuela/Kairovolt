/** Bitácora de sincronización (pasos) y, para administración, quién hizo cada acción según la auditoría. */
import { useCallback, useEffect, useState } from 'react';
import type { RegistroSincronizacion } from '@/application/integracion-admin';
import { ESTADO_OPERACION, nombreOperacion, SERVICIO_DE, type EstadoOperacion } from '@/application/operaciones-sync';
import { puede } from '@/domain/usuarios/permisos';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { integracionAdminRepositorio } from '@/infrastructure';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { Boton } from '@/components/ui/Boton';
import { EmptyState, LoadingState } from '@/components/ui/Estados';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { fechaHora } from './formato';

interface Fila { id: string; fecha: string; usuario: string | null; servicio: string; folio: string | null; operacion: string; resultado: EstadoOperacion | 'registrada'; detalle: string }
interface Evento { fecha: string; entidad: string; accion: string; folio: string | null; actor: string }

const deRegistro = (r: RegistroSincronizacion): Fila => ({
  id: r.id, fecha: r.creadoEn, usuario: null, servicio: SERVICIO_DE[r.destino] ?? r.destino, folio: r.folio, operacion: nombreOperacion(r.operacion),
  resultado: r.estado, detalle: [r.categoriaError, r.error].filter(Boolean).join(': '),
});
const deEvento = (e: Evento, i: number): Fila => ({
  id: `auditoria-${i}`, fecha: e.fecha, usuario: e.actor, servicio: e.entidad === 'zoho_vinculo' ? 'Supabase' : 'Zoho', folio: e.folio,
  operacion: e.accion.replaceAll('_', ' '), resultado: 'registrada', detalle: 'Auditoría',
});

export function Historial({ demo }: { demo: boolean }) {
  const { usuario } = useFuenteDatos();
  const admin = puede(usuario?.rol, 'gestionar_usuarios');
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({ servicio: '', folio: '', resultado: '', desde: '', hasta: '' });

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const pasos = (await integracionAdminRepositorio.registro()).map(deRegistro);
      let eventos: Fila[] = [];
      if (!demo && admin) {
        const r = await fetch('/api/admin/auditoria', { cache: 'no-store' });
        if (r.ok) eventos = ((await r.json()) as { eventos: Evento[] }).eventos.filter((e) => e.entidad.startsWith('zoho')).map(deEvento);
      }
      setFilas([...pasos, ...eventos].sort((a, b) => b.fecha.localeCompare(a.fecha)));
    } catch (e) {
      setFilas([]);
      setError(e instanceof Error ? e.message : 'No se pudo consultar la bitácora.');
    }
  }, [demo, admin]);
  useEffect(() => { void cargar(); }, [cargar]);

  const dia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Hermosillo' }).format(new Date(iso));
  const visibles = (filas ?? []).filter((x) => (!f.servicio || x.servicio === f.servicio) && (!f.folio || (x.folio ?? '').includes(f.folio.trim().toUpperCase()))
    && (!f.resultado || x.resultado === f.resultado) && (!f.desde || dia(x.fecha) >= f.desde) && (!f.hasta || dia(x.fecha) <= f.hasta));
  const campo = (k: keyof typeof f) => ({ id: `h-${k}`, value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });

  return <>
    <div className="kv-filtros">
      <div className="kv-campo"><label htmlFor="h-servicio">Servicio</label><select {...campo('servicio')}><option value="">Todos</option>{[...new Set((filas ?? []).map((x) => x.servicio))].map((s) => <option key={s}>{s}</option>)}</select></div>
      <div className="kv-campo"><label htmlFor="h-folio">Proyecto</label><input type="search" placeholder="Folio" {...campo('folio')} /></div>
      <div className="kv-campo"><label htmlFor="h-resultado">Resultado</label><select {...campo('resultado')}><option value="">Todos</option>{(['simulado', 'ok', 'omitido', 'error'] as const).map((r) => <option key={r} value={r}>{ESTADO_OPERACION[r].texto}</option>)}<option value="registrada">Registrada</option></select></div>
      <div className="kv-campo"><label htmlFor="h-desde">Desde</label><input type="date" {...campo('desde')} /></div>
      <div className="kv-campo"><label htmlFor="h-hasta">Hasta</label><input type="date" {...campo('hasta')} /></div>
      <Boton onClick={() => void cargar()}>Actualizar</Boton>
    </div>
    <p className="kv-suave">{demo ? 'Historial temporal de la demostración.' : `Pasos guardados en la bitácora. El usuario solo consta en la auditoría${admin ? '' : ', visible para administración'}; las simulaciones no se guardan.`}</p>
    {error && <AlertPanel tono="error">{error}</AlertPanel>}
    {!filas ? <LoadingState etiqueta="Consultando la bitácora…" />
      : visibles.length === 0 ? <EmptyState compacto titulo="Sin registros" descripcion={filas.length ? 'Ningún registro cumple los filtros.' : 'Todavía no hay pasos registrados.'} />
      : <ListaPaginada elementos={visibles} etiqueta="Bitácora de sincronización">
        {(pagina) => <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Bitácora de sincronización">
          <thead><tr><th scope="col">Fecha y hora</th><th scope="col">Usuario</th><th scope="col">Servicio</th><th scope="col">Proyecto</th><th scope="col">Operación</th><th scope="col">Resultado</th><th scope="col">Detalle</th><th scope="col">Identificador</th></tr></thead>
          <tbody>{pagina.map((x) => <tr key={x.id}>
            <td className="kv-mono kv-nowrap">{fechaHora(x.fecha)}</td><td>{x.usuario ?? <span className="kv-suave">No consta</span>}</td><td>{x.servicio}</td>
            <td className="kv-mono">{x.folio ?? '—'}</td><td>{x.operacion}</td>
            <td><StatusBadge tono={x.resultado === 'registrada' ? 'neutro' : ESTADO_OPERACION[x.resultado].tono} variante="suave">{x.resultado === 'registrada' ? 'Registrada' : ESTADO_OPERACION[x.resultado].texto}</StatusBadge></td>
            <td className="kv-suave">{x.detalle || '—'}</td><td className="kv-mono">{x.id.startsWith('auditoria') ? '—' : x.id.slice(0, 8)}</td>
          </tr>)}</tbody>
        </table></div>}
      </ListaPaginada>}
  </>;
}
