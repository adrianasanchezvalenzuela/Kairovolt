import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from '@/components/ui/Estados';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Alertas, Compromiso, Etapa, Expediente, fechaCorta } from './ProyectoPartes';
import type { ProyectoVista } from './ProyectoVista';
import '@/styles/proyectos.css';

export interface ProjectTableProps {
  proyectos: readonly ProyectoVista[];
  /** Descripción accesible de la tabla. */
  etiqueta?: string;
  /** Columna adicional con la última fecha registrada. */
  conMovimiento?: boolean;
}

export function ProjectTable({ proyectos, etiqueta = 'Proyectos', conMovimiento = false }: ProjectTableProps) {
  if (proyectos.length === 0) return <EmptyState titulo="No hay proyectos" descripcion="No hay proyectos con folio KV en la fuente de datos." />;
  return (
    <div className="kv-pr-lienzo">
      <table className={'kv-pr-tabla' + (conMovimiento ? ' kv-pr-tabla--movimiento' : '')} aria-label={etiqueta}>
        <thead>
          <tr><th scope="col">Proyecto</th><th scope="col">Cliente</th><th scope="col">Etapa</th><th scope="col">Expediente</th><th scope="col">Situación</th><th scope="col">Próxima acción</th>{conMovimiento && <th scope="col">Último movimiento</th>}<th scope="col"><span className="kv-pr-oculto">Detalle</span></th></tr>
        </thead>
        <tbody>
          {proyectos.map((p) => (
            <tr key={p.id}>
              <td className="kv-pr-c-proyecto">
                <Link to={p.to} className="kv-pr-nombre" title={p.ultimoMovimiento ? `Último movimiento: ${fechaCorta(p.ultimoMovimiento)}` : p.ubicacion}>{p.nombre}</Link>
                <span className="kv-pr-sub"><span className="kv-mono">{p.folio}</span>{p.potenciaKw != null && <span>{p.potenciaKw} kW AC</span>}</span>
              </td>
              <td className="kv-pr-c-cliente">{p.cliente}</td>
              <td className="kv-pr-c-etapa"><Etapa etapa={p.etapa} /></td>
              <td className="kv-pr-c-expediente">{p.avance ? <Expediente p={p} sufijo="" /> : <span className="kv-pr-suave">No disponible</span>}</td>
              <td className="kv-pr-c-situacion">{p.estado && <StatusBadge tono={p.estado.tono} variante="suave" punto>{p.estado.texto}</StatusBadge>}<Alertas p={p} corto /></td>
              <td className="kv-pr-c-accion">{p.proxima ? <><Link to={p.proxima.to} className="kv-pr-tarea">{p.proxima.texto}</Link><Compromiso p={p} /></> : <span className="kv-pr-suave">—</span>}</td>
              {conMovimiento && <td className="kv-pr-c-movimiento">{p.ultimoMovimiento ? fechaCorta(p.ultimoMovimiento) : <span className="kv-pr-suave">Sin registro</span>}</td>}
              <td className="kv-pr-c-abrir"><Link to={p.to} className="kv-pr-abrir" aria-label={`Abrir ${p.folio}`}><ChevronRight size={17} aria-hidden="true" /></Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
