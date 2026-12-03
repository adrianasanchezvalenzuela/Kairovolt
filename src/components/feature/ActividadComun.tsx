import { CircleCheck, CircleDashed, Clock3, TriangleAlert, type LucideIcon } from 'lucide-react';
import { TEXTO_ACTIVIDAD } from '@/application/cronograma-vista';
import type { EstadoActividad } from '@/domain/cronograma/actividad';

export const ICONO_ACTIVIDAD: Record<EstadoActividad, LucideIcon> = { atrasada: TriangleAlert, en_curso: Clock3, pendiente: CircleDashed, completada: CircleCheck };

export function EstadoDeActividad({ estado }: { estado: EstadoActividad }) {
  const I = ICONO_ACTIVIDAD[estado];
  return <span className={`kv-cr-estado kv-cr-estado--${estado}`}><I size={13} aria-hidden="true" />{TEXTO_ACTIVIDAD[estado]}</span>;
}
