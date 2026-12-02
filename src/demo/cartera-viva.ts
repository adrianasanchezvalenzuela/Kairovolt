/**
 * Une el expediente interno de la demostración con lo que ocurre en el portal del cliente (mismo folio): las revisiones y los
 * avances del trámite hechos en cualquiera de los dos lados cambian el expediente, los bloqueos y los indicadores.
 */
import { catalogoRequisitosBase } from '../data/catalogo-requisitos.mock';
import { documentoDemo } from '../data/documentos-demo';
import { ORDEN_COMPUERTAS } from '../domain/compuertas/compuerta';
import type { DocumentoExpediente, TipoDocumento } from '../domain/documentos/documento';
import type { TipoHito } from '../domain/entidades/hito';
import type { Observacion } from '../domain/observaciones/observacion';
import type { Proyecto } from '../domain/proyecto/proyecto';
import { DOCUMENTOS_DEMO, esFavorable, esFolioDocumentalDemo, leerExpedienteDemo, type EstadoFolio } from './expediente-demo';
import { esFolioTramite, leerTramite, type TramiteDemo } from './tramite-demo';

const REVISION: Record<string, NonNullable<Proyecto['revisionDocumental']>[TipoDocumento]> = {
  en_revision: 'en_revision', en_revision_tecnica: 'en_revision', por_corregir: 'rechazado', lista_para_firmar: 'preparado',
};

export function conExpedienteDelPortal(p: Proyecto, e: EstadoFolio, recibidoFisico: boolean): Proyecto {
  const documentos = new Map<TipoDocumento, DocumentoExpediente>(p.documentos.map((d) => [d.tipo, d]));
  const revision: NonNullable<Proyecto['revisionDocumental']> = {};
  let observaciones: Observacion[] = p.observaciones;
  for (const def of DOCUMENTOS_DEMO) {
    const tipo = def.id as TipoDocumento;
    const estado = e.docs[def.id]?.estado ?? 'pendiente';
    const compuerta = catalogoRequisitosBase.find((r) => r.tipo === tipo)?.compuerta ?? 'G1';
    const esDelDocumento = (o: Observacion) => o.origen === 'interna' && o.descripcion.toLowerCase().startsWith(def.corto.toLowerCase() + ':');
    if (esFavorable(estado)) {
      if (!documentos.has(tipo)) documentos.set(tipo, documentoDemo(p.id, tipo));
      revision[tipo] = recibidoFisico ? 'validado_fisico' : 'prevalidado';
      observaciones = observaciones.map((o) => (esDelDocumento(o) ? { ...o, estado: 'cerrada' } : o));
      continue;
    }
    documentos.delete(tipo);
    const marca = REVISION[estado];
    if (marca) revision[tipo] = marca;
    const comentario = e.docs[def.id]?.observacion;
    if (estado === 'por_corregir' && !observaciones.some((o) => esDelDocumento(o) && o.estado !== 'cerrada')) {
      observaciones = [...observaciones, {
        id: `${p.id}-portal-${tipo}`, origen: 'interna', compuerta, estado: 'abierta',
        descripcion: `${def.corto}: ${comentario?.texto ?? 'IDC solicitó una corrección'}`,
        fechaRegistro: (comentario?.fecha ?? '').slice(0, 10) || '2026-11-26', fechaCompromiso: null, responsable: null,
      }];
    }
  }
  return { ...p, documentos: [...documentos.values()], revisionDocumental: revision, observaciones };
}

export function conTramiteDelPortal(p: Proyecto, t: TramiteDemo): Proyecto {
  const dia = (iso: string | undefined) => iso?.slice(0, 10) ?? null;
  const { interconexion, contraprestacion } = t.contratos;
  const contratos = interconexion.formalizadoEn && contraprestacion.formalizadoEn
    ? [interconexion.formalizadoEn, contraprestacion.formalizadoEn].sort()[1]! : undefined;
  const reales: Partial<Record<TipoHito, string | null>> = {
    ingreso_cfe: dia(t.ingresoCfe), contrato_firmado: dia(contratos), interconexion: dia(t.interconexionFisica),
  };
  const hitos = p.hitos?.map((h) => {
    const real = h.tipo ? reales[h.tipo] : undefined;
    return { ...h, finReal: real === undefined ? h.finReal : real };
  });
  const publicados: [TipoDocumento, boolean][] = [
    ['oficio_resolutivo', !!t.resolucion],
    ['contrato_interconexion', interconexion.estado === 'formalizado'],
    ['contrato_contraprestacion', contraprestacion.estado === 'formalizado'],
    ['medidor_bidireccional', t.instalacion.estado === 'instalada'],
  ];
  const documentos = p.documentos.filter((d) => !publicados.some(([tipo]) => tipo === d.tipo));
  for (const [tipo, existe] of publicados) if (existe) documentos.push(documentoDemo(p.id, tipo));
  return {
    ...p, documentos,
    ...(hitos && { hitos, cronograma: hitos.map(({ tipo: _tipo, ...a }) => a) }),
    compuertas: t.cierre ? ORDEN_COMPUERTAS.map((id) => ({ id, estado: 'liberada' as const })) : p.compuertas,
  };
}

/** El proyecto tal como está hoy según el portal de la demostración. */
export function proyectoVivo(p: Proyecto): Proyecto {
  if (!esFolioDocumentalDemo(p.folio)) return p;
  const tramite = esFolioTramite(p.folio) ? leerTramite(p.folio) : null;
  const base = conExpedienteDelPortal(p, leerExpedienteDemo(p.folio), !!tramite?.recepcionFisica);
  return tramite ? conTramiteDelPortal(base, tramite) : base;
}
