import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'LOCAL_HTTPS_'])
  const staging = mode === 'staging'
  const stagingHost = 'staging.localhost'
  const configuredTarget = env.VITE_PROXY_TARGET?.trim()
  if (staging && !configuredTarget) {
    throw new Error('Set VITE_PROXY_TARGET to the Render HTTPS origin for staging.')
  }
  const target = new URL(configuredTarget || 'http://localhost:8080')
  if (
    (staging ? target.protocol !== 'https:' : !['http:', 'https:'].includes(target.protocol)) ||
    target.pathname !== '/' || target.search || target.hash || target.username || target.password
  ) {
    throw new Error('VITE_PROXY_TARGET must be an HTTP(S) origin without an API path or credentials. Staging requires HTTPS.')
  }
  const apiBase = staging ? '/api/v1' : env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') || '/api/v1'
  const { LOCAL_HTTPS_CERT: cert, LOCAL_HTTPS_KEY: key } = env
  if (Boolean(cert) !== Boolean(key)) {
    throw new Error('Set both LOCAL_HTTPS_CERT and LOCAL_HTTPS_KEY to enable local HTTPS.')
  }
  const mailpitTarget = env.VITE_MAILPIT_TARGET || 'http://localhost:8025'

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'cinema-auth-dev-host',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const host = req.headers.host?.split(':')[0].toLowerCase().replace(/\.$/, '')
            if (staging === (host === stagingHost)) {
              next()
              return
            }
            res.writeHead(421, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end(staging
              ? `Open this staging server at ${cert && key ? 'https' : 'http'}://${stagingHost}:5173.`
              : 'Run npm run dev:staging to use the staging hostname.')
          })
        },
      },
    ],
    define: {
      'import.meta.env.VITE_RESOLVED_PROXY_ORIGIN': JSON.stringify(
        command === 'serve' || configuredTarget ? target.origin : '',
      ),
    },
    server: {
      host: staging ? '127.0.0.1' : undefined,
      port: 5173,
      strictPort: true,
      https: cert && key ? { cert: readFileSync(cert), key: readFileSync(key) } : undefined,
      proxy: {
        [`^${apiBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[/?]|$)`]: {
          target: target.origin,
          changeOrigin: true,
          secure: true,
        },
        ...(mode === 'development' && (!env.VITE_APP_ENV || env.VITE_APP_ENV === 'development') ? { '/mailpit': {
          target: mailpitTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/mailpit/, ''),
        } } : {}),
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/tests/setup.ts'],
      css: false,
      restoreMocks: true,
    },
  }
})
