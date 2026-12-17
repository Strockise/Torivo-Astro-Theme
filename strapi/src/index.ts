import type { Core } from '@strapi/strapi';

/** Content types the Astro site reads. */
const PUBLIC_READ_ACTIONS = ['api::blog-post.blog-post.find', 'api::blog-post.blog-post.findOne', 'api::author.author.find', 'api::author.author.findOne'];

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  /**
   * Grants the Public role read-only access to the blog content types (PUBLIC_READ=true, the default),
   * or removes it (PUBLIC_READ=false). Idempotent: safe on every start.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const publicRead = process.env.PUBLIC_READ !== 'false';
    const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
    if (!role) return;

    const permissions = strapi.db.query('plugin::users-permissions.permission');
    for (const action of PUBLIC_READ_ACTIONS) {
      const existing = await permissions.findOne({ where: { action, role: role.id } });
      if (publicRead && !existing) {
        await permissions.create({ data: { action, role: role.id } });
      } else if (!publicRead && existing) {
        await permissions.delete({ where: { id: existing.id } });
      }
    }
  },
};
