import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite-plus';
import { root } from './build';

const captures = '.cache/workbench';

// Serves the live model viewer beside the book, through the same module graph.
// It exists only in the development server.
export const workbench: Plugin = {
  name: 'model-workbench',
  apply: 'serve',
  configureServer(server) {
    // Contact sheets are saved for close comparison. Only the viewer itself may
    // write here; other sites can also reach a local server.
    server.middlewares.use('/workbench/captures/', async (request, response, next) => {
      if (request.method !== 'POST') return next();
      const name = /^\/([a-z0-9][a-z0-9-]{0,60})\.png$/.exec(request.url ?? '')?.[1];
      const { origin, host } = request.headers;
      if (!name || !origin || ![`http://${host}`, `https://${host}`].includes(origin)) {
        response.writeHead(403).end();
        return;
      }
      try {
        const chunks: Buffer[] = [];
        for await (const chunk of request) chunks.push(chunk as Buffer);
        const image = Buffer.concat(chunks);
        if (image.toString('latin1', 1, 4) !== 'PNG') {
          response.writeHead(415).end();
          return;
        }
        const file = resolve(root, captures, `${name}.png`);
        await mkdir(resolve(root, captures), { recursive: true });
        await writeFile(file, image);
        response.end(file);
      } catch (error) {
        next(error);
      }
    });
    return () => {
      server.middlewares.use(async (request, response, next) => {
        try {
          const { pathname } = new URL(request.originalUrl ?? '/', 'http://localhost');
          if (pathname === '/workbench') {
            response.writeHead(302, { Location: '/workbench/' }).end();
            return;
          }
          if (pathname !== '/workbench/') return next();
          const page = await readFile(resolve(root, 'interactive/workbench/index.html'), 'utf8');
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          response.end(await server.transformIndexHtml(pathname, page));
        } catch (error) {
          next(error);
        }
      });
    };
  },
};
