/**
 * Relación entre un proyecto de Zoho Projects y su expediente KairóVolt. Solo cuentan el folio y los identificadores
 * externos: un nombre parecido nunca vincula.
 */
export type EstadoVinculo = 'vinculado' | 'sin_vincular' | 'sin_folio' | 'conflicto' | 'sin_comprobar';

export interface ReferenciaProyecto { folio: string; idExterno: string }

export interface ProyectoVinculado {
  zohoId: string;
  nombre: string;
  folio: string | null;
  cliente: string | null;
  /** 'G0'…'G3', 'Completo', o null si el proyecto no tiene tareas de compuerta. */
  compuerta: string | null;
  responsable: string | null;
  estadoZoho: string | null;
  tratoId: string | null;
  vinculo: EstadoVinculo;
  /** true = hay expediente con ese folio en Supabase; null = no se pudo comprobar. */
  expediente: boolean | null;
  ultimaSincronizacion: string | null;
  urlZoho: string | null;
  problemas: string[];
}

export interface ListadoVinculos {
  leidoEn: string;
  proyectos: ProyectoVinculado[];
  /** Folios con expediente en Supabase sin proyecto en el portal de Zoho Projects. */
  sinProyecto: string[];
  advertencias: string[];
  /** false = el servidor no tiene habilitada la escritura de vínculos. */
  puedeVincular: boolean;
}

export function evaluarVinculo(
  p: { zohoId: string; folio: string | null },
  todos: readonly { zohoId: string; folio: string | null }[],
  referencias: readonly ReferenciaProyecto[] | null,
): { vinculo: EstadoVinculo; problemas: string[] } {
  if (!p.folio) return { vinculo: 'sin_folio', problemas: ['El nombre del proyecto en Zoho no empieza con un folio KV-AAAA-NNN.'] };
  const problemas: string[] = [];
  const mismos = todos.filter((x) => x.folio === p.folio).length;
  if (mismos > 1) problemas.push(`Hay ${mismos} proyectos en Zoho con el folio ${p.folio}.`);
  const propia = referencias?.find((r) => r.folio === p.folio);
  if (propia && propia.idExterno !== p.zohoId) problemas.push(`El folio ${p.folio} ya está ligado a otro proyecto de Zoho (${propia.idExterno}).`);
  const ajena = referencias?.find((r) => r.idExterno === p.zohoId && r.folio !== p.folio);
  if (ajena) problemas.push(`Este proyecto ya está ligado al folio ${ajena.folio}.`);
  if (problemas.length > 0) return { vinculo: 'conflicto', problemas };
  if (referencias === null) return { vinculo: 'sin_comprobar', problemas: ['No se pudieron leer las referencias en Supabase.'] };
  return { vinculo: propia ? 'vinculado' : 'sin_vincular', problemas };
}
