import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { getRequestListener } from '@hono/node-server';
import type { Connect, Logger, Plugin } from 'vite';
import { crearApp } from './app';
import { leerConfig, type ConfigServidor } from './config';

function cargarConfig(raiz: string): ConfigServidor {
  const env = join(raiz, 'server', '.env');
  // Las pruebas nunca cargan credenciales locales.
  if (existsSync(env) && !process.env.VITEST) process.loadEnvFile(env); // no pisa variables ya definidas en el entorno
  return leerConfig(process.env);
}

function montar(middlewares: Connect.Server, config: ConfigServidor, logger: Logger) {
  const listener = getRequestListener(crearApp(config, fetch, Date.now, true).fetch);
  middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url === '/portal/demo' || req.url === '/portal/demo/') {
      res.writeHead(302, { Location: '/demo/portal' });
      res.end();
    } else if (req.url?.startsWith('/api/')) void listener(req, res);
    else next();
  });
  logger.info(`  KairóVolt API en el mismo puerto · Zoho: ${config.zoho ? 'credenciales presentes' : 'no configurado'}`);
}

/**
 * Monta el backend (`/api/*`) dentro de los servidores de Vite, tanto en `vite` como en `vite preview`: interfaz y API
 * comparten UN solo puerto (mismo origen, sin proxy ni CORS). En Vercel no interviene: allí la API es `api/index.ts`.
 */
export function kairovoltApi(): Plugin {
  return {
    name: 'kairovolt-api',
    configureServer(server) {
      montar(server.middlewares, cargarConfig(server.config.root), server.config.logger);
    },
    configurePreviewServer(server) {
      // `vite preview` fija NODE_ENV=production, pero sirve en local: las cookies solo se marcan Secure si preview usa HTTPS.
      montar(server.middlewares, { ...cargarConfig(server.config.root), secureCookies: !!server.config.preview.https }, server.config.logger);
    },
  };
}
