import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/wo-de-laoshi/',
  esbuild: {
    jsxImportSource: 'hono/jsx/dom',
  },
  test: {
    environment: 'happy-dom',
  },
  build: {
    rollupOptions: {
      output: {
        // 重いローカルLLMランタイムは独立チャンクにして、必要になるまで読み込まない
        manualChunks(id) {
          if (id.includes('@mlc-ai/web-llm')) return 'llm-webllm';
          if (id.includes('@wllama/wllama')) return 'llm-wllama';
        },
      },
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: '我的老师 - 中国語学習アプリ',
        short_name: '我的老师',
        description: 'Chrome内蔵AIで学ぶ中国語学習アプリ。単語帳はオフラインでも利用可能。',
        lang: 'ja',
        theme_color: '#c0392b',
        background_color: '#faf7f2',
        display: 'standalone',
        start_url: '/wo-de-laoshi/#/home',
        scope: '/wo-de-laoshi/',
        id: '/wo-de-laoshi/',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // ローカルLLMの大型チャンク/wasmはプリキャッシュせず、初回利用時に取得する
        globIgnores: ['**/llm-webllm-*.js', '**/llm-wllama-*.js', '**/*.wasm'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // 一度読み込んだLLMランタイム資産はキャッシュしてオフラインでも再利用できるようにする
            urlPattern: ({ url }) => /\/assets\/(llm-webllm|llm-wllama).*\.js$|\.wasm$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'local-llm-runtime',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
