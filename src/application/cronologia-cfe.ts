/**
 * Cronología obra terminada → interconexión. Solo usa fechas registradas: lo planeado se marca como planeado y la atribución
 * de tiempos exige un responsable escrito en la fuente.
 */
import { diasEntre } from '@/domain/fechas/fechas';
import type { HitoProyecto, TipoHito } from '@/domain/entidades/hito';
import type { Proyecto } from '@/domain/proyecto/proyecto';
import { diasHabiles } from '@/domain/tiempos/tiempos';

export type EstadoPaso = 'confirmada' | 'planeada' | 'sin_dato';
export type Parte = 'IDC' | 'Cliente' | 'CFE' | 'Tercero' | 'Sin evidencia';

export function parteDe(responsable: string | null | undefined): Parte {
  const r = (responsable ?? '').toLowerCase();
  if (/cfe/.test(r)) return 'CFE';
  if (/cliente/.test(r)) return 'Cliente';
  if (/uvie|uiie|unidad de verificaci/.test(r)) return 'Tercero';
  if (/idc|coordinaci|proyectista|supervisor|ingenier/.test(r)) return 'IDC';
  return 'Sin evidencia';
}

export interface PasoCfe {
  id: string; etiqueta: string; estado: EstadoPaso; fecha: string | null; responsable: string | null;
  /** Días desde el paso confirmado anterior; el primer paso abierto acumula hasta hoy (`enCurso`). */
  naturales: number | null; habiles: number | null; enCurso: boolean; parte: Parte;
}

/** Orden de referencia. `tipo: null` = la fuente todavía no registra ese paso: se muestra sin información y no reparte tiempos. */
const PASOS: readonly { id: string; etiqueta: string; tipo: TipoHito | null }[] = [
  { id: 'obra', etiqueta: 'Obra terminada', tipo: 'obra_terminada' },
  { id: 'preparacion', etiqueta: 'Preparación documental', tipo: 'validacion_g2' },
  { id: 'ingreso', etiqueta: 'Ingreso de solicitud a CFE', tipo: 'ingreso_cfe' },
  { id: 'uvie', etiqueta: 'Verificación UVIE (cuando corresponda)', tipo: 'dictamen_uvie' },
  { id: 'respuesta', etiqueta: 'Respuesta de CFE', tipo: null },
  { id: 'contrato', etiqueta: 'Formalización de contratos', tipo: 'contrato_firmado' },
  { id: 'medidor', etiqueta: 'Instalación del medidor', tipo: null },
  { id: 'interconexion', etiqueta: 'Interconexión completada', tipo: 'interconexion' },
];

export function cronologiaCfe(p: Proyecto, hoy: string): PasoCfe[] {
  const hito = (t: TipoHito | null): HitoProyecto | undefined => (t === null ? undefined : p.hitos?.find((h) => h.tipo === t));
  let anterior: string | null = null;
  let abierto = false;
  return PASOS.map((def): PasoCfe => {
    const h = hito(def.tipo);
    const base = { id: def.id, etiqueta: def.etiqueta, responsable: h?.responsable ?? null, parte: parteDe(h?.responsable) };
    if (h?.finReal) {
      const previo: string | null = anterior;
      anterior = h.finReal;
      return { ...base, estado: 'confirmada', fecha: h.finReal, naturales: previo ? diasEntre(previo, h.finReal) : null, habiles: previo ? diasHabiles(previo, h.finReal) : null, enCurso: false };
    }
    if (def.tipo === null) return { ...base, estado: 'sin_dato', fecha: null, naturales: null, habiles: null, enCurso: false };
    const corre: boolean = !abierto && anterior !== null;
    abierto = true;
    return { ...base, estado: h ? 'planeada' : 'sin_dato', fecha: h?.finPlan ?? null, naturales: corre ? diasEntre(anterior!, hoy) : null, habiles: corre ? diasHabiles(anterior!, hoy) : null, enCurso: corre };
  });
}

/** Cómo se presenta un paso: una fecha planeada que ya pasó sin terminación registrada necesita verificarse. */
export type EstadoVisible = 'completado' | 'planeada' | 'por_verificar' | 'sin_dato';
export const estadoVisible = (p: Pick<PasoCfe, 'estado' | 'fecha'>, hoy: string): EstadoVisible =>
  p.estado === 'confirmada' ? 'completado' : p.estado === 'sin_dato' || p.fecha === null ? 'sin_dato' : p.fecha < hoy ? 'por_verificar' : 'planeada';

/** Días naturales atribuidos a cada parte según el responsable registrado del paso que cierra el tramo. */
export function tiemposPorParte(pasos: readonly PasoCfe[]): { parte: Parte; dias: number }[] {
  const suma = new Map<Parte, number>();
  for (const p of pasos) if (p.naturales !== null && p.naturales > 0) suma.set(p.parte, (suma.get(p.parte) ?? 0) + p.naturales);
  return [...suma].map(([parte, dias]) => ({ parte, dias })).sort((a, b) => b.dias - a.dias);
}
