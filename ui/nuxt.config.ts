import { compression } from 'vite-plugin-compression2';

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',

  ssr: false,

  devtools: { enabled: process.env.NODE_ENV === 'development' },

  devServer: {
    port: 3001,
  },

  components: [
    { path: '~/components', pathPrefix: false },
  ],

  modules: [
    '@nuxtjs/tailwindcss',
    '@nuxtjs/color-mode',
    '@nuxt/eslint',
    'shadcn-nuxt',
    '@pinia/nuxt',
  ],

  runtimeConfig: {
    public: {
      apiUrl: '',
    },
  },

  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
  },

  colorMode: {
    classSuffix: '',
    preference: 'system',
    fallback: 'light',
  },

  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },

  nitro: {
    devProxy: {
      '/api': {
        target: 'http://localhost:3000/api',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:3000/health',
        changeOrigin: true,
      },
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },

  vite: {
    plugins: [
      compression({ algorithms: ['gzip', 'brotliCompress'] }) as any,
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return;
            if (id.includes('lucide-vue-next')) return 'icons';
            if (id.includes('reka-ui')) return 'ui-primitives';
            if (id.includes('vee-validate') || id.includes('@vee-validate') || id.includes('zod')) return 'forms';
            if (id.includes('@vueuse')) return 'vueuse';
          },
        },
      },
    },
  },
});
