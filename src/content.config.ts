import { defineCollection, reference } from 'astro:content';
import { z } from 'astro/zod';
import { strapiLoader } from '@/lib/strapi-loader';
import { toImage, type StrapiMedia } from '@/lib/strapi';

const image = z.object({
  src: z.string(),
  alt: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
});

interface StrapiAuthor {
  name: string;
  slug: string;
}

interface StrapiBlogPost {
  title: string;
  slug: string;
  excerpt?: string | null;
  isFeatured: boolean;
  thumbnail?: StrapiMedia | null;
  mainImage?: StrapiMedia | null;
  author?: { slug: string } | null;
  publishedDate: string;
  readingTime: string;
  content: string;
  createdAt: string;
}

/** CMS collection 2: authors, related to blog posts (one author, many posts). */
const authors = defineCollection({
  loader: strapiLoader<StrapiAuthor>({
    pluralApiId: 'authors',
    params: [['fields[0]', 'name'], ['fields[1]', 'slug']],
    transform: (author) => ({ name: author.name, slug: author.slug }),
  }),
  schema: z.object({
    name: z.string(),
    slug: z.string(),
  }),
});

/** CMS collection 1: blog posts (/blog, /blog-post/[slug] and the About page). */
const blog = defineCollection({
  loader: strapiLoader<StrapiBlogPost>({
    pluralApiId: 'blog-posts',
    params: [
      ['populate[thumbnail][fields][0]', 'url'],
      ['populate[thumbnail][fields][1]', 'alternativeText'],
      ['populate[thumbnail][fields][2]', 'width'],
      ['populate[thumbnail][fields][3]', 'height'],
      ['populate[mainImage][fields][0]', 'url'],
      ['populate[mainImage][fields][1]', 'alternativeText'],
      ['populate[mainImage][fields][2]', 'width'],
      ['populate[mainImage][fields][3]', 'height'],
      ['populate[author][fields][0]', 'slug'],
      ['sort[0]', 'createdAt:desc'],
    ],
    markdownField: 'content',
    transform: (post) => ({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt ?? '',
      isFeatured: post.isFeatured,
      thumbnail: toImage(post.thumbnail, post.title),
      mainImage: toImage(post.mainImage, post.title),
      author: post.author?.slug,
      publishedDate: post.publishedDate,
      readingTime: post.readingTime,
      createdAt: post.createdAt,
    }),
  }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    excerpt: z.string(),
    isFeatured: z.boolean(),
    thumbnail: image.optional(),
    mainImage: image.optional(),
    author: reference('authors').optional(),
    publishedDate: z.coerce.date(),
    readingTime: z.string(),
    createdAt: z.coerce.date(),
  }),
});

export const collections = { blog, authors };
