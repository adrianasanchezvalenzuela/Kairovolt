/**
 * Correspondencia explícita entre el expediente interno (catálogo G0–G3) y lo que ve el cliente en el portal.
 * El portal muestra once requisitos; los demás NO desaparecen: siguen siendo del expediente interno de IDC.
 */
export const REQUISITOS_VISIBLES_CLIENTE = [
  'identificacion_oficial', 'carta_poder', 'constancia_situacion_fiscal', 'recibo_cfe', 'solicitud', 'croquis',
  'diagrama_unifilar', 'ficha_tecnica', 'certificado', 'evidencia_fotografica', 'dictamen_uvie',
] as const;

/** Requisitos fuera de los once, con el lugar del portal donde el cliente conoce su resultado (null = solo interno). */
export const REQUISITOS_FUERA_DE_LOS_ONCE: Readonly<Record<string, string | null>> = {
  consulta_capacidad_mt: null,
  datos_preliminares: null,
  acta_constitutiva: null, // solo persona moral
  memoria_calculo: null,
  checklist_consistencia: null,
  certificado_uiie: null, // condicional
  oficio_resolutivo: 'Documentos y recorrido (después de la resolución)',
  contrato_interconexion: 'Mis contratos',
  contrato_contraprestacion: 'Mis contratos',
  medidor_bidireccional: 'Mi instalación',
};

export const esVisibleParaCliente = (tipo: string) => (REQUISITOS_VISIBLES_CLIENTE as readonly string[]).includes(tipo);
