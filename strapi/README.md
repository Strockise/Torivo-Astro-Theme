# Torivo CMS (Strapi 5)

The Strapi backend for the Torivo Astro theme's blog. It defines two collection types and ships with the demo content.

| Collection type | API ID                       | Fields                                                                                                                 |
| --------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Blog Post       | `api::blog-post.blog-post`   | title, slug, excerpt, isFeatured, thumbnail, mainImage, author (many-to-one), publishedDate, readingTime, content (Markdown) |
| Author          | `api::author.author`         | name, slug, blogPosts (one-to-many, inverse of `author`)                                                               |

The schemas live in `src/api/*/content-types/*/schema.json`.

## Setup

```bash
cd strapi
npm install
cp .env.example .env      # replace every "tobemodified" value with a random secret
npm run develop           # admin panel: http://localhost:1347/admin
```

Create the first admin user in the admin panel (or with `npx strapi admin:create-user`).

## Demo content

`data/seed/` holds the demo authors, posts and images. With Strapi running:

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=your-password npm run seed
```

The script uploads the images through the REST upload API, then creates and publishes the authors and posts through the **Strapi MCP server**. It uses a short-lived admin token, scoped to these two content types, and revokes the token when it finishes. If posts already exist it does nothing; pass `-- --force` to seed again.

## API access for the Astro site

On every start, `src/index.ts` gives the **Public** role `find` and `findOne` on Blog Posts and Authors, so the site can read published content without a token (`PUBLIC_READ=true`, the default).

To keep the API private, set `PUBLIC_READ=false`. Then create a read-only API token (**Settings → API Tokens**) and set it as `STRAPI_API_TOKEN` in the Astro app's `.env`.

## Strapi MCP server

The MCP server is enabled in `config/server.ts` (`mcp.enabled`, controlled by `MCP_ENABLED`). It listens at `POST /mcp` and authenticates with an **admin token** (**Settings → Admin tokens**). The token's permissions decide which tools a client sees, such as `list_blog-post`, `create_blog-post`, `publish_blog-post` and `create_author`.

Connect Claude Code (replace the token):

```bash
claude mcp add strapi-mcp --transport http http://localhost:1347/mcp -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

Give each AI client its own token, with only the permissions it needs. Documentation: https://docs.strapi.io/cms/features/strapi-mcp-server

## Publishing changes to the site

The Astro site reads Strapi at build time. After you publish content, rebuild the site, or run `npm run cms:sync` in the Astro app and commit the updated snapshot. To rebuild automatically, add a webhook in Strapi (**Settings → Webhooks**) that calls your host's deploy hook.

## Production

Use a production database (PostgreSQL or MySQL, see `config/database.ts`) and an upload provider for media when you deploy Strapi. Deployment options: https://docs.strapi.io/cms/deployment
