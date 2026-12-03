import { BASE_DEMO, esRutaDemo } from '@/demo/modo';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { FuenteDatosProvider } from '@/hooks/FuenteDatos';
import { Acceso } from '@/pages/Acceso';
import { BandejaIDC } from '@/pages/BandejaIDC';
import { Cuenta } from '@/pages/Cuenta';
import { Restablecer } from '@/pages/Restablecer';
import { Cronograma } from '@/pages/Cronograma';
import { Dashboard } from '@/pages/Dashboard';
import { Documentos } from '@/pages/Documentos';
import { Indicadores } from '@/pages/Indicadores';
import { Proyectos } from '@/pages/Proyectos';
import { InterconexionCfe } from '@/pages/InterconexionCfe';
import { Integraciones } from '@/pages/Integraciones';
import { Solicitudes } from '@/pages/Solicitudes';
import { ProyectoDetalle } from '@/pages/ProyectoDetalle';
import { PortalProveedor, useVistaPortal } from '@/hooks/PortalContexto';
import { conRecorridoDemo, esTramiteDemo } from '@/data/demos-portal';
import { FOLIO_DEMO_PREPARACION } from '@/demo/expediente-demo';
import { PortalAcceso } from '@/pages/portal/PortalAcceso';
import { ConsultaAsesoria, ConsultaAsistente, ConsultaEnviada, ConsultaFin, ConsultaLayout, ConsultaSeguimiento } from '@/pages/portal/consulta/Consulta';
import { Landing } from '@/pages/portal/landing/Landing';
import { PortalAvisos } from '@/pages/portal/PortalAvisos';
import { PortalHistorial } from '@/pages/portal/PortalHistorial';
import { PortalInicio } from '@/pages/portal/PortalInicio';
import { PortalMisDatos } from '@/pages/portal/PortalMisDatos';
import { PortalVerificarCorreo } from '@/pages/portal/PortalVerificarCorreo';
import { CargaPortal } from '@/components/portal/DisenoPortal';
import { MarcoProto } from '@/prototipo/ui';
import { Portada } from '@/prototipo/Portada';
import { Correos } from '@/prototipo/Correos';
import { Avisos, Cita, Documentos as DocsProto, Historial, Inicio } from '@/prototipo/Cliente';
import { Expediente, Mesa } from '@/prototipo/Idc';
import { PortalIdc as PortalIdcInterno } from '@/features/portal-idc/PortalIdc';

const PortalDocumentos = lazy(() => import('@/pages/portal/PortalDocumentos').then((m) => ({ default: m.PortalDocumentos })));
const cargarTramite = () => import('@/pages/portal/tramite/Tramite');
const MisContratos = lazy(() => cargarTramite().then((m) => ({ default: m.MisContratos })));
const MiInstalacion = lazy(() => cargarTramite().then((m) => ({ default: m.MiInstalacion })));
const MiRecorrido = lazy(() => cargarTramite().then((m) => ({ default: m.MiRecorrido })));
const ExpedienteFinal = lazy(() => cargarTramite().then((m) => ({ default: m.ExpedienteFinal })));
const PortalVisita = lazy(() => import('@/pages/portal/PortalVisita').then((m) => ({ default: m.PortalVisita })));
const Configuracion = lazy(() => import('@/pages/Configuracion').then((m) => ({ default: m.Configuracion })));
// Solo se descargan en /demo.
const PortalDemos = lazy(() => import('@/pages/portal/PortalDemos').then((m) => ({ default: m.PortalDemos })));
const PortalRevisionDemo = lazy(() => import('@/pages/portal/PortalRevisionDemo').then((m) => ({ default: m.PortalRevisionDemo })));

/** Una dirección anterior abre su pantalla actual sin perder filtros ni enlaces profundos. */
function Anterior({ ruta }: { ruta: (p: URLSearchParams) => string }) {
  const { search, hash } = useLocation();
  const p = new URLSearchParams(search);
  const pathname = ruta(p);
  const q = p.toString();
  return <Navigate to={{ pathname, search: q ? `?${q}` : '', hash }} replace />;
}

