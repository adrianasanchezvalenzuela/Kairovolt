/**
 * Proyectos que YA existen en el portal de Zoho Projects, con su relación con Supabase. SOLO LECTURA: no crea ni cambia nada.
 * Zoho Projects es obligatorio; CRM y Supabase enriquecen y, si fallan, se dice cuál y por qué.
 */
import { evaluarVinculo, type ListadoVinculos, type ProyectoVinculado, type ReferenciaProyecto } from '../../src/application/vinculos';
import type { RegistroSync } from '../../src/application/integracion/puertos';
import type { ClienteSupabase } from '../supabase/cliente';
import { seg, type ClienteZoho } from '../zoho/cliente';
import { extraerLista, leerProyectos, listarPortales, registro, texto, type ProyectoZoho } from '../zoho/lectura';
import { MAPEO_ZOHO as M } from '../zoho/mapeo';
import { limpiarError } from './verificar';

export interface DependenciasVinculos {
  cli: ClienteZoho;
  sb: ClienteSupabase | null;
  projectsUrl: string;
  registros: () => Promise<readonly RegistroSync[]>;
  ahora: () => number;
  puedeVincular: boolean;
}

const compuertaDe = (p: ProyectoZoho | undefined): string | null =>
  !p || p.compuertas.length === 0 ? null : p.compuertas.find((c) => c.estado !== 'liberada')?.compuerta ?? 'Completo';

export async function listarVinculos(d: DependenciasVinculos): Promise<ListadoVinculos> {
  const { cli, sb } = d;
  if (!cli.portalId) throw new Error('Falta ZOHO_PROJECTS_PORTAL_ID en el servidor.');
  const advertencias: string[] = [];

  const p = M.projects.proyectos.campos;
  const crudos = extraerLista(await cli.projects('GET', `/api/v3/portal/${seg(cli.portalId)}/projects?index=1&range=100`), 'projects');
  if (crudos.length >= 100) advertencias.push('Se muestran los primeros 100 proyectos del portal.');

  const portal = await listarPortales(cli).then((l) => l.find((x) => x.id === cli.portalId)?.nombre ?? null).catch(() => null);

  let detalle: ProyectoZoho[] = [];
  try {
    detalle = (await leerProyectos(cli)).proyectos;
  } catch (e) {
    advertencias.push(`Zoho CRM: no se pudieron leer tratos ni clientes. ${limpiarError(e)}`);
    // Sin CRM se conservan compuertas leídas solo de Projects.
    detalle = await leerProyectos({ ...cli, crm: (async () => ({ data: [] })) as ClienteZoho['crm'] }).then((r) => r.proyectos)
      .catch((x: unknown) => { advertencias.push(`Zoho Projects: no se pudieron leer las tareas. ${limpiarError(x)}`); return []; });
  }

  let referencias: ReferenciaProyecto[] | null = null;
  let expedientes: Set<string> | null = null;
  if (!sb) advertencias.push('Supabase no está configurado: no se puede saber qué proyectos están vinculados.');
  else {
    try {
      const filas = await sb.rest<{ folio: string; id_externo: string }[]>('GET', '/referencias_externas?select=folio,id_externo&sistema=eq.zoho_projects&tipo=eq.proyecto&limit=1000');
      referencias = filas.map((f) => ({ folio: f.folio, idExterno: f.id_externo }));
    } catch (e) { advertencias.push(`Supabase (referencias): ${limpiarError(e)}`); }
    try {
      expedientes = new Set((await sb.rest<{ folio: string }[]>('GET', '/proyectos?select=folio&es_demo=eq.false&limit=1000')).map((f) => f.folio));
    } catch (e) { advertencias.push(`Supabase (expedientes): ${limpiarError(e)}`); }
  }
  const registros = await d.registros().catch((): RegistroSync[] => []);

  const base = crudos.flatMap((r) => {
    const zohoId = texto(r[p.id]);
    const nombre = texto(r[p.nombre]);
    if (!zohoId || !nombre) return [];
    return [{ zohoId, nombre, folio: M.folio.patronEnNombre.exec(nombre)?.[1]?.toUpperCase() ?? null, r }];
  });
  const web = d.projectsUrl.replace('://projectsapi.', '://projects.');

  const proyectos = base.map(({ r, ...x }): ProyectoVinculado => {
    const dz = detalle.find((y) => y.proyecto?.id === x.zohoId);
    const dueno = registro(r.owner);
    return {
      ...x,
      cliente: dz?.cliente?.nombre ?? null,
      compuerta: compuertaDe(dz),
      responsable: texto(dueno.full_name) ?? texto(dueno.name) ?? texto(r.owner_name),
      estadoZoho: texto(registro(r[p.estado]).name) ?? texto(r[p.estado]),
      tratoId: dz?.deal?.id || null,
      ...evaluarVinculo(x, base, referencias),
      expediente: expedientes && x.folio ? expedientes.has(x.folio) : x.folio ? null : false,
      ultimaSincronizacion: registros.filter((s) => s.folio === x.folio && s.estado === 'ok').map((s) => s.creadoEn).sort().at(-1) ?? null,
      urlZoho: portal ? `${web}/portal/${seg(portal)}#project/${seg(x.zohoId)}` : null,
    };
  }).sort((a, b) => Number(!a.folio) - Number(!b.folio) || (a.folio ?? '').localeCompare(b.folio ?? '') || a.nombre.localeCompare(b.nombre));

  const conProyecto = new Set(proyectos.map((x) => x.folio));
  return {
    leidoEn: new Date(d.ahora()).toISOString(), proyectos, advertencias, puedeVincular: d.puedeVincular,
    sinProyecto: [...(expedientes ?? [])].filter((f) => !conProyecto.has(f)).sort(),
  };
}
