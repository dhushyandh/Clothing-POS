import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import electron from 'vite-plugin-electron'
import { fileURLToPath, URL } from 'node:url'

const isVercel = process.env.VERCEL === '1'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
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
