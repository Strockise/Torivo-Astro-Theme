/** Normalises a pathname so "/blog", "/blog/" and "/blog/index.html" compare equal. */
export function normalizePath(path: string): string {
  const clean = path.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

/** True when `url` points at the page being rendered (adds the template's `w--current` class). */
export function isCurrent(url: string, pathname: string): boolean {
  if (/^[a-z]+:/i.test(url) || url.startsWith('#')) return false;
  return normalizePath(url) === normalizePath(pathname);
}

/**
 * Initial state of the template's "fade up + blur" scroll animation.
 * The interactions script animates elements from this state when they scroll into view.
 */
const transform = (y: string) =>
  ['-webkit-', '-moz-', '-ms-', '']
    .map((prefix) => `${prefix}transform:translate3d(0, ${y}, 0) scale3d(1, 1, 1) rotateX(0) rotateY(0) rotateZ(0) skew(0, 0)`)
    .join(';');

export const REVEAL_STYLE = `opacity:0;filter:blur(30px);${transform('60px')}`;
export const RISE_STYLE = `${transform('20%')};opacity:0`;
export const RESET_TRANSFORM_STYLE = transform('0');

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** "February 7, 2025", the date format the template uses. */
export function formatDate(date: Date): string {
  return dateFormat.format(date);
}
