import 'server-only';
import { cache } from 'react';
import { getConfigMany } from '@/lib/config';
import { getSiteContent } from '@/lib/site-content';
import {
  DEFAULT_SITE_IDENTITY,
  instagramProfileHref,
  toCustomPageNavItem,
  type CustomPageNavItem,
  type SiteIdentityContent,
} from '@/lib/site-content-shared';

const requestCache = typeof cache === 'function'
  ? cache
  : (<T extends (...args: never[]) => unknown>(fn: T) => fn);

const PUBLIC_SHELL_CONFIG_KEYS = [
  'CONTACT_EMAIL',
  'ARTIST_EMAIL',
  'SUPPORT_EMAIL',
  'SOCIAL_INSTAGRAM_URL',
  'SOCIAL_FACEBOOK_URL',
  'SOCIAL_X_URL',
  'SOCIAL_PINTEREST_URL',
  'NEXT_PUBLIC_GA4_MEASUREMENT_ID',
  'FACEBOOK_PIXEL_ID',
] as const;

export type PublicSiteShell = {
  identity: SiteIdentityContent;
  customPages: CustomPageNavItem[];
  contactEmail: string;
  studioLocation: string;
  instagramHandle: string;
  socialUrls: {
    instagram: string;
    facebook: string;
    twitter: string;
    pinterest: string;
  };
  analytics: {
    ga4MeasurementId: string;
    facebookPixelId: string;
  };
};

export const getPublicSiteShell = requestCache(async (): Promise<PublicSiteShell> => {
  const [identity, contact, customPages, config] = await Promise.all([
    getSiteContent('identity'),
    getSiteContent('contact'),
    getSiteContent('customPages'),
    getConfigMany([...PUBLIC_SHELL_CONFIG_KEYS]),
  ]);

  return {
    identity,
    customPages: customPages.pages.map(toCustomPageNavItem),
    // Prefer configured studio email; empty means UI should fall back to /contact.
    contactEmail:
      config.CONTACT_EMAIL ||
      config.ARTIST_EMAIL ||
      config.SUPPORT_EMAIL ||
      '',
    studioLocation: contact.sidebar.location?.trim() || '',
    instagramHandle: contact.sidebar.instagramHandle?.trim() || '',
    socialUrls: {
      instagram:
        instagramProfileHref(config.SOCIAL_INSTAGRAM_URL) ||
        instagramProfileHref(contact.sidebar.instagramHandle) ||
        '',
      facebook: config.SOCIAL_FACEBOOK_URL || '',
      twitter: config.SOCIAL_X_URL || '',
      pinterest: config.SOCIAL_PINTEREST_URL || '',
    },
    analytics: {
      ga4MeasurementId: (config.NEXT_PUBLIC_GA4_MEASUREMENT_ID || '').trim(),
      facebookPixelId: (config.FACEBOOK_PIXEL_ID || '').trim(),
    },
  };
});

export { DEFAULT_SITE_IDENTITY };
