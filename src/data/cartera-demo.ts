import type { AccionAcordada, EstadoAccion } from '../domain/acciones/accion';
import { ORDEN_COMPUERTAS, type CompuertaId } from '../domain/compuertas/compuerta';
import type { TipoDocumento } from '../domain/documentos/documento';
import { configuracionVacia } from '../domain/entidades/configuracion-tecnica';
import type { HitoProyecto, TipoHito } from '../domain/entidades/hito';
import type { Observacion } from '../domain/observaciones/observacion';
import type { Proyecto } from '../domain/proyecto/proyecto';
import { catalogoRequisitosBase } from './catalogo-requisitos.mock';
import { demosPortal } from './demos-portal';
import { COORDENADAS_DEMO, documentoDemo, MODELO_INVERSOR_DEMO, MODELO_PANEL_DEMO } from './documentos-demo';
import { TITULAR_DEMO } from './personas-demo';

/**
 * Cartera ficticia COHERENTE (el caso de estudio con inconsistencias es KV-2026-004, aparte):
 *  - una compuerta liberada tiene completos sus documentos obligatorios y sus actividades terminadas;
 *  - todo bloqueante de un caso tiene un motivo escrito en una observación del propio proyecto;
 *  - un trámite concluido no deja pendientes.
 * `cartera-demo.test.ts` comprueba esas reglas. Las cifras del panel salen de estos datos, no se escriben a mano.
 */

type Etapa = CompuertaId | 'concluido';
type Hito = readonly [TipoHito | null, string, CompuertaId, string, string, string | null, string];

interface CasoDemo {
  id: string;
  folio: string;
  nombre: string;
  cliente: string;
  municipio: string;
  etapa: Etapa;
  potenciaAcKw: number;
  /** Documentos que ya existen de la compuerta actual (o posteriores). Los de compuertas liberadas se generan completos. */
  recibidos: readonly TipoDocumento[];
  hitos: readonly Hito[];
  observaciones?: readonly Omit<Observacion, 'id'>[];
  acciones: readonly (readonly [string, string, string, EstadoAccion])[];
  ajustar?: (p: Proyecto) => Proyecto;
}

const COORD = 'Coordinación administrativa';
const ING = 'Proyectista';
const CAMPO = 'Supervisor de campo';
const UVIE = 'Unidad de verificación';

function crearCasoDemo(c: CasoDemo): Proyecto {
  const actual = c.etapa === 'concluido' ? ORDEN_COMPUERTAS.length : ORDEN_COMPUERTAS.indexOf(c.etapa);
  const numeroPaneles = Math.round(c.potenciaAcKw * 1.14 * 1000 / 615);
  const potenciaInversorKw = c.potenciaAcKw / 4;
  const transformadorKva = Math.ceil(c.potenciaAcKw * 1.25 / 5) * 5;
  const sistema = { numeroPaneles, potenciaPanelW: 615, potenciaAcKw: c.potenciaAcKw, numeroInversores: 4, marcaInversor: 'GoodWe', potenciaInversorKw, transformadorKva };
  const liberados = catalogoRequisitosBase
    .filter((r) => r.obligatorio && ORDEN_COMPUERTAS.indexOf(r.compuerta) < actual)
    .map((r) => r.tipo);
  const tipos = [...new Set([...liberados, ...c.recibidos])];
  const hitos: HitoProyecto[] = c.hitos.map(([tipo, nombre, compuerta, inicioPlan, finPlan, finReal, responsable], i) =>
    ({ id: `${c.id}-h${i + 1}`, tipo, nombre, compuerta, inicioPlan, finPlan, finReal, responsable }));

  const proyecto: Proyecto = {
    id: c.id, folio: c.folio, nombre: c.nombre, cliente: c.cliente, municipio: c.municipio, estado: 'Sonora', esMock: true,
    sistema,
    configuracionTecnica: {
      ...configuracionVacia(), ...sistema, nivelTension: 'MT', modeloPanel: MODELO_PANEL_DEMO, modeloInversor: MODELO_INVERSOR_DEMO,
      potenciaDcKwpDeclarada: Number((numeroPaneles * 615 / 1000).toFixed(3)), rpu: 'DEMO' + c.folio.replace(/\D/g, '').slice(-8).padStart(8, '0'),
      coordenadas: { ...COORDENADAS_DEMO },
    },
    compuertas: ORDEN_COMPUERTAS.map((id, i) => ({ id, estado: i < actual ? 'liberada' : i === actual ? 'en_revision' : 'pendiente' })),
    aprobaciones: ORDEN_COMPUERTAS.slice(0, actual).map((compuerta) => ({
      compuerta, aprobadoPor: 'Coordinación administrativa (demostrativo)',
      fecha: hitos.filter((h) => h.compuerta === compuerta && h.finReal).map((h) => h.finReal!).sort().at(-1) ?? '2026-11-02',
      comentario: 'Aprobación ficticia de demostración.',
    })),
    documentosDisponibles: true,
    documentos: tipos.map((t) => documentoDemo(c.id, t)),
    observaciones: (c.observaciones ?? []).map((o, i) => ({ ...o, id: `${c.id}-o${i + 1}` })),
    hitos,
    cronograma: hitos.map(({ tipo: _tipo, ...a }) => a),
    acciones: c.acciones.map(([semana, descripcion, responsable, estado], i): AccionAcordada => ({ id: `${c.id}-ac${i + 1}`, semana, descripcion, responsable, estado })),
  };
  return c.ajustar ? c.ajustar(proyecto) : proyecto;
}

