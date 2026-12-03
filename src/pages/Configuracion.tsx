import { useEffect, useState } from 'react';
import { UMBRAL_SIN_MOVIMIENTO_DIAS } from '@/application/cartera';
import { CONFIGURACION_BLOQUEO_POR_DEFECTO } from '@/domain/compuertas/bloqueo';
import { NOMBRE_COMPUERTA } from '@/domain/compuertas/compuerta';
import { CONFIGURACION_ZONA_POR_DEFECTO } from '@/domain/checklist/checklist';
import { META_PAER_PORCENTAJE } from '@/domain/indicadores/paer';
import { CATALOGO_REGLAS } from '@/domain/reglas/configuracion';
import { PARES_POR_DEFECTO } from '@/domain/tiempos/tiempos';
import { PERMISOS } from '@/domain/usuarios/permisos';
import { puede } from '@/domain/usuarios/permisos';
import { ROLES_USUARIO } from '@/domain/usuarios/rol';
import { useFuenteDatos } from '@/hooks/FuenteDatos';
import { useFiltroUrl } from '@/hooks/useFiltroUrl';
import { esRutaDemo } from '@/demo/modo';
import { AgendaConfigurada, Auditoria, Equipo, Modalidad, Notificaciones } from '@/components/feature/ConfiguracionSecciones';
import type { RequisitoDocumental } from '@/domain/checklist/catalogo';
import type { RevisionDigital } from '@/domain/checklist/preparacion';
import { AlertPanel } from '@/components/ui/AlertPanel';
import { ListaPaginada } from '@/components/ui/ListaPaginada';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/Tabs';
import { Segmentos } from '@/components/ui/Segmentos';
import { useSearchParams } from 'react-router-dom';
import { Integraciones } from '@/pages/Integraciones';
import { Usuarios } from '@/pages/Usuarios';

/** Cinco pestañas; `seccion` sigue identificando cada vista, así que los enlaces anteriores no cambian. */
const GRUPOS = [
  { id: 'general', etiqueta: 'General', secciones: ['agenda', 'notificaciones'] },
  { id: 'usuarios', etiqueta: 'Usuarios y permisos', secciones: ['equipo', 'cuentas', 'permisos'] },
  { id: 'integraciones', etiqueta: 'Integraciones', secciones: ['integraciones'] },
  { id: 'reglas', etiqueta: 'Reglas y parámetros', secciones: ['reglas', 'requisitos', 'parametros'] },
  { id: 'auditoria', etiqueta: 'Auditoría', secciones: ['auditoria'] },
] as const;
const NOMBRE_SECCION: Record<string, string> = {
  agenda: 'Agenda', notificaciones: 'Notificaciones', equipo: 'Equipo IDC', cuentas: 'Cuentas de usuario', permisos: 'Roles y permisos',
  integraciones: 'Integraciones', reglas: 'Reglas ReadyCheck', requisitos: 'Requisitos documentales', parametros: 'Parámetros operativos', auditoria: 'Auditoría',
};
const SECCIONES: readonly string[] = GRUPOS.flatMap((g) => [...g.secciones]);
const TONO_SEV = { bloqueante: 'error', mayor: 'alerta', menor: 'info', informativa: 'neutro' } as const;
const ACCIONES_ETIQUETA: Record<string, string> = {
  ver_datos: 'Ver datos', sincronizar_zoho: 'Sincronizar con Zoho', descubrir_zoho: 'Explorar Zoho (administración)', gestionar_usuarios: 'Gestionar usuarios',
  aprobar_excepciones: 'Aprobar excepciones', gestionar_validaciones: 'Registrar observaciones y resoluciones', liberar_compuertas: 'Liberar compuertas', gestionar_portal: 'Gestionar el portal del cliente',
};

