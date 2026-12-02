import type { ReactNode } from 'react';

export type Tono = 'ok' | 'warn' | 'bad' | 'info';

export function Estado({ tono, children }: { tono: Tono; children: ReactNode }) {
  return <span className={'idc-ui__status idc-ui__status--' + tono}>{children}</span>;
}

export function SectionTitle({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  return <div className="idc-ui__section-title"><span className="idc-ui__section-icon">{icon}</span><div><h2>{title}</h2><p>{subtitle}</p></div></div>;
}
