/** Textos naturales para las operaciones de sincronización. La clave técnica queda en los detalles avanzados. */
const FIJAS: Record<string, string> = {
  asegurar_proyecto: 'Verificar existencia del proyecto', asegurar_lista: 'Preparar lista de actividades', dependencias: 'Ordenar etapas dependientes',
  asegurar_carpeta: 'Verificar carpeta documental', upsert_proyecto: 'Verificar trato en el CRM', sincronizar_folio: 'Anotar el folio en el trato',
  'referencia:proyecto': 'Registrar referencia externa del proyecto', 'referencia:carpeta': 'Registrar referencia externa de la carpeta',
};

export function nombreOperacion(op: string): string {
  const [tipo, etapa] = op.split(':');
  if (tipo === 'asegurar_tarea') return `Configurar etapa ${etapa}`;
  if (tipo === 'asignar') return `Asignar responsable de la etapa ${etapa}`;
  return FIJAS[op] ?? op.replaceAll('_', ' ');
}

export const OPERACIONES_PREVISTAS: readonly { operacion: string; destino: string }[] = [
  { operacion: 'asegurar_proyecto', destino: 'projects' }, { operacion: 'asegurar_lista', destino: 'projects' },
  ...['G0', 'G1', 'G2', 'G3'].map((g) => ({ operacion: `asegurar_tarea:${g}`, destino: 'projects' })),
  { operacion: 'asegurar_carpeta', destino: 'workdrive' }, { operacion: 'upsert_proyecto', destino: 'crm' },
  { operacion: 'sincronizar_folio', destino: 'crm' }, { operacion: 'referencia:proyecto', destino: 'crm' },
];

export const SERVICIO_DE: Record<string, string> = { crm: 'Zoho CRM', projects: 'Zoho Projects', workdrive: 'Zoho WorkDrive' };

export type EstadoOperacion = 'pendiente' | 'simulado' | 'ok' | 'omitido' | 'error';
export const ESTADO_OPERACION: Record<EstadoOperacion, { texto: string; tono: 'neutro' | 'info' | 'ok' | 'error' | 'alerta' }> = {
  pendiente: { texto: 'Pendiente', tono: 'neutro' }, simulado: { texto: 'Simulada', tono: 'info' }, ok: { texto: 'Ejecutada', tono: 'ok' },
  omitido: { texto: 'Omitida', tono: 'alerta' }, error: { texto: 'Fallida', tono: 'error' },
};
