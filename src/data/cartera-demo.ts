import type { Proyecto } from '@/domain/proyecto/proyecto';
import { catalogoRequisitosBase } from './catalogo-requisitos.mock';
import { kv2026004Demo } from './kv-2026-004.demo';
import { demosPortal } from './demos-portal';
import { TITULAR_DEMO } from './personas-demo';

type EtapaDemo = 'G0' | 'G1' | 'G2' | 'G3';

interface CasoDemo {
  id: string;
  folio: string;
  nombre: string;
  cliente: string;
  municipio: string;
  etapa: EtapaDemo;
  potenciaAcKw: number;
  observacionCfe?: string;
}

function crearCasoDemo(caso: CasoDemo): Proyecto {
  const base = kv2026004Demo;
  const ordenEtapas: EtapaDemo[] = ['G0', 'G1', 'G2', 'G3'];
  const indiceEtapa = ordenEtapas.indexOf(caso.etapa);
  const ordenCompuertas: Record<string, number> = { G0: 0, G1: 1, G2: 2, G3: 3 };
  const numeroPaneles = Math.round(caso.potenciaAcKw * 1.14 * 1000 / 615);
  const potenciaDcKwpDeclarada = Number((numeroPaneles * 615 / 1000).toFixed(3));
  const potenciaInversorKw = caso.potenciaAcKw / 4;
  const transformadorKva = Math.ceil(caso.potenciaAcKw * 1.25 / 5) * 5;
  const sistema = base.sistema ? {
    ...base.sistema, numeroPaneles, potenciaAcKw: caso.potenciaAcKw, potenciaInversorKw, transformadorKva,
  } : null;
  const configuracionTecnica = base.configuracionTecnica
    ? { ...base.configuracionTecnica, numeroPaneles, potenciaDcKwpDeclarada, potenciaAcKw: caso.potenciaAcKw, potenciaInversorKw, transformadorKva }
    : base.configuracionTecnica;
  const hitos = base.hitos?.map((hito) => {
    if (caso.etapa === 'G0' && hito.tipo === 'consulta_capacidad') {
      return { ...hito, inicioPlan: '2026-11-24', finPlan: '2026-11-30', finReal: null };
    }
    if (hito.tipo === 'obra_terminada') {
      if (caso.etapa === 'G0') return { ...hito, inicioPlan: '2026-12-10', finPlan: '2026-12-18', finReal: null };
      if (caso.etapa === 'G1') return { ...hito, inicioPlan: '2026-12-02', finPlan: '2026-12-10', finReal: null };
      return { ...hito, inicioPlan: '2026-11-16', finPlan: '2026-11-20', finReal: '2026-11-20' };
    }
    if (caso.etapa === 'G1' && hito.tipo === 'acopio_completo') {
      return { ...hito, inicioPlan: '2026-11-23', finPlan: '2026-11-30', finReal: null };
    }
    if (['G2', 'G3'].includes(caso.etapa) && hito.tipo === 'acopio_completo') {
      return { ...hito, inicioPlan: '2026-11-09', finPlan: '2026-11-18', finReal: '2026-11-18' };
    }
    if (caso.etapa === 'G2' && hito.tipo === 'validacion_g2') {
      return { ...hito, inicioPlan: '2026-11-24', finPlan: '2026-12-01', finReal: null };
    }
    if (caso.etapa === 'G3' && hito.tipo === 'validacion_g2') {
      return { ...hito, inicioPlan: '2026-11-19', finPlan: '2026-11-24', finReal: '2026-11-24' };
    }
    if (caso.etapa === 'G3' && hito.tipo === 'ingreso_cfe') {
      return { ...hito, inicioPlan: '2026-11-24', finPlan: '2026-11-25', finReal: '2026-11-25' };
    }
    if (caso.etapa === 'G3' && hito.tipo === 'dictamen_uvie') {
      return { ...hito, inicioPlan: '2026-11-26', finPlan: '2026-12-04', finReal: null };
    }
    return { ...hito };
  });

  const cronograma = hitos?.map(({ tipo: _tipo, ...actividad }) => actividad)
    ?? base.cronograma.map((actividad) => ({ ...actividad }));
  const observaciones = base.observaciones
    .filter((observacion) => ordenCompuertas[observacion.compuerta]! <= indiceEtapa)
    .map((observacion) => ({ ...observacion, id: `${caso.id}-${observacion.id}` }));
  if (caso.observacionCfe) {
    observaciones.push({
      id: `${caso.id}-cfe-1`,
      origen: 'cfe',
      compuerta: 'G3',
      descripcion: caso.observacionCfe,
      estado: 'en_atencion',
      fechaRegistro: '2026-11-25',
      fechaCompromiso: '2026-12-02',
      responsable: 'Coordinación administrativa',
    });
  }

  return {
    ...base,
    id: caso.id,
    folio: caso.folio,
    nombre: caso.nombre,
    cliente: caso.cliente,
    municipio: caso.municipio,
    estado: 'Sonora',
    esMock: true,
    sistema,
    configuracionTecnica,
    compuertas: base.compuertas.map((compuerta, indice) => ({
      ...compuerta,
      estado: indice < indiceEtapa ? 'liberada' : indice === indiceEtapa ? 'en_revision' : 'pendiente',
    })),
    documentos: base.documentos.filter((documento) => {
      const compuerta = catalogoRequisitosBase.find((requisito) => requisito.tipo === documento.tipo)?.compuerta;
      return compuerta !== undefined && ordenCompuertas[compuerta]! <= indiceEtapa;
    }).map((documento) => ({
      ...documento,
      id: `${caso.id}-${documento.id}`,
      datos: documento.datos.map((dato) => ({ ...dato })),
    })),
    observaciones,
    cronograma,
    ...(hitos && { hitos }),
    acciones: base.acciones.map((accion) => ({ ...accion, id: `${caso.id}-${accion.id}` })),
    ...(base.aprobaciones && { aprobaciones: base.aprobaciones.map((aprobacion) => ({ ...aprobacion })) }),
  };
}

