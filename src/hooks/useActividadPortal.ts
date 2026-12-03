/**
 * Lo que llega desde el portal: documentos recibidos, citas próximas y consultas nuevas.
 * `null` = cargando; `{ nota }` = la fuente no está disponible (nunca se sustituye por datos de ejemplo en modo real).
 */
import { useEffect, useState } from 'react';
import { fechaHoyHermosillo, ESTADOS_CITA_ACTIVOS, type CitaPortal } from '@/domain/citas/cita';
import { leerExpedienteDemo, DOCUMENTOS_DEMO, FOLIOS_DEMO_DOCUMENTAL, definicion } from '@/demo/expediente-demo';
import { useSolicitudesDemo } from '@/demo/solicitudes-demo';
import { consultarSolicitudes } from '@/hooks/useSolicitudes';
import { PENDIENTES } from '@/domain/solicitudes/metricas';
import type { Solicitud } from '@/domain/solicitudes/solicitud';
import { esRutaDemo } from '@/demo/modo';

export interface DocumentoRecibido { id: string; folio: string; documento: string; fecha: string; pendiente: boolean }
export interface ConsultaNueva { id: string; nombre: string; fecha: string; esperaIdc: boolean }
export type Fuente<T> = T[] | { nota: string } | null;

function recibidosDemo(): DocumentoRecibido[] {
  return FOLIOS_DEMO_DOCUMENTAL.flatMap((folio) => {
    const e = leerExpedienteDemo(folio);
    return DOCUMENTOS_DEMO.flatMap((d) => {
      const doc = e.docs[d.id];
      const v = doc?.versiones.filter((x) => x.autor === 'cliente').at(-1);
      return v ? [{ id: `${folio}:${d.id}`, folio, documento: definicion(d.id)!.corto, fecha: v.fecha, pendiente: doc!.estado === 'en_revision' }] : [];
    });
  }).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

const consultasAbiertas = (s: readonly Solicitud[]): ConsultaNueva[] => s.filter((x) => x.estado !== 'cerrada' && x.estado !== 'convertida')
  .map((x) => ({ id: x.referencia, nombre: x.nombre, fecha: x.creadaEn, esperaIdc: PENDIENTES.includes(x.estado) }))
  .sort((a, b) => b.fecha.localeCompare(a.fecha));

export function useActividadPortal(puedeGestionar: boolean) {
  const demo = esRutaDemo();
  const { solicitudes } = useSolicitudesDemo();
  const [consultasReales, setConsultasReales] = useState<Fuente<ConsultaNueva>>(null);
  useEffect(() => {
    if (demo) return;
    const control = new AbortController();
    void consultarSolicitudes(control.signal).then((r) => { if (!control.signal.aborted) setConsultasReales(r.ok ? consultasAbiertas(r.datos.solicitudes) : { nota: `${r.fallo.titulo}. ${r.fallo.detalle}`.trim() }); });
    return () => control.abort();
  }, [demo]);
  const [citas, setCitas] = useState<Fuente<CitaPortal>>(null);
  const [recibidos, setRecibidos] = useState<Fuente<DocumentoRecibido>>(null);

  useEffect(() => {
    let vigente = true;
    const sinPermiso = { nota: 'Inicia sesión con un rol que gestione el portal para ver esta información.' };
    if (!demo && !puedeGestionar) { setCitas(sinPermiso); setRecibidos(sinPermiso); return; }
    fetch('/api/admin/citas', { cache: 'no-store' })
      .then(async (r) => { if (!r.ok) throw new Error(); return (await r.json() as { citas: CitaPortal[] }).citas; })
      .then((c) => {
        const hoy = fechaHoyHermosillo(Date.now());
        if (vigente) setCitas(c.filter((x) => ESTADOS_CITA_ACTIVOS.includes(x.estado) && x.fecha >= hoy).sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio)));
      })
      .catch(() => { if (vigente) setCitas({ nota: 'No se pudo consultar la agenda.' }); });
    if (demo) setRecibidos(recibidosDemo());
    else {
      fetch('/api/admin/revision/recepciones', { cache: 'no-store' })
        .then(async (r) => { if (!r.ok) throw new Error(); return (await r.json() as { recepciones: { id: string; folio: string; documento_nombre: string; creado_en: string; estado: string }[] }).recepciones; })
        .then((f) => { if (vigente) setRecibidos(f.map((x) => ({ id: x.id, folio: x.folio, documento: x.documento_nombre, fecha: x.creado_en, pendiente: x.estado === 'recibido' || x.estado === 'en_revision' }))); })
        .catch(() => { if (vigente) setRecibidos({ nota: 'No se pudieron consultar las recepciones del portal.' }); });
    }
    return () => { vigente = false; };
  }, [demo, puedeGestionar]);

  return { citas, recibidos, consultas: demo ? consultasAbiertas(solicitudes) : consultasReales };
}
