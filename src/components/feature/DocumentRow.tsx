import type { ReactNode } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cx } from '@/components/ui/cx';
import type { Tono } from '@/components/ui/tipos';

export interface DocumentRowProps {
  nombre: string;
  /** Línea secundaria bajo el nombre (condición, fecha de emisión…). */
  detalle?: ReactNode;
  /** Obligatorio, condicional… */
  tipo?: ReactNode;
  /** Digital, físico/firma… */
  canal?: ReactNode;
  estado: { texto: string; tono: Tono };
  /** Nombre del archivo recibido, vigencia, enlace de vista previa… */
  archivo?: ReactNode;
  mostrarArchivo?: boolean;
  /** Botones de fila (si la tabla muestra la columna de acciones). */
  acciones?: ReactNode;
  atenuado?: boolean;
}

/** Fila de un documento dentro de un `DocumentTable`. */
export function DocumentRow({ nombre, detalle, tipo, canal, estado, archivo, mostrarArchivo = true, acciones, atenuado }: DocumentRowProps) {
  const aclaracion = detalle === nombre ? null : detalle;
  const metadatos = (tipo || canal || aclaracion) && (
    <span className="kv-doc__detalle">
      {(tipo || canal) && <>{tipo ?? '—'}{tipo && canal && ' • '}{canal}</>}
      {aclaracion && (tipo || canal) && ' · '}{aclaracion}
    </span>
  );
  return (
    <tr className={cx(atenuado && 'kv-doc--atenuado')}>
      <th scope="row">
        <span className="kv-doc__nombre">{nombre}</span>
        {metadatos}
      </th>
      <td className="kv-doc__estado"><StatusBadge tono={estado.tono} variante="suave">{estado.texto}</StatusBadge></td>
      {mostrarArchivo && <td className="kv-doc__archivo">{archivo ?? '—'}</td>}
      {acciones !== undefined && <td className="kv-doc__accion">{acciones}</td>}
    </tr>
  );
}

export interface DocumentTableProps {
  etiqueta: string;
  children: ReactNode;
  /** Muestra la columna de acciones (las filas deben pasar `acciones`). */
  conAcciones?: boolean;
  mostrarArchivo?: boolean;
  /** Fila final cuando no hay documentos. */
  vacio?: string;
}

export function DocumentTable({ etiqueta, children, conAcciones = false, mostrarArchivo = true, vacio }: DocumentTableProps) {
  return (
    <div className="kv-tabla-scroll kv-tabla-scroll--ajustada">
      <table className={`kv-tabla-documentos${conAcciones ? ' kv-tabla-documentos--acciones' : ''}${mostrarArchivo ? '' : ' kv-tabla-documentos--sin-archivo'}`} aria-label={etiqueta}>
        <thead>
          <tr>
            <th scope="col">Documento</th><th scope="col">Estado</th>{mostrarArchivo && <th scope="col">Archivo</th>}
            {conAcciones && <th scope="col">Acción</th>}
          </tr>
        </thead>
        <tbody>
          {children}
          {vacio && <tr><td colSpan={2 + Number(mostrarArchivo) + Number(conAcciones)} className="kv-suave">{vacio}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
