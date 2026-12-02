import { ExternalLink, FileDown } from 'lucide-react';
import type { Recepcion } from '@/application/portal-cliente';
import { EnlaceArchivo, useUrlArchivo } from '@/components/ui/ArchivoLocal';
import { archivoPortalUrl } from '@/infrastructure/portal-http';

export function VistaArchivoPortal({ recepcion }: { recepcion: Recepcion }) {
  const src = useUrlArchivo(archivoPortalUrl(recepcion.recibo));
  if (!recepcion.mime) return <p className="kv-suave">Esta versión no tiene una vista previa digital disponible.</p>;
  if (!src) return <p className="kv-suave">Preparando la vista previa…</p>;
  return <div className="kv-doc-archivo">
    {recepcion.mime.startsWith('image/') ? <img src={src} alt={'Vista de ' + recepcion.archivo} />
      : <iframe title={'Vista previa de ' + recepcion.archivo} src={src} />}
    <div className="kv-doc-archivo__acciones">
      <a href={src} target="_blank" rel="noreferrer"><ExternalLink size={15} aria-hidden="true" /> Ampliar</a>
      <EnlaceArchivo href={archivoPortalUrl(recepcion.recibo, true)} download={recepcion.archivo}><FileDown size={15} aria-hidden="true" /> Descargar</EnlaceArchivo>
    </div>
  </div>;
}
