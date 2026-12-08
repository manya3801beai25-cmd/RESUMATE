import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function localVercelApiPlugin(env) {
  const attachMiddleware = (middlewares, loadHandler) => {
    middlewares.use('/api/generate-questions', (req, res) => {
      if (!process.env.GEMINI_API_KEY && env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
      }
      if (!process.env.GEMINI_MODEL && env.GEMINI_MODEL) {
        process.env.GEMINI_MODEL = env.GEMINI_MODEL;
      }

      const chunks = [];
      req.on('data', (chunk) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8'));
      });
      req.on('end', async () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        if (rawBody) {
          try {
            req.body = JSON.parse(rawBody);
          } catch {
            req.body = rawBody;
          }
        } else {
          req.body = {};
        }

        res.status = (statusCode) => {
          res.statusCode = statusCode;
          return res;
        };
        res.json = (payload) => {
          if (!res.headersSent) {
            res.setHeader('Content-Type', 'application/json');
          }
          res.end(JSON.stringify(payload));
        };

        try {
          const handler = await loadHandler();
          await handler(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({ error: err?.message || 'Failed to execute local serverless handler.' })
          );
        }
      });
    });
  };

  return {
    name: 'local-vercel-api',
    configureServer(server) {
      attachMiddleware(server.middlewares, async () => {
        const mod = await server.ssrLoadModule('/api/generate-questions.js');
        return mod.default;
      });
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, async () => {
        const mod = await import('./api/generate-questions.js');
        return mod.default;
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), localVercelApiPlugin(env)],
    server: {
      port: 3001,
      host: true,
    },
  };
});
