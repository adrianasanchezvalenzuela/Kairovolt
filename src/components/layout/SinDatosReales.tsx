/** El panel real sin datos reales: dice qué servicio falla, por qué y cómo corregirlo. Nunca muestra datos de ejemplo. */
import { Link } from 'react-router-dom';
import type { MotivoMock } from '@/application/integracion';
import { RUTA_PANEL_DEMO } from '@/demo/modo';
import { Boton } from '@/components/ui/Boton';
import { ErrorState } from '@/components/ui/Estados';

const CAUSA: Record<MotivoMock, { titulo: string; pasos: string }> = {
  sin_credenciales: { titulo: 'Zoho no está configurado en el servidor', pasos: 'Completa ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET y ZOHO_REFRESH_TOKEN en server/.env y reinicia el servidor.' },
  error_zoho: { titulo: 'Zoho rechazó la autenticación', pasos: 'Genera un refresh token nuevo, comprueba que las URL de Zoho sean las de tu datacenter y reinicia el servidor.' },
  backend_no_disponible: { titulo: 'El backend no responde', pasos: 'Inicia la aplicación con «npm run dev» o «npm start». «vite preview» solo sirve la interfaz, sin backend.' },
  requiere_login: { titulo: 'Falta iniciar sesión', pasos: 'Entra con tu usuario IDC.' },
  login_deshabilitado: { titulo: 'El acceso no está configurado', pasos: 'Configura SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY y SUPABASE_SECRET_KEY (o ADMIN_TOKEN) en server/.env.' },
};

export function SinDatosReales({ motivo }: { motivo: MotivoMock }) {
  const c = CAUSA[motivo];
  return <ErrorState titulo={c.titulo} descripcion={c.pasos} acciones={<>
    <Boton onClick={() => window.location.reload()}>Reintentar</Boton>
    <Link to="/integraciones" className="kv-btn kv-btn--secundario">Diagnosticar en Integraciones</Link>
    <a href={RUTA_PANEL_DEMO} className="kv-btn kv-btn--fantasma">Abrir la demostración</a>
  </>} />;
}
