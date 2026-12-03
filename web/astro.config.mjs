// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://jmcacambasbh.com.br',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (page) => !page.includes('debug-truck') })],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  build: { inlineStylesheets: 'auto' },
});
