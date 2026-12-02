/** Destinatarios del aviso de cita nueva en la DEMOSTRACIÓN. Nada se envía: solo se muestra a quién se avisaría. */
export const CLAVE_DESTINATARIOS = 'kairovolt:demo-destinatarios:v1';
export const DESTINATARIOS_INICIALES: readonly string[] = ['gestor.interconexion@idc.example'];

export const correoValido = (c: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) && c.length <= 254;

export function leerDestinatarios(): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(CLAVE_DESTINATARIOS) ?? 'null');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && correoValido(x)) : [...DESTINATARIOS_INICIALES];
  } catch {
    return [...DESTINATARIOS_INICIALES];
  }
}

export const guardarDestinatarios = (lista: readonly string[]): void => window.localStorage.setItem(CLAVE_DESTINATARIOS, JSON.stringify(lista));
