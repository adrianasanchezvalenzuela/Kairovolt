/** Avisos y notificaciones: en demostración, la bitácora simulada; en real, lo que existe y lo que falta. */
import { Link } from 'react-router-dom';
import { esRutaDemo } from '@/demo/modo';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Comunicacion } from './Comunicacion';

export function Avisos() {
  if (esRutaDemo()) return <Comunicacion />;
  return <section className="idc-ui__panel">
    <div className="kv-tabla-scroll"><table className="kv-tabla-texto" aria-label="Estado de los avisos">
      <thead><tr><th scope="col">Función</th><th scope="col">Estado</th><th scope="col">Dónde</th></tr></thead>
      <tbody>
        <tr><td>Avisos documentales en el portal</td><td><StatusBadge tono="ok" variante="suave">Disponible</StatusBadge></td><td>Se generan al revisar en la <Link to="/bandeja">Bandeja IDC</Link></td></tr>
        <tr><td>Correo al cliente</td><td><StatusBadge tono="alerta" variante="suave">Requiere configurar y programar el envío</StatusBadge></td><td>Contacto verificado desde <Link to="/atencion-cliente?tab=clientes">Clientes y accesos</Link></td></tr>
        <tr><td>Historial y estado de entrega</td><td><StatusBadge tono="neutro">No disponible en el panel</StatusBadge></td><td>—</td></tr>
        <tr><td>WhatsApp</td><td><StatusBadge tono="neutro">Pendiente de integración oficial</StatusBadge></td><td>—</td></tr>
      </tbody>
    </table></div>
    <p><Link to="/configuracion?seccion=notificaciones">Ver la configuración de notificaciones</Link></p>
  </section>;
}
