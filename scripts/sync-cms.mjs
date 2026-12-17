/**
 * Exports the published Strapi content into the repository, so the site can be built
 * on hosts that cannot reach your Strapi server (the build reads this snapshot whenever
 * STRAPI_URL is not set):
 *
 *   src/data/cms/blog-posts.json   Blog Posts, media URLs rewritten to /cms/...
 *   src/data/cms/authors.json      Authors
 *   public/cms/                    Media files used by the posts
 *
 * Usage: npm run cms:sync   (reads STRAPI_URL and STRAPI_API_TOKEN from .env)
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const STRAPI_URL = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/+$/, '');
const TOKEN = process.env.STRAPI_API_TOKEN;
const headers = { Accept: 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) };

const root = process.cwd();
const dataDir = path.join(root, 'src/data/cms');
const mediaDir = path.join(root, 'public/cms');

const mediaFields = (field) => ['url', 'alternativeText', 'width', 'height'].map((name, i) => [`populate[${field}][fields][${i}]`, name]);

const COLLECTIONS = {
  authors: [
    ['fields[0]', 'name'],
    ['fields[1]', 'slug'],
    ['sort[0]', 'name:asc'],
  ],
  'blog-posts': [...mediaFields('thumbnail'), ...mediaFields('mainImage'), ['populate[author][fields][0]', 'slug'], ['sort[0]', 'createdAt:desc']],
};

async function fetchAll(collection, params) {
  const entries = [];
  let page = 1;
  let pageCount = 1;
  do {
    const search = new URLSearchParams([...params, ['pagination[page]', String(page)], ['pagination[pageSize]', '100']]);
    const url = `${STRAPI_URL}/api/${collection}?${search}`;
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`Strapi ${response.status} for ${url}: ${await response.text()}`);
    const body = await response.json();
    entries.push(...body.data);
    pageCount = body.meta.pagination?.pageCount ?? 1;
    page += 1;
  } while (page <= pageCount);
  return entries;
}

const downloads = new Map();
function localMedia(media) {
  if (!media?.url) return media ?? null;
  const source = new URL(media.url, STRAPI_URL);
  const name = path.posix.basename(source.pathname);
  downloads.set(name, source.href);
  return { ...media, url: `/cms/${name}` };
}

// Fetch everything first, so a failed request leaves the current snapshot untouched.
const snapshot = {};
for (const [collection, params] of Object.entries(COLLECTIONS)) {
  snapshot[collection] = await fetchAll(collection, params);
}
for (const post of snapshot['blog-posts']) {
  post.thumbnail = localMedia(post.thumbnail);
  post.mainImage = localMedia(post.mainImage);
}
const files = await Promise.all(
  [...downloads].map(async ([name, href]) => {
    const response = await fetch(href);
    if (!response.ok) throw new Error(`Media ${response.status}: ${href}`);
    return [name, Buffer.from(await response.arrayBuffer())];
  }),
);

await rm(mediaDir, { recursive: true, force: true });
await mkdir(mediaDir, { recursive: true });
await mkdir(dataDir, { recursive: true });
for (const [name, buffer] of files) await writeFile(path.join(mediaDir, name), buffer);
for (const [collection, entries] of Object.entries(snapshot)) {
  await writeFile(path.join(dataDir, `${collection}.json`), `${JSON.stringify(entries, null, 2)}\n`);
  console.log(`${collection}: ${entries.length} entries`);
}
console.log(`${files.length} media files -> public/cms/`);
