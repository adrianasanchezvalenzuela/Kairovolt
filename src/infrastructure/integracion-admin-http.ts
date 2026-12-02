import type { EstadoIntegracionAdmin, IntegracionAdminRepositorio, RegistroSincronizacion, ResultadoSimulacion } from '@/application/integracion-admin';
import type { ResultadoVerificacion } from '@/application/conexiones';
import type { ListadoVinculos } from '@/application/vinculos';
import { api } from './http';

const texto = (d: Record<string, unknown>, status: number) =>
  status === 401 ? 'La sesión expiró. Vuelve a iniciar sesión.' : status === 403 ? 'Tu rol no puede consultar la integración.' : (typeof d.detalle === 'string' ? d.detalle : typeof d.error === 'string' ? d.error : `El backend respondió ${status}.`);

export const integracionAdminHttp: IntegracionAdminRepositorio = {
  async estado() {
    const { status, data } = await api('GET', '/api/admin/integracion/estado');
    if (status !== 200) throw new Error(texto(data, status));
    return data as unknown as EstadoIntegracionAdmin;
  },
  async verificar(servicios) {
    const { status, data } = await api('GET', `/api/admin/integracion/verificar${servicios ? `?servicios=${servicios.join(',')}` : ''}`);
    if (status !== 200) throw new Error(texto(data, status));
    return data as unknown as ResultadoVerificacion;
  },
  async proyectos() {
    const { status, data } = await api('GET', '/api/admin/integracion/proyectos');
    if (status !== 200) throw new Error(data.error === 'no_configurado' ? 'Zoho no está configurado en el servidor.' : texto(data, status));
    return data as unknown as ListadoVinculos;
  },
  async vincular(folio, zohoId) {
    const { status, data } = await api('POST', '/api/admin/integracion/vincular', { folio, zohoId, confirmar: true });
    if (status !== 200) throw new Error(texto(data, status));
  },
  async registro(folio) {
    const { status, data } = await api('GET', `/api/admin/integracion/registro${folio ? `?folio=${encodeURIComponent(folio)}` : ''}`);
    if (status !== 200) throw new Error(texto(data, status));
    return (data.registros ?? []) as RegistroSincronizacion[];
  },
  async simular(p) {
    // Siempre simula: la interfaz no escribe en Zoho desde esta pantalla.
    const { status, data } = await api('POST', '/api/admin/integracion/sincronizar-proyecto', { ...p, simular: true });
    if (status !== 200) throw new Error(texto(data, status));
    return data as unknown as ResultadoSimulacion;
  },
};
