// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

const { SITE_URL } = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '');
// On Vercel, fall back to the production domain when SITE_URL is not set.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;

// https://astro.build/config
export default defineConfig({
  site: SITE_URL || vercelUrl || 'https://example.com',
  // Pages are served without a trailing slash (/about), so canonical and sitemap URLs match.
  trailingSlash: 'never',
  // Always emit CSS as /_astro/*.css files instead of inlining it.
  build: { inlineStylesheets: 'never' },
  integrations: [sitemap({ filter: (page) => !/\/404\/?$/.test(page) })],
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Geist',
      cssVariable: '--font-geist',
      weights: [300, 400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
  ],
});
