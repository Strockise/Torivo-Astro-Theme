import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { formatDate } from './utils';

export const BLOG_BASE_PATH = '/blog-post';

export type BlogPost = CollectionEntry<'blog'>;

/** A post with its author resolved and display fields prepared for the templates. */
export interface BlogCardData {
  title: string;
  url: string;
  thumbnail?: BlogPost['data']['thumbnail'];
  authorName: string;
  date: string;
}

/** All posts, newest first (the order the template's lists use). */
export async function getPosts(): Promise<BlogPost[]> {
  const posts = await getCollection('blog');
  return posts.sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime());
}

export const postUrl = (post: BlogPost) => `${BLOG_BASE_PATH}/${post.data.slug}`;

export async function getAuthorName(post: BlogPost): Promise<string> {
  if (!post.data.author) return '';
  const author = await getEntry(post.data.author);
  return author?.data.name ?? '';
}

export async function toCard(post: BlogPost): Promise<BlogCardData> {
  return {
    title: post.data.title,
    url: postUrl(post),
    thumbnail: post.data.thumbnail,
    authorName: await getAuthorName(post),
    date: formatDate(post.data.publishedDate),
  };
}

export const toCards = (posts: BlogPost[]) => Promise.all(posts.map(toCard));

/** Blog page hero: the first post marked "Featured". */
export async function getFeaturedPost(): Promise<BlogPost | undefined> {
  return (await getPosts()).find((post) => post.data.isFeatured);
}

/** Blog page grid: every post that is not featured. */
export async function getRegularPosts(): Promise<BlogPost[]> {
  return (await getPosts()).filter((post) => !post.data.isFeatured);
}

/** "Related blog" on a post page: other non-featured posts. */
export async function getRelatedPosts(current: BlogPost, limit = 2): Promise<BlogPost[]> {
  return (await getRegularPosts()).filter((post) => post.id !== current.id).slice(0, limit);
}
