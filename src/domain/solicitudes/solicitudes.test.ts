import { describe, expect, it } from 'vitest';
import { contenidoReporte, filtrar, periodoDe } from '../../application/solicitudes-vista';
import { aWinAnsi, pdfReporteSolicitudes } from '../../application/reporte-solicitudes';
import { calcularMetricas, mejoras, textoHoras, textoPct, validarEncuesta, type EventoCaptacion } from './metricas';
import { aplicarAccion, evaluarSolicitud, gestionInicial, leerAccion, registrarOportunidad, siguienteAccion, validarConsulta, type DatosConsulta, type Solicitud } from './solicitud';

const datos: DatosConsulta = {
  nombre: 'Persona Ficticia', correo: 'persona@example.invalid', telefono: null, medioContacto: 'correo', horarioContacto: 'Mañana', consentimientoContacto: true,
  motivo: 'interconectar', tipoInmueble: 'comercial', ubicacion: 'Hermosillo', potenciaKw: null, nivelTension: 'no_se', etapa: 'propuesta', descripcion: '', adjuntos: [],
};
const solicitud = (extra: Partial<Solicitud> = {}): Solicitud => ({ ...datos, ...gestionInicial('PRE-2026-001', '2026-11-20T17:00:00.000Z'), referencia: 'PRE-2026-001', creadaEn: '2026-11-20T17:00:00.000Z', version: 1, ...extra });
const ctx = (ahora = '2026-11-20T19:00:00.000Z') => ({ autor: 'IDC', ahora, id: () => 'x' + ahora });

describe('entrada del formulario', () => {
  it('exige consentimiento, correo válido y catálogos conocidos; descarta campos extra', () => {
    expect(validarConsulta({ ...datos, extra: 'x' })).toEqual(datos);
    expect(validarConsulta({ ...datos, consentimientoContacto: false })).toBeNull();
    expect(validarConsulta({ ...datos, correo: 'no' })).toBeNull();
    expect(validarConsulta({ ...datos, motivo: 'toString' })).toBeNull();
    expect(validarConsulta({ ...datos, potenciaKw: -3 })).toBeNull();
    expect(validarConsulta({ ...datos, descripcion: 'a'.repeat(1501) })).toBeNull();
  });
});

describe('gestión comercial', () => {
  it('registrar contacto marca la primera respuesta y el estado', () => {
    const s = aplicarAccion(solicitud(), { tipo: 'contacto', medio: 'telefono', resumen: 'Se habló' }, ctx());
    expect(s).toMatchObject({ estado: 'contactada', contactadaEn: '2026-11-20T19:00:00.000Z', primeraAtencionEn: '2026-11-20T19:00:00.000Z', version: 2 });
  });
  it('no permite marcar contactada sin contacto ni convertir como un cambio de estado', () => {
    expect(() => aplicarAccion(solicitud(), { tipo: 'estado', estado: 'contactada' }, ctx())).toThrow(/contacto/);
    expect(leerAccion({ tipo: 'estado', estado: 'convertida' })).toBeNull();
  });
  it('cerrar exige motivo; una cerrada solo admite notas o reapertura', () => {
    expect(leerAccion({ tipo: 'cerrar', motivo: 'Otro', detalle: '' })).toBeNull();
    const c = aplicarAccion(solicitud(), { tipo: 'cerrar', motivo: 'No requiere el servicio', detalle: '' }, ctx());
    expect(() => aplicarAccion(c, { tipo: 'asignar', responsable: 'Ana' }, ctx())).toThrow(/cerrada/);
    expect(() => registrarOportunidad(c, { id: '1', url: null, modo: 'simulada' }, ctx())).toThrow(/cerrada/);
    expect(aplicarAccion(c, { tipo: 'estado', estado: 'en_evaluacion' }, ctx()).motivoCierre).toBeNull();
  });
  it('una oportunidad convierte una sola vez', () => {
    const s = registrarOportunidad(solicitud(), { id: 'SIM-1', url: null, modo: 'simulada' }, ctx());
    expect(s.estado).toBe('convertida');
    expect(() => registrarOportunidad(s, { id: 'SIM-2', url: null, modo: 'simulada' }, ctx())).toThrow(/ya tiene/);
    expect(() => aplicarAccion(s, { tipo: 'cerrar', motivo: 'Otro', detalle: 'x' }, ctx())).toThrow();
  });
  it('evalúa solo la información disponible y sugiere por reglas fijas', () => {
    const e = evaluarSolicitud(datos);
    expect(e.porConfirmar).toContain('Potencia del sistema');
    expect(e.integridad).toBeLessThan(100);
    expect(siguienteAccion(solicitud()).titulo).toBe('Contactar al interesado');
    expect(siguienteAccion(solicitud({ contactadaEn: '2026-11-20T19:00:00.000Z' })).titulo).toBe('Solicitar información técnica adicional');
  });
});

