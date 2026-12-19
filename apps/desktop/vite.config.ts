import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import electron from 'vite-plugin-electron'
import path from 'node:path'
import { fileURLToPath, pathToFileURL, URL } from 'node:url'

const isVercel = process.env.VERCEL === '1'
const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')

function alanApiMiddlewarePlugin(): Plugin {
  return {
    name: 'alan-pos-api-middleware',
    configureServer(server) {
      // Load root .env (DATABASE_URL, REWARD_QR_SIGNING_SECRET, POS_AUTH_SECRET, etc.) into server process.env ONLY
      const env = loadEnv(server.config.mode || 'development', repoRoot, '')
      for (const [k, v] of Object.entries(env)) {
        if (!k.startsWith('VITE_') && process.env[k] === undefined && v !== undefined) {
          process.env[k] = v
        }
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next()
        }
        try {
          const [{ createNodeResponseWrapper, parseNodeRequest }, { routeApiRequest }] = await Promise.all([
            import(pathToFileURL(path.join(repoRoot, 'server/http.ts')).href),
            import(pathToFileURL(path.join(repoRoot, 'server/router.ts')).href),
          ])
          const apiReq = await parseNodeRequest(req)
          const apiRes = createNodeResponseWrapper(res)
          await routeApiRequest(apiReq, apiRes)
        } catch (err: any) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ success: false, error: err?.message || 'Dev API middleware error' }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    alanApiMiddlewarePlugin(),
    tailwindcss(),
    react(),
    ...(!isVercel
      ? [
          electron([
            {
              entry: 'electron/main/index.ts',
              vite: {
                build: {
                  outDir: 'dist-electron',
                  rollupOptions: {
                    output: {
                      entryFileNames: 'main.js',
                      format: 'es',
                    },
                  },
                },
              },
            },
            {
              entry: 'electron/preload/index.ts',
              onstart(options: { reload: () => void }) {
                options.reload()
              },
              vite: {
                build: {
                  outDir: 'dist-electron',
                  rollupOptions: {
                    output: {
                      entryFileNames: 'preload.mjs',
                      format: 'es',
                    },
                  },
                },
              },
            },
          ]),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
})