/** Integraciones tiene pantalla propia; los enlaces a la antigua pestaña de Configuración llegan a ella. */
function EntradaConfiguracion() {
  const { search } = useLocation();
  if (new URLSearchParams(search).get('seccion') === 'integraciones') return <Anterior ruta={(p) => { p.delete('seccion'); return '/integraciones'; }} />;
  return <Suspense fallback={<CargaPortal etiqueta="Abriendo configuración…" />}><Configuracion /></Suspense>;
}

/** Enlace anterior a la vista de revisión: ahora está en Documentos (solo en demostración). */
function EnlaceIdcAnterior() {
  const { folio } = useParams();
  return <Navigate to={'/documentos?vista=revision&folio=' + (folio ?? FOLIO_DEMO_PREPARACION)} replace />;
}

function EntradaAdmin() {
  const { '*': resto } = useParams();
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/' + (resto || 'panel'), search }} replace />;
}

/** Las pestañas de la antigua «Gestión del portal» se repartieron según quién resuelve cada proceso. */
function rutaDePortalIdc(p: URLSearchParams): string {
  const tab = p.get('tab') ?? (p.get('folio') ? 'revision' : null);
  p.delete('tab');
  // En demostración la mesa de revisión abre un expediente; sin folio, el de preparación (como antes).
  if (tab === 'revision') { p.set('vista', 'revision'); if (esRutaDemo() && !p.get('folio')) p.set('folio', FOLIO_DEMO_PREPARACION); return '/documentos'; }
  if (tab === 'seguimiento') { p.set('seccion', 'avances'); return '/interconexion'; }
  if (tab === 'consultas') return '/solicitudes';
  if (tab === 'agenda' || tab === 'solicitudes') p.set('tab', 'agenda');
  else if (tab === 'disponibilidad') { p.set('tab', 'agenda'); p.set('agenda', 'disponibilidad'); }
  else if (tab === 'comunicacion') p.set('tab', 'avisos');
  else if (tab === 'atencion') p.set('tab', 'solicitudes');
  return '/atencion-cliente';
}

/** La landing pública vive fuera de /demo: volver a ella recarga la app ya sin el backend de demostración. */
function SalirALanding() {
  useEffect(() => { window.location.replace('/'); }, []);
  return null;
}

/** Las pantallas del trámite posterior (contratos, instalación, expediente final) solo existen en los demos 4 a 6. */
function SoloTramite({ children }: { children: React.ReactNode }) {
  const v = useVistaPortal();
  return esTramiteDemo(v) ? <>{children}</> : <Navigate to="/portal/inicio" replace />;
}

/** «Mi recorrido» empieza antes que el resto del trámite: desde el demo 3 de 7. */
function ConRecorrido({ children }: { children: React.ReactNode }) {
  const v = useVistaPortal();
  return conRecorridoDemo(v) ? <>{children}</> : <Navigate to="/portal/inicio" replace />;
}

/** Galería de componentes: solo en desarrollo (no entra al build de producción). */
const Componentes = import.meta.env.DEV ? lazy(() => import('@/pages/Componentes').then((m) => ({ default: m.Componentes }))) : null;

