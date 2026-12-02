import { describe, expect, it } from 'vitest';
import { kairovoltApi } from './vite-plugin';

describe('API en los servidores de Vite', () => {
  it('se monta en desarrollo y en preview', () => {
    for (const gancho of ['configureServer', 'configurePreviewServer'] as const) {
      const montados: unknown[] = [];
      const servidor = { config: { root: 'no-existe', preview: {}, logger: { info: () => {} } }, middlewares: { use: (m: unknown) => montados.push(m) } };
      (kairovoltApi()[gancho] as (s: unknown) => void)(servidor);
      expect(montados).toHaveLength(1);
    }
  });
});