const g0 = (inicio: string, fin: string): Hito => ['consulta_capacidad', 'Consulta de capacidad del circuito MT', 'G0', inicio, fin, fin, 'Ingeniería IDC'];
/** Línea de tiempo común de los escenarios 007–009: las fechas de CFE coinciden con las del portal del cliente. */
const HITOS_TRAMITE: readonly Hito[] = [
  g0('2026-10-01', '2026-10-06'),
  ['acopio_completo', 'Acopio legal y técnico del expediente', 'G1', '2026-10-07', '2026-10-16', '2026-10-15', COORD],
  ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-10-07', '2026-10-20', '2026-10-20', CAMPO],
  ['validacion_g2', 'Validación cruzada y vigencias', 'G2', '2026-10-21', '2026-10-30', '2026-10-29', ING],
  ['ingreso_cfe', 'Ingreso de la solicitud a CFE', 'G3', '2026-10-30', '2026-11-03', '2026-11-02', COORD],
  ['dictamen_uvie', 'Verificación UVIE', 'G3', '2026-11-04', '2026-11-13', '2026-11-13', UVIE],
];
const ACCIONES_TRAMITE: CasoDemo['acciones'] = [
  ['2026-11-16', 'Dar seguimiento a la resolución con CFE', COORD, 'completada'],
  ['2026-11-23', 'Confirmar contratos con el cliente', COORD, 'completada'],
];

const [, preparacion, entrega, aprobada, medidor, concluida] = demosPortal;

/** Escenarios 2 a 6 del portal del cliente: mismo folio y mismo titular ficticio que ve el cliente. */
const delPortal = (folio: string, nombre: string, resto: Pick<CasoDemo, 'etapa' | 'recibidos' | 'hitos' | 'observaciones' | 'acciones'>): Proyecto =>
  crearCasoDemo({
    ...resto, folio, id: 'demo-' + folio.toLowerCase(), nombre: 'Interconexión FV 40 kW · ' + nombre,
    cliente: TITULAR_DEMO.nombre + ' (demo)', municipio: 'Hermosillo', potenciaAcKw: 40,
  });

