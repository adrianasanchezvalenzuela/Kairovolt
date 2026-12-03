import { CircleCheck, CircleDashed, CircleDot, CircleSlash, MessageCircle, Sparkle, type LucideIcon } from 'lucide-react';
import { tonoEstado } from '@/application/solicitudes-vista';
import { NOMBRE_ESTADO, type EstadoComercial } from '@/domain/solicitudes/solicitud';

export const ICONO_ESTADO: Record<EstadoComercial, LucideIcon> = {
  nueva: Sparkle, en_evaluacion: CircleDashed, contactada: MessageCircle, en_seguimiento: CircleDot, convertida: CircleCheck, cerrada: CircleSlash,
};

export function EstadoSolicitud({ estado }: { estado: EstadoComercial }) {
  const I = ICONO_ESTADO[estado];
  return <span className={`kv-so-estado kv-so-estado--${tonoEstado[estado]}`}><I size={13} aria-hidden="true" />{NOMBRE_ESTADO[estado]}</span>;
}
