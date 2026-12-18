# Torivo Astro Theme

Torivo is a SaaS / sales CRM marketing theme for [Astro](https://astro.build), with a blog managed in [Strapi](https://strapi.io).

- **Live demo:** https://torivo-astro-theme.vercel.app
- **Repository:** https://github.com/Strockise/Torivo-Astro-Theme

- 8 page templates: Home One, Home Two, About, Pricing, Blog, Blog Post, Contact and 404
- Blog Posts and Authors managed in Strapi 5 and loaded through Astro's Content Layer
- Scroll, hover and load animations, sliders, pricing tabs, FAQ accordion and a responsive navigation
- Contact form that posts to any form backend (Formspree, Basin, your own API)
- SEO: unique titles and descriptions, canonical URLs, Open Graph and Twitter cards, sitemap
- Self-hosted fonts, no client-side framework, static output

## Requirements

- Node.js 22.23.4 or newer
- For live CMS content: the Strapi project in [`strapi/`](strapi/README.md) (or your own Strapi 5 instance with the same content types)

## Getting started

```bash
npm install
cp .env.example .env   # then edit the values
npm run dev            # http://localhost:4321
```

The theme builds without a running Strapi: when `STRAPI_URL` is empty, the blog is read from the snapshot in `src/data/cms/`.

To work with live content, start Strapi first (see [`strapi/README.md`](strapi/README.md)) and set `STRAPI_URL=http://localhost:1347` in `.env`.

## Commands

| Command            | What it does                                                         |
| ------------------ | -------------------------------------------------------------------- |
| `npm run dev`      | Start the dev server                                                 |
| `npm run build`    | Build the static site into `dist/`                                   |
| `npm run preview`  | Preview the production build                                         |
| `npm run check`    | Type-check the project (`astro check`)                               |
| `npm run cms:sync` | Export the published Strapi content and media into the repo snapshot |

## Environment variables

| Name                   | Required | Description                                                                                     |
| ---------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `SITE_URL`             | No       | Public URL of the site, used for canonical URLs, Open Graph and the sitemap                     |
| `STRAPI_URL`           | No       | Strapi base URL. Set: content is fetched live at build time. Empty: the synced snapshot is used |
| `STRAPI_API_TOKEN`     | No       | Read-only Strapi API token, only needed when Strapi's Public role cannot read the blog          |
| `PUBLIC_FORM_ENDPOINT` | No       | URL that receives the contact form as a POST. Empty: the form runs in demo mode                 |

Never commit `.env`. Only `.env.example` belongs in the repository.

## Project structure

```text
├── public/
│   ├── cms/                  # Media exported from Strapi by `npm run cms:sync`
│   ├── fonts/  images/       # Theme assets
│   └── js/interactions.js    # Animation and component runtime (navigation, sliders, tabs, FAQ)
├── scripts/sync-cms.mjs      # Strapi -> snapshot export
├── src/
│   ├── components/
│   │   ├── blog/             # Blog cards (grid, list, featured)
│   │   ├── layout/           # Header, Footer
│   │   ├── sections/         # Page sections, grouped by page; shared/ holds CTA and FAQ
│   │   ├── seo/SeoMeta.astro
│   │   └── ui/
│   ├── config/
│   │   ├── site.json         # Site title, navigation, footer links, social links, contact details
│   │   └── interactions.json # Per-page animation IDs and initial states
│   ├── data/
│   │   ├── cms/              # Strapi snapshot (blog-posts.json, authors.json)
│   │   └── faq.json          # FAQ questions and answers
│   ├── layouts/BaseLayout.astro
│   ├── lib/                  # Strapi client, Content Layer loader, blog helpers, utilities
│   ├── pages/                # Routes, including blog-post/[slug].astro
│   ├── styles/               # Theme CSS (imported by the layout, built to /_astro/*.css)
│   └── content.config.ts     # "blog" and "authors" collections loaded from Strapi
└── strapi/                   # Strapi 5 project (content types, seed data, MCP server)
```

## Content (Strapi)

The blog uses two Strapi collection types:

**Blog Post** (`api::blog-post.blog-post`, Draft & Publish on)

| Field           | Type                    | Used for                                          |
| --------------- | ----------------------- | ------------------------------------------------- |
| `title`         | Text                    | Post title                                        |
| `slug`          | UID (from title)        | URL: `/blog-post/<slug>`                          |
| `excerpt`       | Long text               | Meta description and social cards                 |
| `isFeatured`    | Boolean                 | Featured post in the Blog page hero               |
| `thumbnail`     | Media (image)           | Cards                                             |
| `mainImage`     | Media (image)           | Post header and social image                      |
| `author`        | Relation, many-to-one   | Author name on cards and the post                 |
| `publishedDate` | Date                    | Date shown on cards and the post                  |
| `readingTime`   | Text                    | "Reading Time" on the post, e.g. `04 min`         |
| `content`       | Rich text (Markdown)    | Post body                                         |

**Author** (`api::author.author`): `name`, `slug`, and `blogPosts` (the inverse relation).

Where the content appears:

| Page                | Content                                                       |
| ------------------- | ------------------------------------------------------------- |
| `/blog`             | Hero: the first featured post. Grid: every non-featured post  |
| `/blog-post/[slug]` | The post, plus two related (non-featured) posts               |
| `/about`            | The three newest posts                                        |

Lists are ordered newest first by creation date. Publish changes in Strapi, then rebuild the site. To automate this, add a Strapi webhook that calls your host's deploy hook.

### Live content or snapshot

- **`STRAPI_URL` set**: `astro dev` and `astro build` read Strapi directly. A production build fails if Strapi cannot be reached, so the site never ships without its blog.
- **`STRAPI_URL` empty**: content comes from `src/data/cms/*.json` and media from `public/cms/`. Run `npm run cms:sync` (with `STRAPI_URL` set) to refresh the snapshot, then commit it. This lets static hosts build the site without access to your Strapi server.

## Customization

- **Site name, navigation, footer, social links, contact details**: `src/config/site.json`
- **FAQ**: `src/data/faq.json`
- **Page sections**: `src/components/sections/<page>/`
- **Colors, fonts and spacing**: CSS variables at the top of `src/styles/torivo.css`. Additions for the Astro version live in `src/styles/overrides.css`
- **Fonts**: Geist is self-hosted through Astro's font API (`astro.config.mjs`); Instrument Serif is in `public/fonts/`
- **Contact form**: set `PUBLIC_FORM_ENDPOINT` to your form backend's URL

The animation runtime (`public/js/interactions.js`) finds each page's animations by the `page` key passed to `BaseLayout` and by the `data-w-id` attributes in the markup. Keep both when you edit a section, or that element's animation stops running.

## Deployment

The output is static. Deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages...).

On Vercel: import the repository (the framework is detected as Astro), then add the environment variables you need under **Settings → Environment Variables**. Without `STRAPI_URL`, the build uses the committed snapshot.

## Images

Images are for demonstration purposes. Replace them with your own content before publishing.
