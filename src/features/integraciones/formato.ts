/** Fecha y hora en Hermosillo. */
export const fechaHora = (iso: string): string => new Date(iso).toLocaleString('es-MX', { timeZone: 'America/Hermosillo', dateStyle: 'short', timeStyle: 'short' });
