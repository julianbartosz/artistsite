import 'server-only';
import { cache } from 'react';
import { revalidatePath, unstable_noStore as noStore } from 'next/cache';
import { getConfig, getConfigMany, setConfigMany } from '@/lib/config';
import {
  getCmsPreviewSnapshot,
  isCmsPreviewActive,
  mergePreviewPageContent,
  sanitizeSiteContentHtmlFields,
} from '@/lib/cms-preview';
import { PAGE_SCHEMAS } from '@/lib/site-content-schemas';
import {
  SITE_CONTENT_KEYS,
  SITE_CONTENT_DEFAULTS,
  isMeaningfulSiteText,
  type CustomPageContent,
  type SiteContentPage,
  type SiteContentByPage,
} from '@/lib/site-content-shared';

export * from '@/lib/site-content-shared';
export * from '@/lib/site-content-schemas';
export { sanitizeSiteContentHtmlFields };

const requestCache = typeof cache === 'function'
  ? cache
  : (<T extends (...args: never[]) => unknown>(fn: T) => fn);

const parsedContentCache = new Map<SiteContentPage, { raw: string; value: SiteContentByPage[SiteContentPage] }>();

export function mergePageContent(defaults: unknown, parsed: unknown): unknown {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
  if (!defaults || typeof defaults !== 'object' || Array.isArray(defaults)) return parsed;

  const merged: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [key, incoming] of Object.entries(parsed as Record<string, unknown>)) {
    const existing = merged[key];
    if (
      incoming &&
      typeof incoming === 'object' &&
      !Array.isArray(incoming) &&
      existing &&
      typeof existing === 'object' &&
      !Array.isArray(existing)
    ) {
      merged[key] = mergePageContent(existing, incoming);
    } else if (incoming !== undefined) {
      if (
        typeof incoming === 'string' &&
        typeof existing === 'string' &&
        incoming.trim().length > 0 &&
        !isMeaningfulSiteText(incoming)
      ) {
        continue;
      }
      merged[key] = incoming;
    }
  }
  return merged;
}

function parseStoredContent<T extends SiteContentPage>(page: T, raw: string | undefined): SiteContentByPage[T] {
  const defaults = SITE_CONTENT_DEFAULTS[page];
  if (!raw) return defaults;

  const cached = parsedContentCache.get(page);
  if (cached && cached.raw === raw) {
    return cached.value as SiteContentByPage[T];
  }

  const schema = PAGE_SCHEMAS[page];
  try {
    const parsed = JSON.parse(raw);
    const validated = schema.parse(mergePageContent(defaults, parsed)) as SiteContentByPage[T];
    parsedContentCache.set(page, { raw, value: validated });
    return validated;
  } catch {
    return defaults;
  }
}

/** Saved content only, never an admin's unsaved preview snapshot. Use for emails and background jobs. */
export async function getPublishedSiteContent<T extends SiteContentPage>(page: T): Promise<SiteContentByPage[T]> {
  return parseStoredContent(page, await getConfig(SITE_CONTENT_KEYS[page]));
}

const getRequestSiteContent = requestCache(async (page: SiteContentPage): Promise<SiteContentByPage[SiteContentPage]> => {
  noStore();
  const [persisted, previewSnapshot] = await Promise.all([
    getPublishedSiteContent(page),
    getCmsPreviewSnapshot(),
  ]);
  return mergePreviewPageContent(page, persisted, previewSnapshot);
});

export async function getSiteContent<T extends SiteContentPage>(page: T): Promise<SiteContentByPage[T]> {
  return (await getRequestSiteContent(page)) as SiteContentByPage[T];
}

const getRequestCustomPageBySlug = requestCache(
  async (slug: string, allowAdminDraft: boolean): Promise<CustomPageContent | null> => {
    noStore();
    const normalized = slug.trim().toLowerCase();
    if (!normalized) return null;
    const [customPages, previewActive] = await Promise.all([
      getSiteContent('customPages'),
      isCmsPreviewActive(),
    ]);
    const found = customPages.pages.find((page) => page.slug.toLowerCase() === normalized);
    if (!found) return null;
    if (found.status === 'published' || previewActive) return found;
    if (allowAdminDraft) {
      const [{ getServerSession }, { authOptions }] = await Promise.all([
        import('next-auth'),
        import('@/lib/auth'),
      ]);
      const session = await getServerSession(authOptions);
      if (session?.user?.isAdmin) return found;
    }
    return null;
  },
);

export async function getCustomPageBySlug(
  slug: string,
  options?: { allowAdminDraft?: boolean },
): Promise<CustomPageContent | null> {
  return getRequestCustomPageBySlug(slug, Boolean(options?.allowAdminDraft));
}

export function revalidateSiteContent(page: SiteContentPage): void {
  if (page === 'identity' || page === 'customPages') {
    revalidatePath('/', 'layout');
    return;
  }

  const paths: Record<Exclude<SiteContentPage, 'identity' | 'customPages'>, string> = {
    home: '/',
    bio: '/bio',
    contact: '/contact',
    portfolio: '/portfolio',
    shop: '/shop',
    blog: '/blog',
  };

  revalidatePath(paths[page]);
  if (page === 'blog') revalidatePath('/updates');
  revalidatePath('/', 'layout');
}

/** Validates every page before writing any, then persists them in one transaction. */
export async function setSiteContentPages(
  pages: Partial<Record<SiteContentPage, unknown>>,
): Promise<Partial<SiteContentByPage>> {
  const entries = (Object.keys(pages) as SiteContentPage[]).map((page) => {
    const parsed = PAGE_SCHEMAS[page].parse(pages[page]) as SiteContentByPage[typeof page];
    return [page, sanitizeSiteContentHtmlFields(page, parsed)] as const;
  });

  await setConfigMany(entries.map(([page, value]) => ({
    key: SITE_CONTENT_KEYS[page],
    value: JSON.stringify(value),
  })));
  for (const [page] of entries) revalidateSiteContent(page);

  return Object.fromEntries(entries) as Partial<SiteContentByPage>;
}

export async function getAllPublicSiteContent(): Promise<SiteContentByPage> {
  const [identity, home, bio, contact, portfolio, shop, blog, customPages] = await Promise.all([
    getSiteContent('identity'),
    getSiteContent('home'),
    getSiteContent('bio'),
    getSiteContent('contact'),
    getSiteContent('portfolio'),
    getSiteContent('shop'),
    getSiteContent('blog'),
    getSiteContent('customPages'),
  ]);

  return { identity, home, bio, contact, portfolio, shop, blog, customPages };
}

/** Studio editor must always hydrate from published truth, never an unsaved preview snapshot. */
export async function getAllAdminSiteContent(): Promise<SiteContentByPage> {
  const rawByKey = await getConfigMany(Object.values(SITE_CONTENT_KEYS));
  return {
    identity: parseStoredContent('identity', rawByKey[SITE_CONTENT_KEYS.identity]),
    home: parseStoredContent('home', rawByKey[SITE_CONTENT_KEYS.home]),
    bio: parseStoredContent('bio', rawByKey[SITE_CONTENT_KEYS.bio]),
    contact: parseStoredContent('contact', rawByKey[SITE_CONTENT_KEYS.contact]),
    portfolio: parseStoredContent('portfolio', rawByKey[SITE_CONTENT_KEYS.portfolio]),
    shop: parseStoredContent('shop', rawByKey[SITE_CONTENT_KEYS.shop]),
    blog: parseStoredContent('blog', rawByKey[SITE_CONTENT_KEYS.blog]),
    customPages: parseStoredContent('customPages', rawByKey[SITE_CONTENT_KEYS.customPages]),
  };
}
