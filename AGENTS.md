## Development

Astro app (the theme) at the repository root, Strapi 5 backend in `strapi/`.

```
npm run dev          # Astro dev server
npm run cms:sync     # refresh src/data/cms + public/cms from Strapi (needs STRAPI_URL)
cd strapi && npm run develop   # Strapi on http://localhost:1347 (MCP at POST /mcp)
```

## Conventions

- Visual source of truth: the original template. Do not change markup, classes or `data-w-id` attributes; the animation runtime (`public/js/interactions.js`) depends on them.
- Site-wide settings in `src/config/site.json`; blog data only from Strapi (`src/content.config.ts`).
- Secrets only in `.env` files (never committed).

## Documentation

- Astro: https://docs.astro.build
- Strapi: https://docs.strapi.io
- Strapi MCP server: https://docs.strapi.io/cms/features/strapi-mcp-server
