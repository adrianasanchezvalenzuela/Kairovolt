import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { CalendarRange, ChartColumn, ClipboardCheck, ExternalLink, FileText, FolderKanban, Inbox, LayoutDashboard, MonitorSmartphone, Plug, Settings, Users, CircleUser, Zap, type LucideIcon } from 'lucide-react';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { puede } from '@/domain/usuarios/permisos';
import { ROLES_USUARIO } from '@/domain/usuarios/rol';
import { Boton } from '@/components/ui/Boton';
import { SinDatosReales } from './SinDatosReales';
import { esRutaDemo, reiniciarDemostracion } from '@/demo/modo';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Sidebar, type SeccionNav } from './Sidebar';
import { Topbar } from './Topbar';

const icono = (I: LucideIcon) => <I size={17} strokeWidth={1.75} />;

const RUTAS_SIN_SESION = ['/acceso', '/restablecer', '/componentes'];
const RUTAS_DE_DATOS = /^\/(panel|proyectos|documentos|validaciones|cronograma|seguimiento-cfe|indicadores)(\/|$)/;

export function AppShell() {
  const { integracion, sesion, usuario, fuente, motivoMock, cerrarSesion } = useFuenteDatos();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { pathname, hash, search } = useLocation();
  useEffect(() => setMenuAbierto(false), [pathname]);

  // Si Supabase redirige a la URL principal de la app, conserva el enlace de recuperación.
  const fragmento = new URLSearchParams(hash.slice(1));
  const consulta = new URLSearchParams(search);
  if (pathname !== '/restablecer' && (fragmento.get('type') === 'recovery'
    || fragmento.get('error_code') === 'otp_expired' || consulta.get('error_code') === 'otp_expired')) {
    return <Navigate to={{ pathname: '/restablecer', search, hash }} replace />;
  }

  const demo = esRutaDemo();
  // Modo real: sin una sesión verificada por el backend no se muestra el panel.
  if (!demo && !sesion.autenticado && !RUTAS_SIN_SESION.includes(pathname)) {
    return <Navigate to="/acceso" replace />;
  }
  // Modo real: sin datos de Zoho las pantallas de operación explican la causa; nunca muestran datos de ejemplo.
  const sinDatosReales = !demo && fuente !== 'zoho' && RUTAS_DE_DATOS.test(pathname);

  const secciones: SeccionNav[] = [
    { titulo: 'Operación', items: [{ to: '/panel', etiqueta: 'Centro de control', icono: icono(LayoutDashboard), exacto: true }, { to: '/proyectos', etiqueta: 'Proyectos', icono: icono(FolderKanban) }] },
    { titulo: 'Control', items: [
      { to: '/documentos', etiqueta: 'Documentos', icono: icono(FileText) }, { to: '/validaciones', etiqueta: 'ReadyCheck', icono: icono(ClipboardCheck) }, { to: '/cronograma', etiqueta: 'Cronograma', icono: icono(CalendarRange) },
      ...(!demo && puede(usuario?.rol, 'gestionar_validaciones') ? [{ to: '/bandeja', etiqueta: 'Bandeja IDC', icono: icono(Inbox) }] : []),
      { to: '/seguimiento-cfe', etiqueta: 'Seguimiento CFE', icono: icono(Zap) }, { to: '/indicadores', etiqueta: 'Indicadores', icono: icono(ChartColumn) },
    ] },
    { titulo: 'Sistema', items: [{ to: '/integraciones', etiqueta: 'Integraciones', icono: icono(Plug) }, { to: '/configuracion', etiqueta: 'Configuración', icono: icono(Settings) }] },
    ...(!demo && (puede(usuario?.rol, 'gestionar_usuarios') || usuario)
      ? [{ titulo: 'Cuenta', items: [
        ...(puede(usuario?.rol, 'gestionar_usuarios') ? [{ to: '/usuarios', etiqueta: 'Usuarios', icono: icono(Users) }] : []),
        ...(usuario ? [{ to: '/cuenta', etiqueta: 'Mi cuenta', icono: icono(CircleUser) }] : []),
      ] }]
      : []),
    { titulo: 'Clientes', items: [
      { to: '/portal-idc', etiqueta: 'Gestión del portal', icono: icono(MonitorSmartphone) },
      { to: demo ? '/portal/demos' : '/portal/acceso', etiqueta: 'Portal del cliente', icono: icono(ExternalLink) },
    ] },
  ];

  return (
    <div className="kv-shell">
      <a href="#contenido" className="kv-salto">Saltar al contenido</a>
      <Sidebar inicio="/" marca="KairóVolt" subtitulo="Panel interno IDC" secciones={secciones} abierto={menuAbierto} onCerrar={() => setMenuAbierto(false)} pie="IDC Sistemas Eléctricos · Hermosillo" />
      <div className="kv-shell__principal">
        <Topbar marca={{ texto: 'KairóVolt', to: '/panel' }} onMenu={() => setMenuAbierto((a) => !a)} menuAbierto={menuAbierto}>
          {demo ? <>
            <StatusBadge tono="alerta" variante="suave" punto>Entorno: DEMOSTRACIÓN · datos ficticios</StatusBadge>
            <a href="/admin" className="kv-btn kv-btn--primario kv-btn--sm">Entrar al panel real</a>
            <Boton tamano="sm" onClick={reiniciarDemostracion}>Reiniciar demostración</Boton>
          </> : <>
            <StatusBadge tono={fuente === 'zoho' ? 'ok' : 'alerta'} variante="suave" punto title={integracion.detalle}>
              Entorno: REAL · {fuente === 'zoho' ? 'Zoho autenticado' : 'sin datos de Zoho'}
            </StatusBadge>
            {usuario && (
              <Link to="/cuenta" title="Mi cuenta">
                {usuario.nombre ?? usuario.correo} · {ROLES_USUARIO.find((r) => r.valor === usuario.rol)?.etiqueta}
              </Link>
            )}
            {sesion.autenticado
              ? <Boton tamano="sm" onClick={() => void cerrarSesion()}>Cerrar sesión</Boton>
              : <Link to="/acceso" className="kv-btn kv-btn--secundario kv-btn--sm">Iniciar sesión</Link>}
          </>}
        </Topbar>
        <main id="contenido" className="kv-shell__contenido" tabIndex={-1}>
          {sinDatosReales && motivoMock ? <SinDatosReales motivo={motivoMock} /> : <Outlet />}
        </main>
      </div>
    </div>
  );
}
