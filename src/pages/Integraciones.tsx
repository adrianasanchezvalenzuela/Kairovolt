import { Link } from 'react-router-dom';
import { puede } from '@/domain/usuarios/permisos';
import { esRutaDemo } from '@/demo/modo';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Conexiones } from '@/features/integraciones/Conexiones';
import { Historial } from '@/features/integraciones/Historial';
import { ProyectosVinculados } from '@/features/integraciones/ProyectosVinculados';
import { Sincronizacion } from '@/features/integraciones/Sincronizacion';

const PESTANAS = [
  { id: 'conexiones', etiqueta: 'Conexiones' }, { id: 'proyectos', etiqueta: 'Proyectos vinculados' },
  { id: 'sincronizacion', etiqueta: 'Sincronización' }, { id: 'historial', etiqueta: 'Historial y diagnóstico' },
] as const;

/** Conexiones con Zoho, Supabase y correo, y los proyectos vinculados. */
export function Integraciones() {
  const { sesion, usuario } = useFuenteDatos();
  const demo = esRutaDemo();
  const [pestana, setPestana] = useFiltroUrl<string>('pestana', 'conexiones', PESTANAS.map((p) => p.id));
  const autorizado = puede(usuario?.rol, 'sincronizar_zoho');

  return (
    <>
      <PageHeader titulo="Integraciones" meta="Conexiones, proyectos de Zoho y su expediente." />
      {!sesion.autenticado ? <AlertPanel tono="info" titulo="Inicia sesión"><Link to="/acceso">Entrar con tu usuario IDC</Link></AlertPanel>
        : !autorizado ? <AlertPanel tono="alerta" titulo="Sin permiso">Tu rol no puede consultar las integraciones.</AlertPanel>
        : (
          <Tabs tabs={PESTANAS} activa={pestana} onCambiar={setPestana} etiqueta="Secciones de integraciones">
            {pestana === 'conexiones' && <Conexiones demo={demo} />}
            {pestana === 'proyectos' && <ProyectosVinculados demo={demo} />}
            {pestana === 'sincronizacion' && <Sincronizacion demo={demo} />}
            {pestana === 'historial' && <Historial demo={demo} />}
          </Tabs>
        )}
    </>
  );
}