export const carteraDemo: readonly Proyecto[] = [
  crearCasoDemo({
    id: 'demo-kv-001', folio: 'KV-2026-001', nombre: 'Sistema fotovoltaico comercial · 25 kW', cliente: 'Comercial del Desierto (demo)',
    municipio: 'Hermosillo', etapa: 'G0', potenciaAcKw: 25, recibidos: ['recibo_cfe', 'datos_preliminares'],
    hitos: [
      ['inicio_proyecto', 'Alta del proyecto', 'G0', '2026-11-09', '2026-11-10', '2026-11-10', COORD],
      ['consulta_capacidad', 'Respuesta de capacidad del circuito MT', 'G0', '2026-11-11', '2026-11-25', null, 'Ingeniería IDC'],
      ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-12-10', '2026-12-18', null, CAMPO],
    ],
    observaciones: [{ origen: 'interna', compuerta: 'G0', descripcion: 'Dar seguimiento a la consulta de capacidad del circuito MT', estado: 'en_atencion', fechaRegistro: '2026-11-20', fechaCompromiso: '2026-12-04', responsable: 'Ingeniería IDC' }],
    acciones: [['2026-11-16', 'Registrar la consulta en la plataforma GD', 'Ingeniería IDC', 'completada'], ['2026-11-23', 'Confirmar respuesta de capacidad', 'Ingeniería IDC', 'no_realizada']],
  }),
  crearCasoDemo({
    id: 'demo-kv-002', folio: 'KV-2026-002', nombre: 'Sistema fotovoltaico industrial · 60 kW', cliente: 'Empaques del Pacífico (demo)',
    municipio: 'Guaymas', etapa: 'G1', potenciaAcKw: 60,
    recibidos: ['identificacion_oficial', 'constancia_situacion_fiscal', 'croquis', 'diagrama_unifilar', 'memoria_calculo', 'ficha_tecnica'],
    hitos: [
      g0('2026-11-02', '2026-11-06'),
      ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-11-09', '2026-11-27', '2026-11-27', CAMPO],
      [null, 'Ingeniería: unifilar y memoria de cálculo', 'G1', '2026-11-09', '2026-11-27', null, ING],
      ['acopio_completo', 'Acopio legal del cliente', 'G1', '2026-11-23', '2026-12-04', null, COORD],
    ],
    observaciones: [{ origen: 'interna', compuerta: 'G1', descripcion: 'La memoria de cálculo declara un modelo de panel distinto al de las fichas técnicas', estado: 'abierta', fechaRegistro: '2026-11-24', fechaCompromiso: '2026-11-27', responsable: ING }],
    acciones: [['2026-11-16', 'Entregar unifilar preliminar', ING, 'completada'], ['2026-11-23', 'Corregir la memoria de cálculo', ING, 'no_realizada'], ['2026-11-30', 'Solicitar carta poder firmada', COORD, 'pendiente']],
    ajustar: (p) => ({ ...p, documentos: p.documentos.map((d) => (d.tipo === 'memoria_calculo' ? { ...d, datos: [{ campo: 'modelo_modulo' as const, valor: 'CS3.2-66TB-615' }] } : d)) }),
  }),
  crearCasoDemo({
    id: 'demo-kv-003', folio: 'KV-2026-003', nombre: 'Sistema fotovoltaico agrícola · 35 kW', cliente: 'Agrovalle Sonora (demo)',
    municipio: 'Cajeme', etapa: 'G2', potenciaAcKw: 35, recibidos: ['solicitud', 'evidencia_fotografica'],
    hitos: [
      g0('2026-10-19', '2026-10-23'),
      ['acopio_completo', 'Acopio legal y técnico del expediente', 'G1', '2026-10-26', '2026-11-18', '2026-11-18', COORD],
      ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-11-02', '2026-11-20', '2026-11-20', CAMPO],
      ['validacion_g2', 'Validación cruzada y vigencias', 'G2', '2026-11-23', '2026-12-03', null, ING],
      ['ingreso_cfe', 'Ingreso de la solicitud a CFE', 'G3', '2026-12-04', '2026-12-08', null, COORD],
    ],
    observaciones: [{ origen: 'interna', compuerta: 'G2', descripcion: 'Firmar el checklist de consistencia antes de integrar la carpeta física', estado: 'en_atencion', fechaRegistro: '2026-11-26', fechaCompromiso: '2026-12-03', responsable: ING }],
    acciones: [['2026-11-23', 'Revisar vigencias del expediente', ING, 'completada'], ['2026-11-30', 'Aprobar checklist de consistencia', ING, 'pendiente']],
  }),
  crearCasoDemo({
    id: 'demo-kv-012', folio: 'KV-2026-012', nombre: 'Sistema fotovoltaico comercial · 48 kW', cliente: 'Hotel Costa Norte (demo)',
    municipio: 'Puerto Peñasco', etapa: 'G3', potenciaAcKw: 48, recibidos: [],
    hitos: [
      g0('2026-10-05', '2026-10-09'),
      ['acopio_completo', 'Acopio legal y técnico del expediente', 'G1', '2026-10-12', '2026-10-30', '2026-11-03', COORD],
      ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-10-12', '2026-11-06', '2026-11-06', CAMPO],
      ['validacion_g2', 'Validación cruzada y vigencias', 'G2', '2026-11-09', '2026-11-18', '2026-11-18', ING],
      ['ingreso_cfe', 'Ingreso de la solicitud a CFE', 'G3', '2026-11-19', '2026-11-25', '2026-11-24', COORD],
      ['dictamen_uvie', 'Verificación UVIE', 'G3', '2026-11-26', '2026-12-09', null, UVIE],
    ],
    observaciones: [{ origen: 'cfe', compuerta: 'G3', descripcion: 'El recibo de servicio venció durante la revisión: entregar un recibo vigente', estado: 'en_atencion', fechaRegistro: '2026-12-01', fechaCompromiso: '2026-12-04', responsable: COORD }],
    acciones: [['2026-11-23', 'Ingresar la solicitud a CFE', COORD, 'completada'], ['2026-11-30', 'Obtener recibo vigente del cliente', COORD, 'pendiente']],
    ajustar: (p) => ({ ...p, documentos: p.documentos.map((d) => (d.tipo === 'recibo_cfe' ? { ...d, fechaVigencia: '2026-11-30' } : d)) }),
  }),
  delPortal(preparacion.folio, 'preparación y revisión documental', {
    etapa: 'G1', recibidos: ['identificacion_oficial', 'croquis', 'diagrama_unifilar'],
    hitos: [
      g0('2026-11-09', '2026-11-13'),
      ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-11-16', '2026-11-25', '2026-11-25', CAMPO],
      ['acopio_completo', 'Acopio legal y técnico del expediente', 'G1', '2026-11-18', '2026-12-07', null, COORD],
      ['validacion_g2', 'Validación cruzada y vigencias', 'G2', '2026-12-08', '2026-12-11', null, ING],
    ],
    observaciones: [{ origen: 'interna', compuerta: 'G1', descripcion: 'Carta poder: falta la firma del segundo testigo', estado: 'en_atencion', fechaRegistro: '2026-11-26', fechaCompromiso: '2026-12-03', responsable: COORD }],
    acciones: [['2026-11-23', 'Revisar los documentos personales del cliente', COORD, 'completada'], ['2026-11-30', 'Recibir la carta poder corregida', COORD, 'pendiente']],
  }),
  delPortal(entrega.folio, 'documentación preparada para entrega física', {
    etapa: 'G2', recibidos: ['solicitud', 'evidencia_fotografica', 'dictamen_uvie'],
    hitos: [
      g0('2026-11-02', '2026-11-05'),
      ['acopio_completo', 'Acopio legal y técnico del expediente', 'G1', '2026-11-09', '2026-11-23', '2026-11-23', COORD],
      ['obra_terminada', 'Instalación FV terminada', 'G1', '2026-11-09', '2026-11-20', '2026-11-20', CAMPO],
      ['validacion_g2', 'Validación cruzada y recepción física', 'G2', '2026-11-24', '2026-12-04', null, ING],
      ['ingreso_cfe', 'Ingreso de la solicitud a CFE', 'G3', '2026-12-07', '2026-12-09', null, COORD],
    ],
    acciones: [['2026-11-23', 'Prevalidar los once requisitos', ING, 'completada'], ['2026-11-30', 'Agendar la entrega física', COORD, 'pendiente']],
  }),
  delPortal(aprobada.folio, 'solicitud aprobada por CFE', {
    etapa: 'G3', recibidos: ['dictamen_uvie', 'oficio_resolutivo'],
    hitos: [...HITOS_TRAMITE, ['contrato_firmado', 'Formalización de contratos', 'G3', '2026-11-16', '2026-12-04', null, COORD]],
    acciones: ACCIONES_TRAMITE,
  }),
  delPortal(medidor.folio, 'instalación del medidor', {
    etapa: 'G3', recibidos: ['dictamen_uvie', 'oficio_resolutivo', 'contrato_interconexion', 'contrato_contraprestacion'],
    hitos: [...HITOS_TRAMITE,
      ['contrato_firmado', 'Formalización de contratos', 'G3', '2026-11-16', '2026-11-18', '2026-11-18', COORD],
      ['interconexion', 'Instalación del medidor e interconexión', 'G3', '2026-11-19', '2026-12-10', null, 'CFE'],
    ],
    acciones: ACCIONES_TRAMITE,
  }),
  delPortal(concluida.folio, 'interconexión concluida', {
    etapa: 'concluido', recibidos: [],
    hitos: [...HITOS_TRAMITE,
      ['contrato_firmado', 'Formalización de contratos', 'G3', '2026-11-16', '2026-11-18', '2026-11-18', COORD],
      ['interconexion', 'Instalación del medidor e interconexión', 'G3', '2026-11-19', '2026-11-23', '2026-11-21', 'CFE'],
    ],
    acciones: ACCIONES_TRAMITE,
  }),
];
