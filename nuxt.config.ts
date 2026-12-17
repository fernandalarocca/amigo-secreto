import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  typescript: {
    strict: true,
    shim: false,
  },

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  app: {
    head: {
      htmlAttrs: {
        lang: 'pt-BR',
      },
      title: 'Amigo Secreto — Organize e sorteie pelo WhatsApp',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Organize seu Amigo Secreto gratuitamente, sem cadastro ou login. Sorteio justo e envio individual pelo WhatsApp.',
        },
        { name: 'theme-color', content: '#B91C1C' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
        },
      ],
    },
  },

  runtimeConfig: {
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    tokenPepper: process.env.TOKEN_PEPPER || '',
    appEncryptionKey: process.env.APP_ENCRYPTION_KEY || '',
    whatsappProvider: process.env.WHATSAPP_PROVIDER || 'auto',
    whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    whatsappBusinessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '',
    whatsappWebhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '',
    whatsappAppSecret: process.env.WHATSAPP_APP_SECRET || '',
    whatsappTemplateName: process.env.WHATSAPP_TEMPLATE_NAME || 'amigo_secreto_resultado',
    whatsappTemplateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'pt_BR',
    whatsappApiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    maxParticipantsPerEvent: Number(process.env.MAX_PARTICIPANTS_PER_EVENT || 200),
    eventRetentionDays: Number(process.env.EVENT_RETENTION_DAYS || 90),
    cronSecret: process.env.CRON_SECRET || '',
    public: {
      appUrl: process.env.NUXT_PUBLIC_APP_URL || '',
    },
  },

  routeRules: {
    '/gerenciar/**': {
      headers: {
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store, max-age=0',
      },
    },
    '/revelar/**': {
      headers: {
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store, max-age=0',
      },
    },
    '/sorteio-concluido/**': {
      headers: {
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store, max-age=0',
      },
    },
    '/api/**': {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  },
})
