import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:8282'

  // Target boleh berupa origin saja (http://localhost:8080) atau sudah memuat
  // basePath (http://localhost:8080/api/v1). Bila sudah memuat basePath,
  // strip dari request agar path tidak terduplikasi.
  let targetBasePath = ''
  try {
    targetBasePath = new URL(proxyTarget).pathname.replace(/\/+$/, '')
  } catch {
    targetBasePath = ''
  }

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: true,
      port: 5173,
      proxy: {
        // Dipakai saat VITE_API_BASE_URL relatif (/api/v1) agar bebas CORS di dev.
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (path) => {
            if (
              targetBasePath &&
              targetBasePath !== '/' &&
              path.startsWith(targetBasePath)
            ) {
              return path.slice(targetBasePath.length) || '/'
            }
            return path
          },
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: mode !== 'production',
    },
  }
})
