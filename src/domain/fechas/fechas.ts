/** Días de `desde` a `hasta` (fechas ISO YYYY-MM-DD). Positivo si `hasta` es posterior. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
}

/** Fecha ISO desplazada `dias` días (negativo = hacia atrás). */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(fecha) + dias * 86_400_000).toISOString().slice(0, 10);
}
