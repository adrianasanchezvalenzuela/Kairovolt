/** Piezas comunes de las tres vistas de Proyectos. */
import { AlertTriangle, CircleCheck, CircleDashed, Clock3, MessageSquareWarning, OctagonAlert, type LucideIcon } from 'lucide-react';
import { NOMBRE_COMPUERTA, ORDEN_COMPUERTAS, type CompuertaId } from '@/domain/compuertas/compuerta';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { ProyectoVista } from './ProyectoVista';

/** Nombres cortos; el nombre oficial del catálogo acompaña como ayuda o subtítulo. */
export const NOMBRE_CORTO: Record<string, string> = { G0: 'Prefactibilidad', G1: 'Documentación', G2: 'Validación', G3: 'Interconexión', Completo: 'Concluido' };
export const nombreOficial = (e: string) => NOMBRE_COMPUERTA[e as CompuertaId] ?? 'Trámite concluido';

/** El año solo se escribe cuando no es el actual. */
export const fechaCorta = (iso: string) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', ...(Number(iso.slice(0, 4)) !== new Date().getFullYear() && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(iso.slice(0, 10) + 'T12:00:00Z'));

/** Posición dentro del proceso (etapa actual), no un porcentaje de avance. */
export function Etapa({ etapa }: { etapa?: string | undefined }) {
  if (!etapa) return <span className="kv-pr-suave">—</span>;
  const posicion = etapa === 'Completo' ? ORDEN_COMPUERTAS.length : ORDEN_COMPUERTAS.indexOf(etapa as CompuertaId);
  const descripcion = etapa === 'Completo' ? 'Trámite concluido' : `Etapa actual ${etapa}, ${posicion + 1} de ${ORDEN_COMPUERTAS.length}: ${nombreOficial(etapa)}`;
  return <span className="kv-pr-etapa" title={descripcion}>
    <span className="kv-pr-etapa__nombre">{etapa !== 'Completo' && <span className="kv-mono">{etapa} </span>}{NOMBRE_CORTO[etapa] ?? etapa}</span>
    <span className="kv-pr-pasos" role="img" aria-label={descripcion}>{ORDEN_COMPUERTAS.map((c, n) => <i key={c} className={n < posicion ? 'pasada' : n === posicion ? 'actual' : undefined} />)}</span>
  </span>;
}

export function Expediente({ p, sufijo = 'obligatorios' }: { p: ProyectoVista; sufijo?: string }) {
  if (!p.avance) return <span className="kv-pr-suave">Expediente no disponible</span>;
  if (p.avance.total === 0) return <span className="kv-pr-suave">Sin requisitos aplicables</span>;
  return <ProgressBar valor={p.avance.recibidos} total={p.avance.total} etiqueta={`Expediente de ${p.nombre}: requisitos obligatorios cumplidos`}
    texto={`${p.avance.recibidos}/${p.avance.total} ${sufijo}`.trim()} />;
}

function Marca({ Icono, tono, children }: { Icono: LucideIcon; tono: 'error' | 'alerta' | 'ok' | 'neutro'; children: string }) {
  return <span className={`kv-pr-marca kv-pr-marca--${tono}`}><Icono size={13} aria-hidden="true" />{children}</span>;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Bloqueantes, observaciones y atrasos. «No evaluable» nunca se muestra como cero. */
export function Alertas({ p, corto = false }: { p: ProyectoVista; corto?: boolean }) {
  const { abiertas, vencidas } = p.observaciones;
  return <span className="kv-pr-marcas">
    {p.bloqueantes === null ? <Marca Icono={CircleDashed} tono="neutro">Bloqueantes no evaluables</Marca>
      : p.bloqueantes === undefined || (p.bloqueantes === 0 && p.estado?.texto === 'Sin bloqueantes') ? null
        : p.bloqueantes > 0 ? <Marca Icono={OctagonAlert} tono="error">{plural(p.bloqueantes, 'bloqueante', 'bloqueantes')}</Marca>
          : <Marca Icono={CircleCheck} tono="neutro">Sin bloqueantes</Marca>}
    {abiertas > 0 && <Marca Icono={MessageSquareWarning} tono="neutro">{corto ? `${abiertas} obs.` : plural(abiertas, 'observación abierta', 'observaciones abiertas')}</Marca>}
    {vencidas > 0 && <Marca Icono={AlertTriangle} tono="alerta">{plural(vencidas, 'vencida', 'vencidas')}</Marca>}
    {(p.actividadesAtrasadas ?? 0) > 0 && <Marca Icono={Clock3} tono="alerta">{plural(p.actividadesAtrasadas!, corto ? 'atraso' : 'actividad atrasada', corto ? 'atrasos' : 'actividades atrasadas')}</Marca>}
  </span>;
}

export function Compromiso({ p }: { p: ProyectoVista }) {
  const x = p.proxima;
  if (!x) return null;
  return <span className="kv-pr-compromiso">{x.responsable ?? 'Sin responsable'}{x.fecha ? <> · <span className={x.atrasada ? 'kv-pr-atraso' : undefined}>{x.atrasada ? 'Venció ' : 'Compromiso '}{fechaCorta(x.fecha)}</span></> : null}</span>;
}
