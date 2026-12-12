/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as {
  version?: string;
};

function resolveAppVersion(): string {
  try {
    const tag = execSync('git describe --tags --abbrev=0', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    const sha = execSync('git rev-parse --short HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    return sha ? `${tag} (${sha})` : tag;
  } catch {
    try {
      const sha = execSync('git rev-parse --short HEAD', {
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
      if (sha) return `v${pkg.version ?? '0.1.0'} (${sha})`;
    } catch {
      // Not a git repo yet
    }
    return `v${pkg.version ?? '0.1.0'}`;
  }
}

function resolveApiOrigin(envApiBase: string): string {
  const fallback = 'https://api.jomsubuh.tech';
  try {
    const parsed = new URL(envApiBase || fallback);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return fallback;
    }
    return parsed.origin;
  } catch {
    return fallback;
  }
}

function cleanUrlDevPlugin(): Plugin {
  const cleanUrls = new Set(['/privacy', '/terms', '/security']);
  return {
    name: 'jomsubuh-clean-url-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [path, query] = (req.url || '').split('?');
        if (cleanUrls.has(path)) {
          req.url = `${path}.html${query ? `?${query}` : ''}`;
        }
        next();
      });
    },
  };
}

function securityHeadersPlugin(apiOrigin: string): Plugin {
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com https://ssl.gstatic.com https://www.gstatic.com https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https://*.googleusercontent.com https://*.tile.openstreetmap.org",
    `connect-src 'self' ${apiOrigin} https://accounts.google.com https://www.googleapis.com https://api.waktusolat.app https://ovp.dresel.systems https://maps.vk.com https://overpass.private.coffee https://overpass-api.de https://overpass.kumi.systems https://maps.mail.ru https://nominatim.openstreetmap.org https://cloudflareinsights.com`,
    'frame-src https://accounts.google.com',
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    'upgrade-insecure-requests',
  ].join('; ');

  const headers = [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(self), geolocation=(self), microphone=(), payment=(), usb=()',
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload',
    `  Content-Security-Policy: ${csp}`,
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/videos/*',
    '  Cache-Control: public, max-age=604800',
    '',
    '/videos/tutorial/*',
    '  Cache-Control: public, max-age=604800',
    '',
    '/videos/install-pwa/*',
    '  Cache-Control: public, max-age=604800',
    '',
    '/fonts/*',
    '  Cache-Control: public, max-age=604800',
    '',
    '/icons/*',
    '  Cache-Control: public, max-age=604800',
    '',
    '/sw.js',
    '  Cache-Control: no-cache',
    '',
    '/registerSW.js',
    '  Cache-Control: no-cache',
    '',
    '/push-sw.js',
    '  Cache-Control: no-cache',
    '',
    '/index.html',
    '  Cache-Control: no-cache',
    '',
  ].join('\n');

  return {
    name: 'jomsubuh-security-headers',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: headers });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiOrigin = resolveApiOrigin(env.VITE_API_BASE_URL || '');

  return {
  define: {
    __APP_VERSION__: JSON.stringify(resolveAppVersion()),
  },
  optimizeDeps: {
    entries: ['index.html'],
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/mosques': { target: 'https://jomsubuh.tech', changeOrigin: true },
    },
    watch: {
      ignored: ['**/video/**', '**/backend/**', '**/dist/**', '**/test-results/**'],
    },
  },
  preview: {
    proxy: {
      '/api/mosques': { target: 'https://jomsubuh.tech', changeOrigin: true },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    cleanUrlDevPlugin(),
    securityHeadersPlugin(apiOrigin),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'push-sw.js'],
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,ttf}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/v1\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.waktusolat\.app\/v2\/solat\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'jakim-prayer-times',
              networkTimeoutSeconds: 8,
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24,
              },
            },
          },
        ],
      },
      manifest: {
        name: 'JomSubuh: Subuh Attendance & Consistency',
        short_name: 'JomSubuh',
        description: 'Minimalist, privacy-first PWA to build consistency in attending Subuh prayer at your nearby surau or masjid.',
        theme_color: '#04150F',
        background_color: '#04150F',
        lang: 'ms',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    exclude: ['e2e/**', 'video/**', 'node_modules/**', 'dist/**'],
  },
  };
});
