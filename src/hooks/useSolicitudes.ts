/**
 * Acceso a las solicitudes comerciales. En demostración usa el almacén ficticio del navegador; en modo real, el backend.
 * En modo real un fallo se muestra como fallo: nunca se sustituye por datos de ejemplo.
 */
import { useCallback, useEffect, useState } from 'react';
import { accionesSolicitudDemo, useSolicitudesDemo } from '@/demo/solicitudes-demo';
import { esRutaDemo } from '@/demo/modo';
import type { Encuesta, EventoCaptacion } from '@/domain/solicitudes/metricas';
import type { AccionSolicitud, Solicitud } from '@/domain/solicitudes/solicitud';

export interface CapacidadesZoho { vincular: boolean; crear: boolean; motivoVincular: string | null; motivoCrear: string | null }
export interface DatosSolicitudes {
  solicitudes: Solicitud[]; eventos: EventoCaptacion[]; encuestas: Encuesta[];
  persistencia: 'demo' | 'supabase' | 'memoria';
  zoho: CapacidadesZoho;
}
export interface FalloSolicitudes { titulo: string; detalle: string }
export type PeticionOportunidad = { modo: 'vincular'; tratoId: string } | { modo: 'crear' };

export interface FuenteSolicitudes {
  demo: boolean;
  datos: DatosSolicitudes | null;
  cargando: boolean;
  fallo: FalloSolicitudes | null;
  recargar(): void;
  accion(referencia: string, a: AccionSolicitud): Promise<void>;
  oportunidad(referencia: string, p: PeticionOportunidad): Promise<void>;
}

const ZOHO_DEMO: CapacidadesZoho = { vincular: false, crear: true, motivoVincular: 'En demostración no se consulta Zoho.', motivoCrear: null };
/** Avisa al menú lateral que el número de solicitudes nuevas pudo cambiar. */
const EVENTO_CAMBIO = 'kairovolt:solicitudes';
const CABECERAS = { 'content-type': 'application/json', 'x-requested-with': 'kairovolt' };

type Respuesta = { ok: true; datos: DatosSolicitudes } | { ok: false; fallo: FalloSolicitudes };

export async function consultarSolicitudes(signal?: AbortSignal): Promise<Respuesta> {
  const fallo = (titulo: string, detalle: string): Respuesta => ({ ok: false, fallo: { titulo, detalle } });
  try {
    const r = await fetch('/api/admin/solicitudes', { cache: 'no-store', signal });
    const cuerpo = await r.json().catch(() => null) as (DatosSolicitudes & { error?: string; detalle?: string }) | null;
    if (r.status === 401 || r.status === 403) return fallo('Sin permiso', 'Inicia sesión con un rol que gestione el portal para ver las solicitudes.');
    if (cuerpo?.error === 'sin_tabla') return fallo('Base de datos pendiente de preparar', cuerpo.detalle ?? 'Falta aplicar la migración 018.');
    if (cuerpo?.error === 'sin_persistencia') return fallo('Sin almacenamiento configurado', cuerpo.detalle ?? '');
    if (!r.ok || !cuerpo || !Array.isArray(cuerpo.solicitudes)) return fallo('No se pudieron consultar las solicitudes', cuerpo?.detalle ?? `El servidor respondió ${r.status}.`);
    return { ok: true, datos: cuerpo };
  } catch {
    return fallo('Sin conexión con el servidor', 'No se pudo contactar al backend de KairóVolt.');
  }
}

async function enviar(ruta: string, cuerpo: unknown) {
  const r = await fetch(ruta, { method: 'POST', headers: CABECERAS, body: JSON.stringify(cuerpo) }).catch(() => null);
  if (!r) throw new Error('Sin conexión con el servidor: no se guardó el cambio.');
  if (!r.ok) {
    const e = await r.json().catch(() => null) as { detalle?: string } | null;
    throw new Error(e?.detalle ?? (r.status === 403 ? 'Tu rol no puede realizar esta acción.' : 'No se guardó el cambio.'));
  }
}

export function useSolicitudes(): FuenteSolicitudes {
  const demo = esRutaDemo();
  const deDemo = useSolicitudesDemo();
  const [real, setReal] = useState<{ datos: DatosSolicitudes | null; fallo: FalloSolicitudes | null; cargando: boolean }>({ datos: null, fallo: null, cargando: !demo });
  const [version, setVersion] = useState(0);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (demo) return;
    const control = new AbortController();
    setReal((x) => ({ ...x, cargando: true }));
    void consultarSolicitudes(control.signal).then((r) => {
      if (control.signal.aborted) return;
      setReal(r.ok ? { datos: r.datos, fallo: null, cargando: false } : { datos: null, fallo: r.fallo, cargando: false });
    });
    return () => control.abort();
  }, [demo, version]);

  const escribir = useCallback(async (enDemo: () => void, ruta: string, cuerpo: unknown) => {
    if (demo) { enDemo(); return; }
    try { await enviar(ruta, cuerpo); }
    finally { recargar(); window.dispatchEvent(new Event(EVENTO_CAMBIO)); }
  }, [demo, recargar]);

  return {
    demo,
    datos: demo ? { ...deDemo, persistencia: 'demo', zoho: ZOHO_DEMO } : real.datos,
    cargando: !demo && real.cargando,
    fallo: demo ? null : real.fallo,
    recargar,
    accion: (ref, a) => escribir(() => accionesSolicitudDemo.aplicar(ref, a), `/api/admin/solicitudes/${encodeURIComponent(ref)}/accion`, a),
    oportunidad: (ref, p) => escribir(() => accionesSolicitudDemo.oportunidad(ref), `/api/admin/solicitudes/${encodeURIComponent(ref)}/oportunidad`, { ...p, confirmar: true }),
  };
}

/** Solicitudes nuevas sin atender, para el menú. null = no disponible (no se muestra contador). */
export function useSolicitudesNuevas(permitido: boolean, ruta: string): number | null {
  const demo = esRutaDemo();
  const { solicitudes } = useSolicitudesDemo();
  const [real, setReal] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const f = () => setVersion((v) => v + 1);
    window.addEventListener(EVENTO_CAMBIO, f);
    return () => window.removeEventListener(EVENTO_CAMBIO, f);
  }, []);
  useEffect(() => {
    if (demo || !permitido) { setReal(null); return; }
    const control = new AbortController();
    void consultarSolicitudes(control.signal).then((r) => { if (!control.signal.aborted) setReal(r.ok ? r.datos.solicitudes.filter((s) => s.estado === 'nueva').length : null); });
    return () => control.abort();
  }, [demo, permitido, ruta, version]);
  return demo ? solicitudes.filter((s) => s.estado === 'nueva').length : real;
}
