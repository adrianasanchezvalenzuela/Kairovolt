import { CAMPOS } from '@/domain/validacion/campos';
import type { ResultadoValidacion } from '@/domain/reglas/tipos';
import type { ValidacionVista } from './ValidationCard';

const texto = (v: string | number | null): string | null => (v === null || v === '' ? null : String(v));
const etiquetaLimpia = (etiqueta: string): string => {
  const limpio = etiqueta.replace(/^\s*(?:documento|campo)\s*:\s*/i, '').replaceAll('_', ' ').trim();
  return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : etiqueta;
};
const tituloLimpio = (titulo: string): string => titulo.replace(/^\s*(?:[A-Z]{1,8}[\s_-]*)?(?:validaci[oó]n|regla)\s*[:.#-]?\s*/i, '').trim() || titulo;

/**
 * Convierte un resultado del motor de reglas al modelo de vista. Solo traduce: no evalúa ni decide.
 * `idsAbribles` = ids de documentos del expediente cuya evidencia se puede abrir (la configuración técnica no es un documento).
 */
export function aValidacionVistaResultado(r: ResultadoValidacion, idsAbribles: ReadonlySet<string>): ValidacionVista {
  const etiquetaCampo = (CAMPOS as Record<string, { etiqueta: string }>)[r.campo]?.etiqueta;
  const documento = r.documentosOrigen[0]?.nombre;
  const documentoEspecifico = r.campo.startsWith('documento:') ? texto(r.valorEsperado) : null;
  const tituloBase = tituloLimpio(r.reglaNombre);
  const titulo = r.reglaId === 'OBL-002' && documentoEspecifico
    ? `Documento obligatorio: ${documentoEspecifico}`
    : r.reglaId === 'OBL-001' && documento
      ? `Campos obligatorios: ${documento}`
      : r.reglaId === 'VIG-001' && documento
        ? `Documento vencido: ${documento}`
        : tituloBase;
  const categoria = etiquetaLimpia(etiquetaCampo ?? r.campo.replace(/^documento:/i, ''));
  const explicacion = r.reglaId === 'OBL-002'
    ? `No se encontró en el expediente${r.compuerta ? ` de ${r.compuerta}` : ''}.`
    : r.explicacion;
  return {
    id: r.huella,
    titulo,
    resultado: r.resultado,
    severidad: r.severidad,
    categoria,
    reglaId: r.reglaId,
    explicacion,
    esperado: texto(r.valorEsperado),
    encontrado: texto(r.valorEncontrado),
    evidencias: r.documentosOrigen.map((d) => ({ ...(idsAbribles.has(d.id) && { documentoId: d.id }), documento: d.nombre, valor: texto(d.valor), ...(etiquetaCampo && { campo: etiquetaCampo }) })),
    accionRecomendada: r.accionRecomendada,
    requiereAprobacionHumana: r.requiereAprobacionHumana,
  };
}