const ESCENARIOS_PORTAL: readonly [string, string, EtapaDemo][] = [
  [demosPortal[1].folio, 'Interconexión FV 40 kW · preparación y revisión documental', 'G1'],
  [demosPortal[2].folio, 'Interconexión FV 40 kW · documentación preparada para entrega física', 'G2'],
  [demosPortal[3].folio, 'Interconexión FV 40 kW · solicitud aprobada por CFE', 'G3'],
  [demosPortal[4].folio, 'Interconexión FV 40 kW · instalación del medidor', 'G3'],
  [demosPortal[5].folio, 'Interconexión FV 40 kW · interconexión concluida', 'G3'],
];

/** Casos ficticios para recorrer la cartera desde prefactibilidad hasta seguimiento con CFE. */
export const carteraDemo: readonly Proyecto[] = [
  crearCasoDemo({
    id: 'demo-kv-001', folio: 'KV-2026-001', nombre: 'Sistema fotovoltaico comercial · 25 kW',
    cliente: 'Comercial del Desierto (demo)', municipio: 'Hermosillo', etapa: 'G0', potenciaAcKw: 25,
  }),
  crearCasoDemo({
    id: 'demo-kv-002', folio: 'KV-2026-002', nombre: 'Sistema fotovoltaico industrial · 60 kW',
    cliente: 'Empaques del Pacífico (demo)', municipio: 'Guaymas', etapa: 'G1', potenciaAcKw: 60,
  }),
  crearCasoDemo({
    id: 'demo-kv-003', folio: 'KV-2026-003', nombre: 'Sistema fotovoltaico agrícola · 35 kW',
    cliente: 'Agrovalle Sonora (demo)', municipio: 'Cajeme', etapa: 'G2', potenciaAcKw: 35,
  }),
  crearCasoDemo({
    id: 'demo-kv-012', folio: 'KV-2026-012', nombre: 'Sistema fotovoltaico comercial · 48 kW',
    cliente: 'Hotel Costa Norte (demo)', municipio: 'Puerto Peñasco', etapa: 'G3', potenciaAcKw: 48,
    observacionCfe: 'Confirmar la vigencia del recibo de servicio para continuar con la revisión del expediente.',
  }),
  // Escenarios 2 a 6 del portal del cliente: mismo folio y mismo titular ficticio que ve el cliente.
  ...ESCENARIOS_PORTAL.map(([folio, nombre, etapa]) => crearCasoDemo({
    id: 'demo-' + folio.toLowerCase(), folio, nombre, etapa, cliente: TITULAR_DEMO.nombre + ' (demo)', municipio: 'Hermosillo', potenciaAcKw: 40,
  })),
];
