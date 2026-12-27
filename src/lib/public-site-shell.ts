import 'server-only';
import { getConfigMany } from '@/lib/config';
import { getSiteContent } from '@/lib/site-content';
import {
  DEFAULT_SITE_IDENTITY,
  instagramProfileHref,
  type CustomPageContent,
  type SiteIdentityContent,
} from '@/lib/site-content-shared';

const PUBLIC_SHELL_CONFIG_KEYS = [
  'CONTACT_EMAIL',
  'ARTIST_EMAIL',
  'SUPPORT_EMAIL',
  'SOCIAL_INSTAGRAM_URL',
  'SOCIAL_FACEBOOK_URL',
  'SOCIAL_X_URL',
  'SOCIAL_PINTEREST_URL',
] as const;

export type PublicSiteShell = {
  identity: SiteIdentityContent;
  customPages: CustomPageContent[];
  contactEmail: string;
  studioLocation: string;
  instagramHandle: string;
  socialUrls: {
    instagram: string;
    facebook: string;
    twitter: string;
    pinterest: string;
  };
};

export async function getPublicSiteShell(): Promise<PublicSiteShell> {
  const [identity, contact, customPages, config] = await Promise.all([
    getSiteContent('identity'),
    getSiteContent('contact'),
    getSiteContent('customPages'),
    getConfigMany([...PUBLIC_SHELL_CONFIG_KEYS]),
  ]);

  return {
    identity,
    customPages: customPages.pages,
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
  };
}

export { DEFAULT_SITE_IDENTITY };
