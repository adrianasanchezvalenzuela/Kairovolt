import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Alertas, Compromiso, Etapa, Expediente } from './ProyectoPartes';
import type { ProyectoVista } from './ProyectoVista';
import '@/styles/proyectos.css';

export interface ProjectCardProps { proyecto: ProyectoVista }

/** Tarjeta de un proyecto: toda la superficie abre el proyecto; la próxima acción tiene su propio enlace. */
export function ProjectCard({ proyecto: p }: ProjectCardProps) {
  return (
    <article className="kv-pr-tarjeta" aria-label={`Proyecto ${p.nombre}`}>
      <header className="kv-pr-tarjeta__cab">
        <span className="kv-mono">{p.folio}</span>
        {p.estado && <StatusBadge tono={p.estado.tono} variante="suave" punto>{p.estado.texto}</StatusBadge>}
      </header>
      <div>
        <h3><Link className="kv-pr-tarjeta__enlace" to={p.to}>{p.nombre}</Link></h3>
        <p className="kv-pr-suave">{p.cliente} · {p.ubicacion}</p>
      </div>
      <dl className="kv-pr-datos">
        <div><dt>Potencia AC</dt><dd>{p.potenciaKw != null ? `${p.potenciaKw} kW` : <span className="kv-pr-suave">Sin dato</span>}</dd></div>
        <div><dt>Etapa actual</dt><dd><Etapa etapa={p.etapa} /></dd></div>
        <div><dt>Responsable de la actividad en curso</dt><dd>{p.responsable ?? <span className="kv-pr-suave">Sin dato</span>}</dd></div>
      </dl>
      <div className="kv-pr-bloque"><span className="kv-pr-rotulo">Expediente</span><Expediente p={p} /></div>
      <Alertas p={p} />
      <footer className="kv-pr-tarjeta__pie">
        {p.proxima && <div className="kv-pr-bloque"><span className="kv-pr-rotulo">Próxima acción</span><Link to={p.proxima.to} className="kv-pr-tarea">{p.proxima.texto}</Link><Compromiso p={p} /></div>}
        <span className="kv-pr-tarjeta__abrir" aria-hidden="true">Abrir proyecto<ChevronRight size={15} /></span>
      </footer>
    </article>
  );
}
