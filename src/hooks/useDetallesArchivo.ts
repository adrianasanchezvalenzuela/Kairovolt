/**
 * Fecha de recepción, motivo de corrección y versiones de cada archivo. En demostración salen del expediente ficticio
 * compartido con el portal; en modo real, de la consulta de recepciones que ya existe (solo lectura).
 */
import { useEffect, useMemo, useState } from 'react';
import { detallesDemo, detallesRecepciones, type DetallesArchivo, type RecepcionResumen } from '@/application/documentos-vista';
import { FOLIOS_DEMO_DOCUMENTAL, leerExpedienteDemo } from '@/demo/expediente-demo';
import { esRutaDemo } from '@/demo/modo';

const VACIO: DetallesArchivo = new Map();

/** `version` cambia cuando se recarga la cartera, para volver a leer la demostración. */
export function useDetallesArchivo(puedeConsultar: boolean, version: unknown): { detalles: DetallesArchivo; nota: string | null } {
  const demo = esRutaDemo();
  const deDemo = useMemo(() => (demo ? detallesDemo(FOLIOS_DEMO_DOCUMENTAL, leerExpedienteDemo) : VACIO), [demo, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const [real, setReal] = useState<{ detalles: DetallesArchivo; nota: string | null }>({ detalles: VACIO, nota: null });

  useEffect(() => {
    if (demo) return;
    if (!puedeConsultar) { setReal({ detalles: VACIO, nota: 'Tu rol no consulta las recepciones del portal: no se muestran fechas de recepción ni motivos.' }); return; }
    const control = new AbortController();
    fetch('/api/admin/revision/recepciones', { cache: 'no-store', signal: control.signal })
      .then(async (r) => { if (!r.ok) throw new Error(); return await r.json() as { recepciones: RecepcionResumen[]; hayMas?: boolean }; })
      .then((r) => setReal({ detalles: detallesRecepciones(r.recepciones, !r.hayMas), nota: null }))
      .catch(() => { if (!control.signal.aborted) setReal({ detalles: VACIO, nota: 'No se pudieron consultar las recepciones del portal: faltan fechas de recepción y motivos.' }); });
    return () => control.abort();
  }, [demo, puedeConsultar]);

  return demo ? { detalles: deDemo, nota: null } : real;
}
