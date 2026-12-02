/**
 * Agenda del panel IDC en demostración: usa las MISMAS rutas administrativas de citas que el panel real
 * (`/api/admin/citas`), atendidas aquí por el backend demo del navegador, que comparte almacén con el portal.
 */
import { useCallback, useEffect, useState } from 'react';
import { ESTADOS_CITA_ACTIVOS, type AccionIdcCita, type CitaPortal, type ConfigAgendaIDC } from '@/domain/citas/cita';
import { CLAVE_ESTADO_DEMO } from '@/demo/modo';

const CABECERAS = { 'Content-Type': 'application/json', 'X-Requested-With': 'kairovolt' };

export interface CambioCita { nuevaFecha?: string; nuevaHoraInicio?: string; motivo?: string; ubicacionAutorizada?: string }

export const citaPendiente = (c: CitaPortal) => ESTADOS_CITA_ACTIVOS.includes(c.estado) && c.estado !== 'confirmada' && c.estado !== 'reprogramada';

async function pedir(ruta: string, metodo: 'POST' | 'PATCH', cuerpo: unknown) {
  const r = await fetch(ruta, { method: metodo, headers: CABECERAS, body: JSON.stringify(cuerpo) });
  if (!r.ok) {
    const d = await r.json().catch(() => ({})) as { detalle?: string };
    throw new Error(d.detalle ?? 'No se pudo completar la operación.');
  }
}

export function useAgendaDemo() {
  const [datos, setDatos] = useState<{ citas: CitaPortal[]; config: ConfigAgendaIDC } | null>(null);
  const [error, setError] = useState('');
  const cargar = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/citas', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      setDatos(await r.json() as { citas: CitaPortal[]; config: ConfigAgendaIDC });
      setError('');
    } catch {
      setError('No se pudo consultar la agenda de demostración.');
    }
  }, []);
  useEffect(() => {
    void cargar();
    const alCambiar = (e: StorageEvent) => { if (e.key === CLAVE_ESTADO_DEMO) void cargar(); };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, [cargar]);

  const ejecutar = async (f: () => Promise<void>) => {
    setError('');
    try { await f(); await cargar(); return true; } catch (e) { setError(e instanceof Error ? e.message : 'Error inesperado.'); return false; }
  };
  return {
    datos,
    error,
    accion: (id: string, accion: AccionIdcCita, cambio: CambioCita) => ejecutar(() => pedir('/api/admin/citas/' + encodeURIComponent(id) + '/accion', 'POST', { accion, ...cambio })),
    configurar: (cambios: Partial<ConfigAgendaIDC>) => ejecutar(() => pedir('/api/admin/citas/config', 'PATCH', cambios)),
  };
}

export type AgendaDemo = ReturnType<typeof useAgendaDemo>;
