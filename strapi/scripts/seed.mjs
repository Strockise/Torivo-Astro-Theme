/**
 * Seeds the Torivo demo content (7 authors, 7 blog posts, 14 images) into a running Strapi.
 *
 * - Media files are uploaded with the REST upload API (the Strapi MCP server can only
 *   reference existing media, not upload new files).
 * - Authors and blog posts are created and published through the Strapi MCP server
 *   (POST /mcp), using a short-lived admin token scoped to these two content types.
 *   The token is revoked when the script finishes.
 *
 * Usage (Strapi must be running):
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed
 * or keep them in .admin-credentials.local.json ({ "email": "...", "password": "..." }).
 *
 * Skips seeding when blog posts already exist, unless you pass --force.
 */
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const STRAPI_URL = (process.env.STRAPI_URL || `http://localhost:${process.env.PORT || 1337}`).replace(/\/+$/, '');
const force = process.argv.includes('--force');
const seedDir = path.resolve('data/seed');

function credentials() {
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) return { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
  const file = path.resolve('.admin-credentials.local.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (or create .admin-credentials.local.json).');
}

async function request(method, url, { jwt, body, form } = {}) {
  const response = await fetch(`${STRAPI_URL}${url}`, {
    method,
    headers: { ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${url} -> ${response.status}: ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

/** Minimal Streamable HTTP MCP client (the Strapi MCP server is stateless). */
function mcpClient(token) {
  let id = 0;
  return async function call(method, params = {}) {
    const response = await fetch(`${STRAPI_URL}/mcp`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`MCP ${method} -> ${response.status}: ${text.slice(0, 500)}`);
    // Responses come as JSON or as a single server-sent event.
    const payload = text.trim().startsWith('{') ? text : text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).join('');
    const message = JSON.parse(payload);
    if (message.error) throw new Error(`MCP ${method}: ${JSON.stringify(message.error)}`);
    return message.result;
  };
}

async function callTool(mcp, name, args) {
  const result = await mcp('tools/call', { name, arguments: args });
  const text = result.content?.map((c) => c.text ?? '').join('') ?? '';
  if (result.isError) throw new Error(`${name} failed: ${text.slice(0, 800)}`);
  const data = result.structuredContent ?? JSON.parse(text);
  return data.data ?? data;
}

const CONTENT_TYPES = ['api::author.author', 'api::blog-post.blog-post'];
const ACTIONS = ['create', 'read', 'update', 'publish'];

const { email, password } = credentials();
const { data: login } = await request('POST', '/admin/login', { body: { email, password } });
const jwt = login.token;

const seed = JSON.parse(await readFile(path.join(seedDir, 'seed.json'), 'utf8'));

// Short-lived admin token for the MCP server, limited to the blog content types.
const { data: adminToken } = await request('POST', '/admin/admin-tokens', {
  jwt,
  body: {
    name: `Torivo seed ${new Date().toISOString()}`,
    description: 'Created by scripts/seed.mjs and revoked when it finishes.',
    lifespan: 7 * 24 * 60 * 60 * 1000,
    adminPermissions: CONTENT_TYPES.flatMap((subject) => ACTIONS.map((action) => ({ action: `plugin::content-manager.explorer.${action}`, subject }))),
  },
});

try {
  const mcp = mcpClient(adminToken.accessKey);
  await mcp('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'torivo-seed', version: '1.0.0' } });
  const { tools } = await mcp('tools/list');
  const names = new Set(tools.map((t) => t.name));
  for (const tool of ['create_author', 'create_blog-post', 'publish_blog-post', 'list_blog-post']) {
    if (!names.has(tool)) throw new Error(`MCP tool ${tool} not available. Tools: ${[...names].join(', ')}`);
  }
  console.log(`MCP: ${tools.length} tools available (${[...names].filter((n) => /author|blog-post/.test(n)).join(', ')})`);

  const existing = await callTool(mcp, 'list_blog-post', {});
  if (Array.isArray(existing) && existing.length && !force) {
    console.log(`Blog posts already exist (${existing.length}); nothing to do. Use --force to seed again.`);
    process.exit(0);
  }

  // 1. Media (REST upload API).
  const media = new Map();
  const titles = new Map(seed.blogPosts.flatMap((p) => [[p.thumbnail, p.title], [p.mainImage, p.title]]));
  for (const file of new Set(seed.blogPosts.flatMap((p) => [p.thumbnail, p.mainImage]))) {
    const form = new FormData();
    form.append('files', new Blob([await readFile(path.join(seedDir, 'images', file))], { type: 'image/jpeg' }), file);
    form.append('fileInfo', JSON.stringify({ name: file, alternativeText: titles.get(file) }));
    const [uploaded] = await request('POST', '/upload', { jwt, form });
    media.set(file, uploaded.id);
  }
  console.log(`Uploaded ${media.size} images`);

  // 2. Authors (MCP).
  const authors = new Map();
  for (const author of seed.authors) {
    const created = await callTool(mcp, 'create_author', { data: { name: author.name, slug: author.slug } });
    authors.set(author.slug, created.documentId);
  }
  console.log(`Created ${authors.size} authors`);

  // 3. Blog posts (MCP), oldest first: the site lists posts newest-created first.
  for (const post of seed.blogPosts) {
    const created = await callTool(mcp, 'create_blog-post', {
      data: {
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        isFeatured: post.isFeatured,
        thumbnail: media.get(post.thumbnail),
        mainImage: media.get(post.mainImage),
        author: authors.get(post.author),
        publishedDate: post.publishedDate,
        readingTime: post.readingTime,
        content: post.content,
      },
    });
    await callTool(mcp, 'publish_blog-post', { documentId: created.documentId });
    console.log(`  published ${post.slug}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  console.log(`Created and published ${seed.blogPosts.length} blog posts`);
} finally {
  await request('DELETE', `/admin/admin-tokens/${adminToken.id}`, { jwt }).catch((e) => console.warn(`Could not revoke the seed token: ${e.message}`));
}
