/**
 * Minimal Strapi 5 REST client, used at build time and by the dev server.
 * Configured through environment variables only (see .env.example):
 *   STRAPI_URL        Base URL of the Strapi server, e.g. http://localhost:1337
 *   STRAPI_API_TOKEN  Optional read-only API token, sent as a Bearer token
 */

const env = (name: string): string | undefined => {
  const runtime = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const value = (import.meta.env as Record<string, string | undefined>)[name] ?? runtime[name];
  return value && value.trim() !== '' ? value.trim() : undefined;
};

/** Undefined when no Strapi server is configured: content then comes from the synced snapshot. */
export const STRAPI_URL = env('STRAPI_URL')?.replace(/\/+$/, '');
const STRAPI_API_TOKEN = env('STRAPI_API_TOKEN');

export interface StrapiMedia {
  url: string;
  alternativeText?: string | null;
  width?: number | null;
  height?: number | null;
}

interface StrapiListResponse<T> {
  data: T[];
  meta: { pagination?: { page: number; pageCount: number } };
}

/** Absolute URL for Strapi uploads ("/uploads/x.jpg"); snapshot media ("/cms/x.jpg") stays site-relative. */
export function mediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//.test(url) || !url.startsWith('/uploads/') || !STRAPI_URL) return url;
  return `${STRAPI_URL}${url}`;
}

export interface CmsImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

export function toImage(media: StrapiMedia | null | undefined, fallbackAlt = ''): CmsImage | undefined {
  if (!media?.url) return undefined;
  return {
    src: mediaUrl(media.url),
    alt: media.alternativeText || fallbackAlt,
    width: media.width ?? undefined,
    height: media.height ?? undefined,
  };
}

/** Fetches every published entry of a collection type, following pagination. */
export async function fetchCollection<T>(pluralApiId: string, params: [string, string][] = []): Promise<T[]> {
  if (!STRAPI_URL) throw new Error('STRAPI_URL is not set');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (STRAPI_API_TOKEN) headers.Authorization = `Bearer ${STRAPI_API_TOKEN}`;

  const results: T[] = [];
  let page = 1;
  let pageCount = 1;
  do {
    const search = new URLSearchParams([...params, ['pagination[page]', String(page)], ['pagination[pageSize]', '100']]);
    const url = `${STRAPI_URL}/api/${pluralApiId}?${search}`;
    const response = await fetch(url, { headers });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Strapi request failed (${response.status} ${response.statusText}) for ${url}\n${body.slice(0, 500)}`);
    }
    const json = (await response.json()) as StrapiListResponse<T>;
    results.push(...json.data);
    pageCount = json.meta.pagination?.pageCount ?? 1;
    page += 1;
  } while (page <= pageCount);

  return results;
}
