export default defineNuxtConfig({
  extends: ['docus'],
  routeRules: {
    '/resources/faq': {
      redirect: {
        to: 'https://usexara.ai/business/pay-with-xara#faqs',
        statusCode: 302,
      },
    },
    '/': {
      redirect: {
        to: '/business-api/getting-started/overview',
        statusCode: 302,
      },
    },
    // Pages that moved when the nav got sub-categories. /chat-assistants/api
    // is a page of its own (app/pages), since where it goes depends on the #.
    '/getting-started/overview': { redirect: { to: '/business-api/getting-started/overview', statusCode: 301 } },
    '/getting-started/quickstart': { redirect: { to: '/business-api/getting-started/quickstart', statusCode: 301 } },
    '/getting-started/authentication': { redirect: { to: '/business-api/getting-started/authentication', statusCode: 301 } },
    '/api-reference/products': { redirect: { to: '/business-api/api-reference/products', statusCode: 301 } },
    '/api-reference/tickets': { redirect: { to: '/business-api/api-reference/tickets', statusCode: 301 } },
    '/api-reference/invoices': { redirect: { to: '/business-api/api-reference/invoices', statusCode: 301 } },
    '/webhooks/payment-webhooks': { redirect: { to: '/business-api/webhooks/payment-webhooks', statusCode: 301 } },
    '/resources/errors': { redirect: { to: '/business-api/resources/errors', statusCode: 301 } },
    '/resources/integrations': { redirect: { to: '/business-api/resources/integrations', statusCode: 301 } },
    '/chat-assistants/overview': { redirect: { to: '/chat-assistants/get-started/overview', statusCode: 301 } },
    '/chat-assistants/webhooks': { redirect: { to: '/chat-assistants/get-started/webhooks', statusCode: 301 } },
    '/chat-assistants/forms': { redirect: { to: '/chat-assistants/messages/forms', statusCode: 301 } },
    '/games/overview': { redirect: { to: '/games/get-started/overview', statusCode: 301 } },
    '/games/sdk': { redirect: { to: '/games/get-started/sdk', statusCode: 301 } },
    '/games/skill': { redirect: { to: '/games/get-started/skill', statusCode: 301 } },
    '/games/tic-tac-toe': { redirect: { to: '/games/examples/tic-tac-toe', statusCode: 301 } },
    '/games/guess-the-number': { redirect: { to: '/games/examples/guess-the-number', statusCode: 301 } },
  },
  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
      ],
      meta: [
        { name: 'theme-color', content: '#009f61' },
      ],
    },
  },
  // Each pm2 process loads its own copy. Sharing one file, they fill it at the
  // same time after a deploy, and pages that hit a lock stay missing (404).
  content: {
    database: { type: 'sqlite', filename: ':memory:' },
  },
  site: {
    name: 'Xara API',
  },
  llms: {
    title: 'Xara API documentation',
    description: 'Integrate Xara products, invoices, ticketing and payment webhooks.',
    full: {
      title: 'Xara API documentation',
      description: 'Complete developer documentation for the Xara Business API.',
    },
  },
})
