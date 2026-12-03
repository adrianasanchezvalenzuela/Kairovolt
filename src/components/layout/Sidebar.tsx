import { useEffect, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ExternalLink, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cx } from '@/components/ui/cx';

export interface ItemNav {
  to: string;
  etiqueta: string;
  /** Símbolo corto decorativo (el texto siempre está). */
  icono?: ReactNode;
  /** Solo activo con la ruta exacta (útil para «/»). */
  exacto?: boolean;
  /** Pendientes que esperan atención; se lee junto con `contadorTexto`. */
  contador?: number;
  contadorTexto?: string;
}
export interface SeccionNav { titulo?: string; items: readonly ItemNav[] }

export interface SidebarProps {
  marca: string;
  subtitulo?: string;
  /** Destino del logotipo. */
  inicio?: string;
  secciones: readonly SeccionNav[];
  /** En pantallas angostas es un panel deslizable; en anchas siempre está visible. */
  abierto?: boolean;
  onCerrar?: () => void;
  pie?: ReactNode;
  /** Enlace fijo al final que abre otra pestaña (fuera de los módulos del panel). */
  externo?: { href: string; etiqueta: string };
  /** Si se da `onPlegar`, en pantallas anchas se puede reducir a solo iconos. */
  plegado?: boolean;
  onPlegar?: () => void;
  /** Id del panel (lo referencia el botón de menú con `aria-controls`). */
  id?: string;
}

interface Ayuda { texto: string; arriba: number; izquierda: number }

/** Navegación lateral. Quien lo usa decide qué ítems mostrar (permisos incluidos): aquí no hay reglas de negocio. */
export function Sidebar({ marca, subtitulo, inicio = '/', secciones, abierto = false, onCerrar, pie, externo, plegado = false, onPlegar, id = 'kv-sidebar' }: SidebarProps) {
  useEffect(() => {
    if (!abierto || !onCerrar) return;
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto, onCerrar]);

  // Plegado, cada icono muestra su nombre al pasar el cursor o al enfocarlo con el teclado.
  const [ayuda, setAyuda] = useState<Ayuda | null>(null);
  const conAyuda = (texto: string) => {
    if (!plegado) return {};
    const mostrar = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setAyuda({ texto, arriba: r.top + r.height / 2, izquierda: r.right + 10 });
    };
    const ocultar = () => setAyuda(null);
    return { onMouseEnter: mostrar, onFocus: mostrar, onMouseLeave: ocultar, onBlur: ocultar };
  };

  return (
    <>
      {abierto && onCerrar && <button type="button" className="kv-sidebar__velo" onClick={onCerrar} aria-label="Cerrar menú" tabIndex={-1} />}
      <aside id={id} className={cx('kv-sidebar', abierto && 'kv-sidebar--abierto', plegado && 'kv-sidebar--plegado')} onScroll={() => setAyuda(null)}>
        <div className="kv-sidebar__cab">
          <Link to={inicio} className="kv-sidebar__marca" onClick={onCerrar}>
            <img className="kv-sidebar__logo" src="/brand/kairovolt-logo.svg" alt="" width="34" height="34" />
            <span className="kv-sidebar__marca-texto">
              <span>{marca}</span>
              {subtitulo && <small>{subtitulo}</small>}
            </span>
          </Link>
          {onPlegar && <button type="button" className="kv-sidebar__plegar" onClick={() => { setAyuda(null); onPlegar(); }} aria-pressed={plegado} aria-label={plegado ? 'Expandir menú' : 'Contraer menú'} {...conAyuda('Expandir menú')}>
            {plegado ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          </button>}
        </div>
        <nav aria-label="Navegación principal">
          {secciones.map((s, i) => (
            <div key={s.titulo ?? i} className="kv-sidebar__seccion">
              {s.titulo && <p className="kv-sidebar__titulo">{s.titulo}</p>}
              <ul className="kv-sidebar__lista">
                {s.items.map((it) => (
                  <li key={it.to}>
                    <NavLink to={it.to} end={it.exacto ?? false} className="kv-sidebar__enlace" onClick={onCerrar} {...conAyuda(it.etiqueta)}>
                      {it.icono && <span className="kv-sidebar__icono" aria-hidden="true">{it.icono}</span>}
                      <span className="kv-sidebar__texto">{it.etiqueta}</span>
                      {!!it.contador && <span className="kv-sidebar__contador" aria-label={`${it.contador} ${it.contadorTexto ?? 'pendientes'}`}>{it.contador > 99 ? '99+' : it.contador}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="kv-sidebar__final">
          {externo && <a className="kv-sidebar__enlace kv-sidebar__externo" href={externo.href} target="_blank" rel="noopener noreferrer" onClick={onCerrar} {...conAyuda(externo.etiqueta)}>
            <span className="kv-sidebar__icono" aria-hidden="true"><ExternalLink size={18} strokeWidth={1.75} /></span>
            <span className="kv-sidebar__texto">{externo.etiqueta}</span>
            <span className="kv-solo-lectores"> (se abre en una pestaña nueva)</span>
          </a>}
          {pie && <div className="kv-sidebar__pie">{pie}</div>}
        </div>
        {plegado && ayuda && <span className="kv-sidebar__ayuda" role="tooltip" style={{ top: ayuda.arriba, left: ayuda.izquierda }}>{ayuda.texto}</span>}
      </aside>
    </>
  );
}
