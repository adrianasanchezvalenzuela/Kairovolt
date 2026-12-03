/**
 * Preparación de la pestaña Documentos. Solo presenta lo que ya calculan `filasDocumentos` y `enVista`: no cambia estados,
 * exigibilidad ni catálogo, y no completa fechas, archivos ni motivos que la fuente no traiga.
 */
import { DOCUMENTOS_DEMO, type EstadoFolio } from '@/demo/expediente-demo';
import type { CompuertaId } from '@/domain/compuertas/compuerta';
import { fechaHoyHermosillo } from '@/domain/citas/cita';
import { diasEntre } from '@/domain/fechas/fechas';
import { compuertaActual, type ItemCartera } from './cartera';
import { enVista, ETIQUETA_ESTADO_FILA, type EstadoFila, type FilaDocumento, type VistaDocumentos } from './panel';

export type Categoria = Exclude<VistaDocumentos, 'expediente' | 'global'>;
export const CATEGORIAS: readonly Categoria[] = ['revision', 'faltantes', 'vencidos', 'corregir'];
export const NOMBRE_CATEGORIA: Record<Categoria, string> = { revision: 'Pendientes de revisión', faltantes: 'Faltantes', vencidos: 'Vencidos', corregir: 'Por corregir' };
export const esCategoria = (v: VistaDocumentos): v is Categoria => (CATEGORIAS as readonly string[]).includes(v);

export type TonoDocumento = 'revision' | 'alerta' | 'error' | 'ok' | 'neutro';
const TONO: Record<EstadoFila, TonoDocumento> = {
  faltante: 'alerta', vencido: 'error', por_corregir: 'alerta', en_revision: 'revision', preparado: 'neutro', prevalidado: 'ok', validado_fisico: 'ok', recibido: 'ok',
};

/** Lo que se lee en la columna Estado. Lo de una compuerta posterior que falta todavía no se exige. */
export function situacionFila(f: FilaDocumento): { texto: string; tono: TonoDocumento } {
  if (f.futuro && f.estado === 'faltante') return { texto: 'Aún no se exige', tono: 'neutro' };
  if (!f.obligatorio && f.estado === 'faltante') return { texto: 'No recibido', tono: 'neutro' };
  return { texto: ETIQUETA_ESTADO_FILA[f.estado].texto, tono: TONO[f.estado] };
}

/** ¿Hay algo recibido o registrado? Un faltante o un documento solo preparado nunca se dibuja como archivo recibido. */
export const hayArchivoRecibido = (f: FilaDocumento) => f.estado !== 'faltante' && f.estado !== 'preparado';

const CUMPLIDO: readonly EstadoFila[] = ['recibido', 'prevalidado', 'validado_fisico'];

export interface ResumenExpediente {
  proyectoId: string; folio: string; cliente: string; proyecto: string; to: string;
  /** null = todas las compuertas liberadas. */
  compuerta: CompuertaId | null;
  exigibles: number; cumplidos: number;
  alertas: Record<Categoria, number>;
  /** Requisitos que coinciden con la búsqueda y los filtros (lo que se lista al abrir la tarjeta). */
  filas: FilaDocumento[];
  total: number;
}

/**
 * Una entrada por expediente con coincidencias. El avance y las alertas se calculan con el expediente completo para que no
 * cambien al filtrar; el denominador son los requisitos obligatorios de las compuertas que ya se exigen.
 */
export function resumenExpedientes(items: readonly ItemCartera[], todas: readonly FilaDocumento[], coincidencias: readonly FilaDocumento[]): ResumenExpediente[] {
  return [...new Set(coincidencias.map((f) => f.proyectoId))].map((id) => {
    const propias = todas.filter((f) => f.proyectoId === id);
    const f = propias[0]!;
    const exigidas = propias.filter((x) => x.obligatorio && !x.futuro);
    const item = items.find((i) => i.proyecto.id === id)!;
    return {
      proyectoId: id, folio: f.folio, cliente: f.cliente, proyecto: f.proyecto, to: f.to, compuerta: compuertaActual(item.proyecto),
      exigibles: exigidas.length, cumplidos: exigidas.filter((x) => CUMPLIDO.includes(x.estado)).length,
      alertas: Object.fromEntries(CATEGORIAS.map((c) => [c, propias.filter((x) => enVista(x, c)).length])) as Record<Categoria, number>,
      filas: coincidencias.filter((x) => x.proyectoId === id), total: propias.length,
    };
  });
}

export const diasVencido = (vigencia: string | null, hoy: string): number | null => {
  if (!vigencia) return null;
  const dias = diasEntre(vigencia, hoy);
  return dias > 0 ? dias : null;
};

// ---------- Datos del archivo recibido (fecha, motivo de corrección, versiones) ----------
export interface DetalleArchivo {
  /** Fecha ISO (YYYY-MM-DD) del último archivo; null = la fuente no la trae. */
  recibido: string | null;
  motivo: string | null;
  /** null = no se puede afirmar cuántas hay. */
  versiones: number | null;
}
export type DetallesArchivo = ReadonlyMap<string, DetalleArchivo>;
export const claveArchivo = (folio: string, tipo: string) => `${folio}:${tipo}`;

const dia = (iso: string): string | null => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : fechaHoyHermosillo(t);
};

export function detallesDemo(folios: readonly string[], leer: (folio: string) => EstadoFolio): DetallesArchivo {
  const m = new Map<string, DetalleArchivo>();
  for (const folio of folios) {
    const e = leer(folio);
    for (const def of DOCUMENTOS_DEMO) {
      const doc = e.docs[def.id];
      const ultima = doc?.versiones.at(-1);
      if (!doc || !ultima) continue;
      m.set(claveArchivo(folio, def.id), { recibido: dia(ultima.fecha), motivo: doc.estado === 'por_corregir' ? doc.observacion?.texto ?? null : null, versiones: doc.versiones.length });
    }
  }
  return m;
}

export interface RecepcionResumen { folio: string; documento_id: string; creado_en: string; estado: string; motivo_rechazo?: string | null }

/** `completa` = la consulta trajo todas las recepciones; si no, el número de versiones no se afirma. */
export function detallesRecepciones(filas: readonly RecepcionResumen[], completa: boolean): DetallesArchivo {
  const m = new Map<string, DetalleArchivo>();
  for (const r of [...filas].sort((a, b) => b.creado_en.localeCompare(a.creado_en))) {
    const clave = claveArchivo(r.folio, r.documento_id);
    const previo = m.get(clave);
    if (previo) { if (previo.versiones !== null) previo.versiones += 1; continue; }
    m.set(clave, { recibido: dia(r.creado_en), motivo: r.estado === 'rechazado' ? r.motivo_rechazo ?? null : null, versiones: completa ? 1 : null });
  }
  return m;
}