export function App() {
  const demo = esRutaDemo();
  return (
    <FuenteDatosProvider>
    <BrowserRouter basename={demo ? BASE_DEMO : '/'}>
      <Routes>
        {/* Inicio público: landing empresarial. El panel administrativo vive en /panel y sus rutas. */}
        <Route index element={demo ? <SalirALanding /> : <Landing />} />
        <Route element={<AppShell />}>
          <Route path="panel" element={<Dashboard />} />
          {/* /admin (real) y /demo/admin (demostración) son las entradas con nombre al panel. */}
          <Route path="admin/*" element={<EntradaAdmin />} />
          <Route path="solicitudes" element={<Solicitudes />} />
          <Route path="proyectos" element={<Proyectos />} />
          <Route path="documentos" element={<Documentos />} />
          <Route path="validaciones" element={<Anterior ruta={(p) => { p.set('vista', 'readycheck'); return '/documentos'; }} />} />
          <Route path="bandeja" element={<BandejaIDC />} />
          <Route path="atencion-cliente" element={<PortalIdcInterno />} />
          <Route path="portal-idc" element={<Anterior ruta={rutaDePortalIdc} />} />
          <Route path="cronograma" element={<Cronograma />} />
          <Route path="interconexion" element={<InterconexionCfe />} />
          <Route path="seguimiento-cfe" element={<Anterior ruta={() => '/interconexion'} />} />
          <Route path="resultados" element={<Indicadores />} />
          <Route path="indicadores" element={<Anterior ruta={() => '/resultados'} />} />
          <Route path="integraciones" element={<Integraciones />} />
          <Route path="configuracion" element={<EntradaConfiguracion />} />
          <Route path="acceso" element={<Acceso />} />
          <Route path="usuarios" element={<Anterior ruta={(p) => { p.set('seccion', 'cuentas'); return '/configuracion'; }} />} />
          <Route path="cuenta" element={<Cuenta />} />
          {Componentes && <Route path="componentes" element={<Suspense fallback={null}><Componentes /></Suspense>} />}
          <Route path="restablecer" element={<Restablecer />} />
          <Route path="proyectos/:id" element={<ProyectoDetalle />} />
        </Route>
        <Route path="idc/:folio?" element={<EnlaceIdcAnterior />} />
        {/* Prototipo visual: datos ficticios y estado local, aislado de Supabase y Zoho. */}
        <Route path="prototipo">
          <Route index element={<Portada />} />
          <Route path="correos" element={<Correos />} />
          <Route path="cliente" element={<MarcoProto lado="cliente" />}>
            <Route index element={<Inicio />} />
            <Route path="documentos" element={<DocsProto />} />
            <Route path="cita" element={<Cita />} />
            <Route path="avisos" element={<Avisos />} />
            <Route path="historial" element={<Historial />} />
          </Route>
          <Route path="idc" element={<MarcoProto lado="idc" />}>
            <Route index element={<Mesa />} />
            <Route path="expediente" element={<Expediente />} />
          </Route>
        </Route>
        <Route path="portal" element={<PortalProveedor />}>
          <Route index element={<Navigate to={demo ? '/portal/demos' : '/'} replace />} />
          <Route element={<ConsultaLayout />}>
            <Route path="consulta" element={<ConsultaAsistente />} />
            <Route path="consulta/enviada" element={<ConsultaEnviada />} />
            <Route path="consulta/seguimiento" element={<ConsultaSeguimiento />} />
            <Route path="consulta/asesoria" element={<ConsultaAsesoria />} />
            <Route path="fin" element={<ConsultaFin />} />
          </Route>
          <Route path="acceso" element={<PortalAcceso />} />
          <Route path="verificar-correo" element={<PortalVerificarCorreo />} />
          {demo && <Route path="demos" element={<Suspense fallback={null}><PortalDemos /></Suspense>} />}
          <Route element={<PortalLayout />}>
            <Route path="inicio" element={<PortalInicio />} />
            <Route path="visita" element={<Suspense fallback={<CargaPortal etiqueta="Preparando tu visita…" />}><PortalVisita /></Suspense>} />
            <Route path="cita" element={<Suspense fallback={<CargaPortal etiqueta="Preparando tu visita…" />}><PortalVisita /></Suspense>} />
            {demo && <Route path="revision-demo" element={<Suspense fallback={<CargaPortal etiqueta="Abriendo revisión de prueba…" />}><PortalRevisionDemo /></Suspense>} />}
            <Route path="contratos" element={<SoloTramite><Suspense fallback={<CargaPortal etiqueta="Abriendo tus contratos…" />}><MisContratos /></Suspense></SoloTramite>} />
            <Route path="instalacion" element={<SoloTramite><Suspense fallback={<CargaPortal etiqueta="Abriendo tu instalación…" />}><MiInstalacion /></Suspense></SoloTramite>} />
            <Route path="recorrido" element={<ConRecorrido><Suspense fallback={<CargaPortal etiqueta="Abriendo tu recorrido…" />}><MiRecorrido /></Suspense></ConRecorrido>} />
            <Route path="expediente" element={<SoloTramite><Suspense fallback={<CargaPortal etiqueta="Abriendo tu expediente…" />}><ExpedienteFinal /></Suspense></SoloTramite>} />
            <Route path="mis-datos" element={<PortalMisDatos />} />
            <Route path="documentos" element={<Suspense fallback={<CargaPortal etiqueta="Abriendo tus documentos…" />}><PortalDocumentos /></Suspense>} />
            <Route path="avisos" element={<PortalAvisos />} />
            <Route path="historial" element={<PortalHistorial />} />
          </Route>
          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </FuenteDatosProvider>
  );
}