/** Configuración vigente. Cada sección dice si se edita aquí o es solo lectura; no se simulan guardados sin persistencia. */
export function Configuracion() {
  const { usuario, fuente, catalogo: catalogoFuente } = useFuenteDatos();
  const [tab, setTab] = useFiltroUrl<string>('seccion', 'agenda', SECCIONES);
  const [, setParams] = useSearchParams();
  const demo = esRutaDemo();
  const grupo = GRUPOS.find((g) => (g.secciones as readonly string[]).includes(tab))!;
  const verCuentas = !demo && puede(usuario?.rol, 'gestionar_usuarios');
  const visibles = grupo.secciones.filter((s) => s !== 'cuentas' || verCuentas || tab === 'cuentas');
  /** Al cambiar de pestaña se abre su primera vista y se suelta la subpestaña de integraciones. */
  const abrirGrupo = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('seccion', GRUPOS.find((g) => g.id === id)!.secciones[0]); n.delete('pestana'); return n; }, { replace: true });
  const editaRequisitos = fuente === 'zoho' && puede(usuario?.rol, 'gestionar_portal');
  const [requisitos, setRequisitos] = useState<RequisitoDocumental[] | null>(null);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);
  const [guardandoModo, setGuardandoModo] = useState<string | null>(null);
  const bloqueo = CONFIGURACION_BLOQUEO_POR_DEFECTO;
  useEffect(() => { void catalogoFuente.listarAdministrativo().then(setRequisitos).catch((e: unknown) => setErrorCatalogo(e instanceof Error ? e.message : 'No se pudo cargar el catálogo.')); }, [catalogoFuente]);

  async function configurarModo(id: string, modo: RevisionDigital) {
    setGuardandoModo(id);
    setErrorCatalogo(null);
    try {
      const r = await fetch('/api/admin/revision/catalogo/' + encodeURIComponent(id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'kairovolt' }, body: JSON.stringify({ modo }),
      });
      if (!r.ok) throw new Error('No se pudo guardar la modalidad de revisión digital.');
      catalogoFuente.invalidar();
      setRequisitos((items) => items?.map((item) => item.id === id ? { ...item, revisionDigital: modo } : item) ?? null);
    } catch (e) { setErrorCatalogo(e instanceof Error ? e.message : 'No se pudo guardar.'); }
    finally { setGuardandoModo(null); }
  }

  return (
    <>
      <PageHeader titulo="Configuración" meta="Valores vigentes del sistema. Los marcados «supuesto» son propuestas por confirmar con IDC, no requisitos de CFE." />
      <Tabs tabs={GRUPOS} activa={grupo.id} onCambiar={abrirGrupo} etiqueta="Secciones de configuración">
        {visibles.length > 1 && <Segmentos etiqueta={grupo.etiqueta} activa={tab} onCambiar={setTab} opciones={visibles.map((s) => ({ id: s, texto: NOMBRE_SECCION[s]! }))} />}
        {tab === 'integraciones' && <Integraciones />}
        {tab === 'cuentas' && (demo ? <p className="kv-vacio kv-caja">Las cuentas del personal se administran en el panel real.</p> : <Usuarios />)}
        {tab === 'equipo' && <Equipo puedeGestionar={puede(usuario?.rol, 'gestionar_usuarios')} />}
        {tab === 'agenda' && <AgendaConfigurada />}
        {tab === 'notificaciones' && <Notificaciones demo={demo} />}
        {tab === 'auditoria' && <Auditoria demo={demo} autorizado={puede(usuario?.rol, 'gestionar_usuarios')} />}
        {tab === 'reglas' && <Modalidad editable={false} nota="Las reglas se definen en el código del motor; cambiar una requiere una versión nueva." />}
        {tab === 'requisitos' && <Modalidad editable={editaRequisitos} nota={editaRequisitos ? 'Puedes cambiar la modalidad de revisión digital; se guarda en Supabase.' : 'La modalidad de revisión digital se edita con datos reales y permiso de gestión del portal.'} />}
        {tab === 'permisos' && <Modalidad editable={false} nota="El servidor exige esta matriz en cada petición." />}
        {tab === 'parametros' && <Modalidad editable={false} nota="Valores del dominio." />}
        {tab === 'reglas' && (
          <ListaPaginada elementos={CATALOGO_REGLAS} porPagina={8} etiqueta="Reglas de validación">
          {(pagina) => <div className="kv-tabla-scroll">
            <table className="kv-tabla-texto" aria-label="Catálogo de reglas">
              <thead><tr><th scope="col">Regla</th><th scope="col">Qué comprueba</th><th scope="col">Severidad</th><th scope="col">Decisión humana</th><th scope="col">Origen de los valores</th></tr></thead>
              <tbody>
                {pagina.map((r) => (
                  <tr key={r.id}>
                    <td className="kv-nowrap"><span className="kv-mono">{r.id}</span>{!r.activa && <StatusBadge>Inactiva</StatusBadge>}<span className="kv-doc__detalle">{r.nombre}</span></td>
                    <td>{r.descripcion}</td>
                    <td><StatusBadge tono={TONO_SEV[r.severidad]}>{r.severidad}</StatusBadge></td>
                    <td>{r.requiereAprobacionHumana ? 'Sí' : 'No'}</td>
                    <td>{r.supuesto ? <StatusBadge tono="alerta" variante="suave">Supuesto por confirmar</StatusBadge> : <StatusBadge tono="ok" variante="suave">Definido</StatusBadge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
          </ListaPaginada>
        )}
        {tab === 'requisitos' && errorCatalogo && <AlertPanel tono="error" titulo="Catálogo no disponible">{errorCatalogo}</AlertPanel>}
        {tab === 'requisitos' && !requisitos && !errorCatalogo && <p role="status">Cargando catálogo documental…</p>}
        {tab === 'requisitos' && requisitos && (
          <section aria-label="Requisitos documentales" style={{ marginBottom: 16 }}>
            <h3 style={{ margin: '0 0 6px' }}>Requisitos documentales por compuerta</h3>
            <ListaPaginada elementos={requisitos} porPagina={8} etiqueta="Requisitos documentales">
            {(pagina) => <div className="kv-tabla-scroll">
              <table className="kv-tabla-texto" aria-label="Requisitos documentales por compuerta">
                <thead><tr><th scope="col">Documento / código</th><th scope="col">Etapa / categoría</th><th scope="col">Canal / obligación</th><th scope="col">Vigencia / aportante</th><th scope="col">IDC</th></tr></thead>
                <tbody>
                  {pagina.map((r) => (
                    <tr key={r.codigo}>
                      <td>{r.nombre}<div className="kv-doc__detalle">{r.codigo}{!r.activo && ' · Inactivo'}</div><details><summary>Ver guía y campos</summary><div className="kv-doc__detalle">{r.descripcion && <p>{r.descripcion}</p>}{r.condicion && <p>Condición: {r.condicion}</p>}{r.instruccionesCliente && <p>{r.instruccionesCliente}</p>}{r.camposEsperados.length > 0 && <p>Campos: {r.camposEsperados.join(' · ')}</p>}{r.ejemplosAutorizados.length > 0 && <p>Ejemplos autorizados: {r.ejemplosAutorizados.join(' · ')}</p>}<p>{r.generacionAutomatica ? 'Generación automática habilitada' : 'Sin generación automática'}</p></div></details></td>
                      <td>{r.compuerta ? `${r.compuerta} · ${NOMBRE_COMPUERTA[r.compuerta]}` : 'Pendiente de mapeo'} · {r.categoria}</td>
                      <td>{r.canal === 'fisico' ? 'Físico / firma' : 'Digital'} · {r.obligatorio ? 'Obligatorio' : `Condicional: ${r.condicion ?? 'por definir'}`}
                        {r.activo && r.aportaCliente && fuente === 'zoho' && puede(usuario?.rol, 'gestionar_portal') &&
                          <label className="kv-campo">Revisión digital
                            <select value={r.revisionDigital ?? 'opcional'} disabled={guardandoModo !== null}
                              onChange={(e) => void configurarModo(r.id, e.target.value as RevisionDigital)}>
                              <option value="opcional">Opcional</option><option value="obligatoria">Obligatoria</option><option value="no_disponible">No disponible</option>
                            </select>
                          </label>}
                      </td>
                      <td>{r.requiereVigencia ? 'Requiere vigencia' : 'Sin vigencia declarada'} · {r.quienAporta}</td>
                      <td><StatusBadge tono={r.validacionIdc === 'validado' ? 'ok' : 'alerta'}>{r.validacionIdc === 'validado' ? 'Validado' : 'Pendiente'}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
            </ListaPaginada>
          </section>
        )}
        {tab === 'permisos' && (
          <ListaPaginada elementos={Object.entries(PERMISOS)} porPagina={6} etiqueta="Permisos">
          {(pagina) => <div className="kv-tabla-scroll">
            <table className="kv-tabla-texto" aria-label="Matriz de permisos">
              <thead><tr><th scope="col">Acción</th>{ROLES_USUARIO.map((r) => <th key={r.valor} scope="col">{r.etiqueta}</th>)}</tr></thead>
              <tbody>
                {pagina.map(([accion, roles]) => (
                  <tr key={accion}>
                    <th scope="row">{ACCIONES_ETIQUETA[accion] ?? accion}</th>
                    {ROLES_USUARIO.map((r) => <td key={r.valor}>{(roles as readonly string[]).includes(r.valor) ? <StatusBadge tono="ok" variante="suave">Sí</StatusBadge> : <span className="kv-suave">—</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="kv-suave">La matriz es la misma que exige el servidor en cada petición; ocultar un botón en pantalla no es seguridad. Algunas filas son supuestos por confirmar con IDC.</p>
          </div>}
          </ListaPaginada>
        )}
        {tab === 'parametros' && (
          <dl className="kv-dato">
            <dt>Meta PAER</dt><dd>Mayor a {META_PAER_PORCENTAJE}% por sesión semanal</dd>
            <dt>Compuertas con validaciones bloqueantes</dt><dd>{bloqueo.compuertasConValidaciones.join(', ')} (filtro anti-reingresos)</dd>
            <dt>Orígenes que bloquean su compuerta</dt><dd>{bloqueo.origenesQueBloquean.map((o) => o.toUpperCase()).join(', ')}</dd>
            <dt>Dictamen UVIE antes del ingreso</dt><dd>{CONFIGURACION_ZONA_POR_DEFECTO.uvieAntesDeIngreso ? 'Sí (se exige en G2)' : 'No (se exige en G3)'} <StatusBadge tono="alerta" variante="suave">Por zona, por confirmar</StatusBadge></dd>
            <dt>Aviso por falta de movimiento</dt><dd>{UMBRAL_SIN_MOVIMIENTO_DIAS} días sin que termine un hito <StatusBadge tono="alerta" variante="suave">Supuesto</StatusBadge></dd>
            <dt>Tramos de tiempo que se miden</dt><dd>{PARES_POR_DEFECTO.map((p) => p.etiqueta).join(' · ')}</dd>
          </dl>
        )}
      </Tabs>
    </>
  );
}
