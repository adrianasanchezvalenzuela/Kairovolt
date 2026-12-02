import type { DocumentoExpediente, TipoDocumento } from '../domain/documentos/documento';
import type { DatoDeclarado } from '../domain/validacion/campos';
import { catalogoRequisitosBase } from './catalogo-requisitos.mock';

/** Valores técnicos ficticios compartidos por todos los documentos de un caso coherente: así no se contradicen entre sí. */
export const MODELO_PANEL_DEMO = 'CS6.2-66TB-615';
export const MODELO_INVERSOR_DEMO = 'GW10K-DEMO';
export const COORDENADAS_DEMO = { lat: 29.0729, lon: -110.9559 } as const;

const DATOS: Partial<Record<TipoDocumento, readonly DatoDeclarado[]>> = {
  solicitud: [{ campo: 'nivel_tension', valor: 'MT' }],
  croquis: [{ campo: 'coordenadas_croquis', valor: `${COORDENADAS_DEMO.lat}, ${COORDENADAS_DEMO.lon}` }, { campo: 'referencia_croquis', valor: 'Referencia ficticia de demostración' }],
  diagrama_unifilar: [{ campo: 'nivel_tension', valor: 'MT' }],
  ficha_tecnica: [{ campo: 'modelo_modulo', valor: MODELO_PANEL_DEMO }],
  certificado: [{ campo: 'modelo_modulo', valor: MODELO_PANEL_DEMO }],
  memoria_calculo: [{ campo: 'modelo_modulo', valor: MODELO_PANEL_DEMO }],
};

export const VIGENCIA_DEMO = '2027-06-30';

/** Documento ficticio y coherente de un tipo del catálogo. No tiene archivo: es un registro de demostración. */
export function documentoDemo(prefijo: string, tipo: TipoDocumento, extra: Partial<DocumentoExpediente> = {}): DocumentoExpediente {
  const requisito = catalogoRequisitosBase.find((r) => r.tipo === tipo);
  return {
    id: `${prefijo}-${tipo}`,
    tipo,
    nombre: requisito?.nombre ?? tipo,
    fechaEmision: null,
    fechaVigencia: requisito?.requiereVigencia ? VIGENCIA_DEMO : null,
    datos: (DATOS[tipo] ?? []).map((d) => ({ ...d })),
    ...extra,
  };
}
