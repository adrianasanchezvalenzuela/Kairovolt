import { describe, expect, it } from 'vitest';
import { calcularMetricas } from '../domain/solicitudes/metricas';
import { accionesConsulta, borradorVacio, leerConsulta } from './consulta-demo';
import { accionesSolicitudDemo, EJEMPLOS, EVENTOS_EJEMPLO, leerSolicitudDemo } from './solicitudes-demo';

describe('solicitudes en demostración', () => {
  it('los ejemplos cubren todos los estados y su recorrido ilustrativo es coherente', () => {
    expect(new Set(EJEMPLOS.map((s) => s.estado)).size).toBe(6);
    const m = calcularMetricas(EJEMPLOS, EVENTOS_EJEMPLO, [], { desde: null, hasta: '2027-12-31' });
    const [visitas, iniciados, completados] = m.embudo.map((x) => x.valor!);
    expect(visitas).toBeGreaterThan(iniciados!);
    expect(completados).toBe(EJEMPLOS.length + 1);
    expect(m.abandono.every((a) => a.abandonaron <= a.llegaron)).toBe(true);
  });

  it('una consulta del formulario llega a la bandeja y completa el flujo comercial', () => {
    const c = accionesConsulta.enviar({ ...borradorVacio(), motivo: 'regularizar', etapa: 'instalado', nombre: 'Flujo Ficticio', correo: 'flujo@example.invalid', ubicacion: 'Hermosillo', consentimientoContacto: true });
    const ref = c.idPreliminar;
    expect(leerSolicitudDemo(ref)).toMatchObject({ estado: 'nueva', responsable: null });
    accionesSolicitudDemo.aplicar(ref, { tipo: 'asignar', responsable: 'Ana' });
    accionesSolicitudDemo.aplicar(ref, { tipo: 'contacto', medio: 'telefono', resumen: 'Llamada' });
    expect(leerSolicitudDemo(ref)).toMatchObject({ estado: 'contactada', responsable: 'Ana' });
    accionesSolicitudDemo.aplicar(ref, { tipo: 'cita', fecha: '2026-12-10', hora: '09:00', modalidad: 'virtual' });
    expect(leerConsulta(ref)?.cita).toMatchObject({ estado: 'confirmada', hora: '09:00' });
    accionesSolicitudDemo.oportunidad(ref);
    expect(leerSolicitudDemo(ref)).toMatchObject({ estado: 'convertida', oportunidad: { modo: 'simulada' } });
    accionesSolicitudDemo.comunicar(ref, { tipo: 'formalizar' });
    expect(leerConsulta(ref)?.estado).toBe('proyecto_formalizado');
    expect(leerSolicitudDemo(ref)?.estado).toBe('convertida');
  });

  it('cerrar se refleja en el seguimiento y un cambio hecho por fuera manda', () => {
    const ref = accionesConsulta.enviar({ ...borradorVacio(), motivo: 'asesoria', etapa: 'explorando', nombre: 'Otra Ficticia', correo: 'otra@example.invalid', ubicacion: 'Nogales', consentimientoContacto: true }).idPreliminar;
    accionesSolicitudDemo.aplicar(ref, { tipo: 'cerrar', motivo: 'No requiere el servicio', detalle: '' });
    expect(leerConsulta(ref)?.estado).toBe('cerrada');
    accionesConsulta.simularIdc(ref, 'en_revision');
    expect(leerSolicitudDemo(ref)?.estado).toBe('en_evaluacion');
  });

  it('un mismo evento o encuesta no cuenta dos veces', () => {
    expect(accionesSolicitudDemo.encuesta({ referencia: 'PRE-2026-999', facilidad: 5, claridad: 'si', comentario: '' })).toBe(true);
    expect(accionesSolicitudDemo.encuesta({ referencia: 'PRE-2026-999', facilidad: 1, claridad: 'no', comentario: '' })).toBe(false);
  });
});
