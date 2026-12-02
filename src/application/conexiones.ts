/**
 * Estado de un servicio en niveles separados: tener variables NO es estar conectado.
 * `null` = ese nivel no se comprobó o no aplica.
 */
export interface Conexion {
  id: IdServicio;
  nombre: string;
  proposito: string;
  configurado: boolean;
  autenticado: boolean | null;
  lecturaVerificada: boolean | null;
  /** Fecha de la última escritura correcta que consta en la bitácora. La comprobación nunca escribe. */
  ultimaEscritura: string | null;
  /** Error ya sin secretos, o nota. */
  detalle: string | null;
  capacidades: readonly string[];
  pendientes: readonly string[];
}
export interface ResultadoVerificacion { comprobadoEn: string; conexiones: Conexion[] }

export type IdServicio = 'zoho_crm' | 'zoho_projects' | 'zoho_workdrive' | 'supabase_auth' | 'supabase_db' | 'supabase_storage' | 'correo' | 'whatsapp';

export const SERVICIOS: readonly Pick<Conexion, 'id' | 'nombre' | 'proposito' | 'capacidades'>[] = [
  { id: 'zoho_crm', nombre: 'Zoho CRM', proposito: 'Tratos, clientes y observaciones: fuente operativa de los proyectos.', capacidades: ['Lectura de tratos, cuentas y contactos', 'Notas de observaciones', 'Sincronización con simulación previa'] },
  { id: 'zoho_projects', nombre: 'Zoho Projects', proposito: 'Compuertas, actividades, responsables y fechas.', capacidades: ['Lectura de proyectos y tareas', 'Cambio de estado de compuerta', 'Creación de proyectos y tareas'] },
  { id: 'zoho_workdrive', nombre: 'Zoho WorkDrive', proposito: 'Carpetas por folio.', capacidades: ['Creación de carpetas y carga de archivos'] },
  { id: 'supabase_auth', nombre: 'Supabase Auth', proposito: 'Inicio de sesión del personal y recuperación de contraseña.', capacidades: ['Correo y contraseña', 'Perfiles y roles verificados en el servidor'] },
  { id: 'supabase_db', nombre: 'Supabase · base de datos', proposito: 'Datos complementarios: perfiles, expediente, revisiones, citas y auditoría.', capacidades: ['Catálogo documental', 'Revisiones y recepciones', 'Citas y accesos del portal', 'Bitácora'] },
  { id: 'supabase_storage', nombre: 'Supabase Storage', proposito: 'Archivos privados del expediente.', capacidades: ['Almacenamiento privado con enlaces temporales'] },
  { id: 'correo', nombre: 'Correo del portal', proposito: 'Avisos al cliente y al gestor.', capacidades: ['Cola de envío con Resend'] },
  { id: 'whatsapp', nombre: 'WhatsApp', proposito: 'Avisos por mensajería.', capacidades: [] },
];
