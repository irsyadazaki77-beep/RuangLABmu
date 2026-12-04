import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  resolveViteAllowedHosts,
  shouldRelaxHeadersForEmbeddedPreview,
} from './server/utils/securityHeaders.ts';

function crossOriginIsolationPlugin(): Plugin {
  const strictFrameguard = process.env.STRICT_FRAMEGUARD === 'true';
  return {
    name: 'cross-origin-isolation-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const relax = shouldRelaxHeadersForEmbeddedPreview(req.headers, strictFrameguard);
        if (relax) {
          res.removeHeader('X-Frame-Options');
        }
        res.setHeader('Cross-Origin-Opener-Policy', relax ? 'unsafe-none' : 'same-origin');
        res.setHeader('Cross-Origin-Embedder-Policy', relax ? 'unsafe-none' : 'require-corp');
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const relax = shouldRelaxHeadersForEmbeddedPreview(req.headers, strictFrameguard);
        if (relax) {
          res.removeHeader('X-Frame-Options');
        }
        res.setHeader('Cross-Origin-Opener-Policy', relax ? 'unsafe-none' : 'same-origin');
        res.setHeader('Cross-Origin-Embedder-Policy', relax ? 'unsafe-none' : 'require-corp');
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      crossOriginIsolationPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['pwa-192x192.svg', 'pwa-512x512.svg'],
        manifest: {
          id: '/',
          name: 'RuangLABmu - Laboratorium Sains Virtual 3D',
          short_name: 'RuangLABmu',
          description:
            'Platform praktikum sains interaktif real-time 3D fisika, kimia, biologi, dan astronomi terintegrasi LMS.',
          theme_color: '#0284c7',
          background_color: '#0f172a',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.svg',
              sizes: '192x192',
              type: 'image/svg+xml',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.svg',
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.svg',
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: false,
          clientsClaim: false,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          globIgnores: ['**/vendor-pdf*.js', '**/assets/images/**', '**/assets/aistudio/**'],
          runtimeCaching: [
            {
              urlPattern: /\.(?:woff2|css)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'ruanglabmu-fonts-styles',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/assets\/vendor-pdf.*\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'ruanglabmu-pdf-runtime',
                expiration: {
                  maxEntries: 4,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:png|jpg|jpeg|webp)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'ruanglabmu-media-runtime',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^\/(?:api|ws-lab)\b/,
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    build: {
      chunkSizeWarningLimit: 500,
      rolldownOptions: {
        output: {
          codeSplitting: {
            maxSize: 460000,
            groups: [
              {
                name: 'vendor-three-addons',
                test: /node_modules[\\/]three[\\/](examples|addons)/,
                priority: 40,
                maxSize: 460000,
              },
              {
                name: 'vendor-three-core',
                test: /node_modules[\\/]three[\\/]build[\\/]three\.core/,
                priority: 38,
                maxSize: 460000,
              },
              {
                name: 'vendor-three',
                test: /node_modules[\\/]three/,
                priority: 35,
                maxSize: 460000,
              },
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-i18n',
                test: /node_modules[\\/](i18next|react-i18next)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-zod',
                test: /node_modules[\\/]zod[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-ui',
                test: /node_modules[\\/](motion|lucide-react|zustand)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-pdf',
                test: /node_modules[\\/](jspdf|jspdf-autotable)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-qr',
                test: /node_modules[\\/]qrcode[\\/]/,
                priority: 30,
              },
              {
                name: 'lab-three-core',
                test: /src[\\/]utils[\\/](threeStudioKit|threeStudioHost|threeInteractionHelper)/,
                priority: 25,
              },
              {
                name: 'lab-three-fx',
                test: /src[\\/]utils[\\/](threePostProcessing|threeMeasurementTools|threeShaders)/,
                priority: 25,
              },
              {
                name: 'lab-engines',
                test: /src[\\/]utils[\\/](engines[\\/]|scienceEngine)/,
                priority: 20,
              },
              {
                name: 'lab-curriculum',
                test: /src[\\/]registry[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'motion/react', 'qrcode'],
    },
    server: {
      allowedHosts: resolveViteAllowedHosts(),
      ...(process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.DEFAULT_APP_PORT && process.env.NGINX_PORT)
        ? { hmr: false, ws: false as const, watch: null }
        : {}),
    },
    preview: {
      allowedHosts: resolveViteAllowedHosts(),
    },
  };
});
