/**
 * Estado de un servicio en niveles separados: tener variables NO es estar conectado.
 * `null` = ese nivel no se comprobó o no aplica.
 */
export interface DetalleConexion { nombre: string; ok: boolean | null; nota: string | null }

export interface Conexion {
  id: IdServicio;
  nombre: string;
  configurado: boolean;
  autenticado: boolean | null;
  lecturaVerificada: boolean | null;
  /** Fecha de la última escritura correcta que consta en la bitácora. La comprobación nunca escribe. */
  ultimaEscritura: string | null;
  /** Error ya sin secretos, o nota. */
  detalle: string | null;
  detalles: DetalleConexion[];
  pendientes: readonly string[];
}
export interface ResultadoVerificacion { comprobadoEn: string; conexiones: Conexion[] }

export const IDS_SERVICIO = ['zoho_crm', 'zoho_projects', 'zoho_workdrive', 'supabase_auth', 'supabase_db', 'supabase_storage', 'correo'] as const;
export type IdServicio = (typeof IDS_SERVICIO)[number];

export const SERVICIOS: readonly { id: IdServicio; nombre: string }[] = [
  { id: 'zoho_crm', nombre: 'Zoho CRM' }, { id: 'zoho_projects', nombre: 'Zoho Projects' }, { id: 'zoho_workdrive', nombre: 'Zoho WorkDrive' },
  { id: 'supabase_auth', nombre: 'Autenticación' }, { id: 'supabase_db', nombre: 'Base de datos' }, { id: 'supabase_storage', nombre: 'Archivos' },
  { id: 'correo', nombre: 'Correo electrónico' },
];
