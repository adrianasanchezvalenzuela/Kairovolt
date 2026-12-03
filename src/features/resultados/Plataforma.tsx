/** Evaluación de la plataforma: solo lo que sale de registros. Lo que no se registra se declara sin medición. */
import { Link } from 'react-router-dom';
import { periodoDe, PERIODOS, type ClavePeriodo } from '@/application/solicitudes-vista';
import { esRutaDemo } from '@/demo/modo';
import { calcularMetricas, textoHoras } from '@/domain/solicitudes/metricas';
import { puede } from '@/domain/usuarios/permisos';
import { useAgendaDemo } from '@/features/portal-idc/agenda-demo';
import { useActividadPortal } from '@/hooks/useActividadPortal';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useSolicitudes } from '@/hooks/useSolicitudes';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { KPI, KPIGrid } from '@/components/ui/KPI';

const CLAVES: readonly ClavePeriodo[] = ['todo', '7', '30', '90'];
const SIN = 'Sin medición disponible';

export function Plataforma() {
  const demo = esRutaDemo();
  const { usuario } = useFuenteDatos();
  const solicitudes = useSolicitudes();
  const agenda = useAgendaDemo();
  const portal = useActividadPortal(puede(usuario?.rol, 'gestionar_validaciones'));
  const [clave, setClave] = useFiltroUrl<ClavePeriodo>('periodo', 'todo', CLAVES);
  const d = solicitudes.datos;
  const m = d ? calcularMetricas(d.solicitudes, d.eventos, d.encuestas, periodoDe(clave, new Date().toISOString())) : null;
  const recibidos = Array.isArray(portal.recibidos) ? portal.recibidos.length : null;
  const citas = agenda.datos?.citas ?? null;
  const confirmadas = citas?.filter((c) => c.estado === 'confirmada' || c.estado === 'reprogramada' || c.estado === 'realizada').length ?? 0;
  const visitas = m?.embudo[0]?.valor ?? null;
  const origen = demo ? 'Dato demostrativo' : null;
  const detalle = (texto: string) => (origen ? `${origen} · ${texto}` : texto);

  return <>
    {solicitudes.fallo && <AlertPanel tono="alerta" titulo={solicitudes.fallo.titulo}>{solicitudes.fallo.detalle}</AlertPanel>}
    <div className="kv-filtros">
      <div className="kv-campo"><label htmlFor="r-p">Periodo de solicitudes</label><select id="r-p" value={clave} onChange={(e) => setClave(e.target.value as ClavePeriodo)}>{CLAVES.map((k) => <option key={k} value={k}>{PERIODOS[k]}</option>)}</select></div>
      <Link to="/solicitudes?tab=analitica">Analítica completa y reporte en PDF</Link>
    </div>
    <KPIGrid etiqueta="Captación">
      <KPI etiqueta="Solicitudes comerciales recibidas" valor={m ? String(m.recibidas) : SIN} detalle={detalle('en el periodo')} />
      <KPI etiqueta="Conversión de consultas a proyectos" valor={m?.conversion == null ? SIN : `${m.conversion}%`} detalle={m ? detalle(`${m.convertidas} convertidas`) : 'Sin consulta'} />
      <KPI etiqueta="Tiempo de respuesta de IDC" valor={m?.respuesta.horas == null ? SIN : textoHoras(m.respuesta.horas)} detalle={m ? detalle(`${m.respuesta.atendidas} con primer contacto`) : 'Sin consulta'} />
      <KPI etiqueta="Facilidad percibida del formulario" valor={m?.satisfaccion.promedio == null ? SIN : `${m.satisfaccion.promedio.toFixed(1)} de 5`} detalle={m ? detalle(`${m.satisfaccion.respuestas} respuestas`) : 'Sin consulta'} />
    </KPIGrid>
    <KPIGrid etiqueta="Uso">
      <KPI etiqueta="Documentos recibidos digitalmente" valor={recibidos === null ? SIN : String(recibidos)} detalle={recibidos === null ? 'No se consultaron las recepciones' : detalle(demo ? 'en los expedientes' : 'en la última consulta; puede haber más')} />
      <KPI etiqueta="Visitas al formulario público" valor={visitas === null ? SIN : String(visitas)} detalle={visitas === null ? 'Sin eventos registrados' : detalle('en el periodo')} />
      <KPI etiqueta="Citas gestionadas" valor={citas === null ? SIN : String(citas.length)} detalle={citas === null ? 'Agenda no consultada' : detalle(`${confirmadas} confirmadas o realizadas`)} />
      <KPI etiqueta="Uso del portal por clientes" valor={SIN} detalle="No se registran visitas del portal" />
      <KPI etiqueta="Satisfacción del cliente con el servicio" valor={SIN} detalle="Aún no hay un mecanismo real que la mida" />
    </KPIGrid>
  </>;
}