describe('métricas', () => {
  const periodo = periodoDe('todo', '2026-11-30T19:00:00.000Z');
  it('sin registros no inventa porcentajes', () => {
    const m = calcularMetricas([], [], [], periodo);
    expect(m.conversion).toBeNull();
    expect(m.finalizacion.pct).toBeNull();
    expect(m.embudo.every((e) => e.valor === null)).toBe(true);
    expect([textoPct(m.conversion), textoHoras(m.respuesta.horas)]).toEqual(['Sin datos suficientes', 'Sin datos suficientes']);
    expect(mejoras(m, [], periodo, '2026-11-30T19:00:00.000Z')).toEqual([]);
  });
  it('cuenta sesiones únicas, abandono y tiempo de respuesta', () => {
    const e = (sesion: string, tipo: EventoCaptacion['tipo'], paso: number | null = null): EventoCaptacion => ({ sesion, tipo, paso, fecha: '2026-11-20T17:00:00.000Z' });
    const eventos = [e('a', 'visita'), e('a', 'visita'), e('a', 'inicio'), e('a', 'paso', 0), e('a', 'paso', 1), e('a', 'paso', 2), e('a', 'envio'), e('b', 'visita'), e('b', 'inicio'), e('b', 'paso', 0), e('c', 'visita')];
    const m = calcularMetricas([solicitud({ contactadaEn: '2026-11-20T20:00:00.000Z', estado: 'convertida' })], eventos, [], periodo);
    expect(m.embudo.map((x) => x.valor)).toEqual([3, 2, 1, 1, 1]);
    expect(m.finalizacion.pct).toBe(50);
    expect(m.abandono[1]).toMatchObject({ llegaron: 2, abandonaron: 1, pct: 50 });
    expect(m.respuesta.horas).toBe(3);
  });
  it('el periodo filtra por fecha local y los filtros combinan', () => {
    const p = periodoDe('7', '2026-11-30T19:00:00.000Z');
    expect(p.desde).toBe('2026-11-24');
    const f = { q: '', estado: '' as const, motivo: '', inmueble: '', responsable: '' };
    expect(filtrar([solicitud()], f, p)).toHaveLength(0);
    expect(filtrar([solicitud()], { ...f, estado: 'pendientes', q: 'PERSONA', responsable: '-' }, periodo)).toHaveLength(1);
    expect(filtrar([solicitud()], { ...f, motivo: 'asesoria' }, periodo)).toHaveLength(0);
  });
  it('la encuesta acepta solo calificaciones de 1 a 5', () => {
    expect(validarEncuesta({ facilidad: 0 })).toBeNull();
    expect(validarEncuesta({ facilidad: 4, claridad: 'raro' })).toEqual({ facilidad: 4, claridad: null, comentario: '' });
  });
  it('genera un PDF aunque haya caracteres fuera de la fuente', async () => {
    expect(aWinAnsi('A → B 🙂')).toBe('A -> B ?');
    const m = calcularMetricas([solicitud()], [], [{ referencia: 'PRE-2026-001', facilidad: 5, claridad: 'si', comentario: '', fecha: '2026-11-20T17:00:00.000Z' }], periodo);
    const bytes = await pdfReporteSolicitudes({ periodo: 'Todo', generado: 'hoy', demostracion: true, destacados: [['Solicitudes', '1']], secciones: contenidoReporte(m, ['Mejora → ' + 'larga '.repeat(60) + 'x'.repeat(200)]) });
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('%PDF');
  });
});
