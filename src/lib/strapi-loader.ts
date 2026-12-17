import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Loader, LoaderContext } from 'astro/loaders';
import { fetchCollection, STRAPI_URL } from './strapi';

interface StrapiLoaderOptions<T> {
  /** Plural API ID of the Strapi collection type, e.g. "blog-posts". */
  pluralApiId: string;
  /** Raw Strapi query-string pairs (populate, sort, filters...). */
  params?: [string, string][];
  /** Maps a Strapi entry to the collection's data shape. */
  transform: (entry: T) => Record<string, unknown>;
  /** Unique, URL-safe entry ID. Defaults to the `slug` field. */
  id?: (entry: T) => string;
  /** Field holding Markdown ("Rich text (Markdown)" in Strapi), rendered with Astro's Markdown pipeline. */
  markdownField?: keyof T;
}

/** Snapshot written by `npm run cms:sync` (scripts/sync-cms.mjs). */
const snapshotFile = (pluralApiId: string) => path.resolve(process.cwd(), 'src/data/cms', `${pluralApiId}.json`);

async function readSnapshot<T>(pluralApiId: string): Promise<T[]> {
  return JSON.parse(await readFile(snapshotFile(pluralApiId), 'utf8')) as T[];
}

/**
 * Astro Content Layer loader for a Strapi collection type.
 *
 * - STRAPI_URL set: entries are fetched live from the Strapi REST API. A failed request
 *   fails the production build, so a site never ships without its CMS content.
 * - STRAPI_URL not set: entries come from the snapshot in src/data/cms/, exported from
 *   Strapi with `npm run cms:sync`. This lets hosts that cannot reach your Strapi build the site.
 */
export function strapiLoader<T extends Record<string, any>>(options: StrapiLoaderOptions<T>): Loader {
  const { pluralApiId, params = [], transform, id = (entry) => entry.slug, markdownField } = options;

  return {
    name: `strapi:${pluralApiId}`,
    load: async ({ store, logger, parseData, generateDigest, renderMarkdown }: LoaderContext) => {
      let entries: T[];
      let source: string;
      if (STRAPI_URL) {
        try {
          entries = await fetchCollection<T>(pluralApiId, params);
          source = `Strapi at ${STRAPI_URL}`;
        } catch (error) {
          const message = `Could not load "${pluralApiId}" from Strapi at ${STRAPI_URL}. Is Strapi running and STRAPI_URL correct?\n${(error as Error).message}`;
          if (import.meta.env.PROD) throw new Error(message);
          logger.warn(message);
          return;
        }
      } else {
        entries = await readSnapshot<T>(pluralApiId);
        source = 'the synced snapshot (STRAPI_URL is not set)';
      }

      store.clear();
      for (const entry of entries) {
        const entryId = id(entry);
        const data = await parseData({ id: entryId, data: transform(entry) });
        const markdown = markdownField ? entry[markdownField] : undefined;
        store.set({
          id: entryId,
          data,
          digest: generateDigest(entry),
          rendered: typeof markdown === 'string' ? await renderMarkdown(markdown) : undefined,
        });
      }
      logger.info(`Loaded ${entries.length} ${pluralApiId} from ${source}`);
    },
  };
}
