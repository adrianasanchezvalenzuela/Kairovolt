import { describe, expect, it } from 'vitest';
import { evaluarActividad, type Actividad } from '../domain/cronograma/actividad';
import { abiertoInicial, agruparCronograma, geometria, lineaDeTiempo, ordenarFilas, porcentajeCompletadas, type FilaActividad } from './cronograma-vista';
import type { ItemCartera } from './cartera';

const HOY = '2026-12-02';
const act = (id: string, inicioPlan: string, finPlan: string, finReal: string | null = null): Actividad => ({ id, nombre: id, compuerta: 'G1', inicioPlan, finPlan, finReal, responsable: null });
const item = (folio: string, actividades: Actividad[]) => ({
  proyecto: { id: folio.toLowerCase(), folio, nombre: 'P ' + folio, compuertas: [{ id: 'G0', estado: 'liberada' }, { id: 'G1', estado: 'en_proceso' }], hitos: [{ ...actividades[0]!, tipo: 'obra_terminada' }] },
  analisis: { seguimiento: { actividades: actividades.map((a) => evaluarActividad(a, HOY)) } },
}) as unknown as ItemCartera;
const cartera = [item('KV-1', [act('a', '2026-11-20', '2026-11-25', '2026-11-25')]), item('KV-2', [act('b', '2026-11-01', '2026-11-10'), act('c', '2026-12-01', '2026-12-20'), act('d', '2026-12-10', '2026-12-12')])];
const todo = { estado: 'todas' as const, folio: 'todos', compuerta: 'todas' };
const filas = () => agruparCronograma(cartera, todo).flatMap((g) => g.filas);
const de = (id: string): FilaActividad => filas().find((f) => f.evaluada.actividad.id === id)!;

describe('cronograma: agrupación y orden', () => {
  it('filtra por estado, proyecto y etapa, conservando los totales del proyecto', () => {
    const g = agruparCronograma(cartera, { ...todo, estado: 'atrasada' });
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ folio: 'KV-2', total: 3, atrasadas: 1, completadas: 0, etapa: 'G1' });
    expect(g[0]!.filas).toHaveLength(1);
    expect(agruparCronograma(cartera, { ...todo, estado: 'abiertas' }).flatMap((x) => x.filas)).toHaveLength(3);
    expect(agruparCronograma(cartera, { ...todo, folio: 'KV-1', compuerta: 'G3' })).toHaveLength(0);
  });
  it('abre al entrar el primer proyecto con atrasos', () => expect(abiertoInicial(agruparCronograma(cartera, todo))).toBe('KV-2'));
  it('ordena por prioridad y por fecha comprometida', () => {
    const ids = (o: 'prioridad' | 'fecha' | 'fecha-desc') => ordenarFilas(filas(), o).map((f) => f.evaluada.actividad.id);
    expect(ids('prioridad')).toEqual(['b', 'c', 'd', 'a']);
    expect(ids('fecha')).toEqual(['b', 'a', 'd', 'c']);
    expect(ids('fecha-desc')).toEqual(['c', 'd', 'a', 'b']);
  });
  it('sin actividades no hay porcentaje', () => expect([porcentajeCompletadas(0, 0), porcentajeCompletadas(1, 3)]).toEqual([null, 33]));
});

describe('cronograma: escala y barras', () => {
  it('cada escala cubre hoy y todas las fechas; los fines de semana solo en días y semanas', () => {
    for (const e of ['dias', 'semanas', 'meses'] as const) {
      const t = lineaDeTiempo(filas(), HOY, e);
      expect(t.desde <= '2026-11-01' && t.hasta >= '2026-12-20').toBe(true);
      expect(t.ancho).toBeGreaterThanOrEqual(900);
      expect(t.finesDeSemana.length > 0).toBe(e !== 'meses');
    }
  });
  it('no inventa ejecución: solo hay barra ejecutada con fin real', () => {
    const t = lineaDeTiempo(filas(), HOY, 'dias');
    expect(geometria(de('a'), t, HOY)).toMatchObject({ retraso: null, real: { ancho: 6 * 36 } });
    const atrasada = geometria(de('b'), t, HOY);
    expect(atrasada.real).toBeNull();
    expect(atrasada.retraso).toEqual({ x: t.x('2026-11-11'), ancho: 22 * 36 });
    expect(geometria(de('c'), t, HOY)).toMatchObject({ real: null, retraso: null });
  });
  it('el hito se coloca en el fin real o planeado y solo si es visible', () => {
    const t = lineaDeTiempo(filas(), HOY, 'dias');
    expect(geometria(de('a'), t, HOY).hito).toBe(t.x('2026-11-25') + 18);
    expect(geometria(de('c'), t, HOY).hito).toBeNull();
  });
});
