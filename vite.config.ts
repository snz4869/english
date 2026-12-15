import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import ttsHandler from './api/tts.ts';

function localTtsApiPlugin(): Plugin {
  const attach = (middlewares: {
    use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => void) => void;
  }) => {
    middlewares.use('/api/tts', (req, res) => {
      void ttsHandler(req, res);
    });
  };
  return {
    name: 'local-edge-tts-api',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), localTtsApiPlugin()],
});
