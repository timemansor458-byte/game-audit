import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(currentDir, 'dist');
          const srcAssets = path.resolve(currentDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    define: (() => {
      const urls: string[] = [];
      const addUrl = (raw?: string) => {
        if (!raw) return;
        const clean = raw.trim().replace(/\/+$/, '');
        if (/^https?:\/\/[^/\s]+/i.test(clean) && !urls.includes(clean)) {
          urls.push(clean);
        }
      };
      addUrl(process.env.VITE_GAME_SERVER_URL);
      const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
      // Prefer the public shared ais-pre- URL before ais-dev- so exported APKs / static builds connect without dev cookies
      if (appUrl && /^https:\/\/ais-dev-/i.test(appUrl)) {
        addUrl(appUrl.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-'));
      }
      addUrl(appUrl);
      if (appUrl && /^https:\/\/ais-pre-/i.test(appUrl)) {
        addUrl(appUrl.replace(/^https:\/\/ais-pre-/i, 'https://ais-dev-'));
      }
      addUrl('https://ais-pre-zbe2yfartyoip5vr2tr34p-84575065276.us-east1.run.app');
      addUrl('https://ais-dev-zbe2yfartyoip5vr2tr34p-84575065276.us-east1.run.app');
      return {
        __EMBEDDED_GAME_SERVER_URL__: JSON.stringify(urls[0] || ''),
        __EMBEDDED_GAME_SERVER_URLS__: JSON.stringify(urls),
      };
    })(),
    resolve: {
      alias: {
        '@': path.resolve(currentDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
