import { useState } from 'react';
import { Download, Mail } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { contenidoReporte, fechaHora, textoPeriodo } from '@/application/solicitudes-vista';
import { mejoras, textoHoras, textoPct, type Metricas, type Periodo } from '@/domain/solicitudes/metricas';
import type { Solicitud } from '@/domain/solicitudes/solicitud';

export function Reportes({ m, solicitudes, periodo, demo }: { m: Metricas; solicitudes: readonly Solicitud[]; periodo: Periodo; demo: boolean }) {
  const [estado, setEstado] = useState<'listo' | 'generando' | 'error'>('listo');
  const ahora = new Date().toISOString();
  const secciones = contenidoReporte(m, mejoras(m, solicitudes, periodo, ahora));
  const destacados: [string, string][] = [
    ['Solicitudes captadas', String(m.recibidas)], ['Conversión comercial', textoPct(m.conversion)], ['Primera respuesta', textoHoras(m.respuesta.horas)],
    ['Facilidad percibida', m.satisfaccion.promedio === null ? 'Sin datos suficientes' : `${m.satisfaccion.promedio.toFixed(1)} / 5`],
  ];

  async function descargar() {
    setEstado('generando');
    try {
      const { pdfReporteSolicitudes } = await import('@/application/reporte-solicitudes');
      const bytes = await pdfReporteSolicitudes({ periodo: textoPeriodo(periodo), generado: fechaHora(ahora), demostracion: demo, destacados, secciones });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `kairovolt-solicitudes-${periodo.desde ?? 'historial'}-${periodo.hasta}${demo ? '-demostracion' : ''}.pdf`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setEstado('listo');
    } catch { setEstado('error'); }
  }

  return <div className="kv-so-reporte">
    <header><div><h2>Resumen ejecutivo</h2><p>{textoPeriodo(periodo)}{demo ? ' · datos ficticios de demostración' : ''}</p></div>
      <Boton onClick={() => void descargar()} cargando={estado === 'generando'}><Download size={15} aria-hidden="true" /> Descargar PDF</Boton></header>
    {estado === 'error' && <p className="kv-so-mensaje kv-so-mensaje--error" role="alert">No se pudo generar el PDF. Inténtalo de nuevo.</p>}
    <ul className="kv-so-cifras kv-so-cifras--reporte">{destacados.map(([t, v]) => <li key={t}><span>{t}</span><strong className={v === 'Sin datos suficientes' ? 'kv-so-cifras__vacia' : undefined}>{v}</strong></li>)}</ul>
    <div className="kv-so-reporte__secciones">{secciones.map((s) => <section key={s.titulo} className={s.titulo === 'Oportunidades de mejora' ? 'kv-so-reporte__mejoras' : undefined}>
      <h3>{s.titulo}</h3>
      {s.filas.length === 0 ? <p className="kv-so-ayuda">{s.vacio ?? 'Sin datos suficientes'}</p>
        : s.filas[0]![0] === '•' ? <ul>{s.filas.map(([, t]) => <li key={t}>{t}</li>)}</ul>
          : <dl>{s.filas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
    </section>)}</div>
    <p className="kv-so-correo"><Mail size={14} aria-hidden="true" /> El envío del reporte por correo no está disponible: no hay un servicio de correo para reportes configurado y verificado. Descarga el PDF para compartirlo.</p>
  </div>;
}
