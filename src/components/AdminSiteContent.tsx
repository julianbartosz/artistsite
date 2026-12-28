'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { Maximize2, Minimize2, Monitor, Palette, Plus, Smartphone, Tablet } from 'lucide-react';
import { CheckboxField, EditorSection, HtmlField, OptionalColorField, PhotoStyleFields, ReorderButtons, SelectField, TextAreaField, TextField, reorder } from '@/components/admin/EditorFields';
import { IntegerField } from '@/components/admin/StudioFormFields';
import SiteAppearancePanel, { type AppearanceTab } from '@/components/admin/SiteAppearancePanel';
import CustomPageEditor, { CustomBlocksBuilder, customBlockSummary } from '@/components/admin/CustomPageEditor';
import GalleryField from '@/components/admin/GalleryField';
import MediaImageField from '@/components/admin/MediaImageField';
import { useUnsavedChangesGuard } from '@/components/admin/useUnsavedChangesGuard';
import { cmsSectionElementId } from '@/lib/cms-edit-map';
import { PRODUCT_IMAGE_FALLBACK } from '@/lib/commerce';
import type {
  ContactInquiryType,
  CustomPageContent,
  HomeOrderItem,
  NavItem,
  PortfolioCategory,
  SiteContentByPage,
  SiteContentPage,
  BioSectionKey,
} from '@/lib/site-content-shared';
import { PAGE_SCHEMAS } from '@/lib/site-content-schemas';
import {
  LEGAL_PAGES,
  PHOTO_ASPECT_OVERRIDE_OPTIONS,
  PHOTO_FIT_OVERRIDE_OPTIONS,
  SITE_CONTENT_DEFAULTS,
  SITE_CONTENT_PAGES,
  SITE_CONTENT_PREVIEW_HREF,
  createBlankCustomPage,
  customNavKey,
  customPageIdFromNavKey,
  findSimilarCategoryMatch,
  homeBlockIdFromOrderKey,
  homeBlockOrderKey,
  isCustomNavKey,
  isHomeBlockOrderKey,
  mergePortfolioCategoriesFromTags,
  normalizeHomeSectionOrder,
  normalizePortfolioCategoryKey,
  syncNavigationWithCustomPages,
  uniqueCustomPageSlug,
  type HomeSectionKey,
  type LegalPageKey,
  type PhotoAspectOverride,
  type PhotoFitOverride,
} from '@/lib/site-content-shared';

const EMPTY_LEGAL_PAGES: Record<LegalPageKey, string> = Object.fromEntries(
  LEGAL_PAGES.map((page) => [page.key, '']),
) as Record<LegalPageKey, string>;

const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  hero: 'Hero & welcome banner',
  featured: 'Featured works spotlight',
  about: 'About preview',
  blog: 'Updates preview',
  newsletter: 'Newsletter',
};

function homeSectionIsVisible(home: SiteContentByPage['home'], sectionKey: HomeSectionKey): boolean {
  if (sectionKey === 'hero') return home.hero.showSection !== false;
  if (sectionKey === 'featured') return home.featured.showSection;
  if (sectionKey === 'about') return home.about.showSection;
  if (sectionKey === 'blog') return home.blog.showSection;
  return home.newsletter.showSection;
}

const BIO_SECTION_LABELS: Record<BioSectionKey, string> = {
  statement: 'Artist statement',
  background: 'Your path (optional)',
  achievements: 'Shows & recognition (optional)',
  studio: 'How you work',
  collections: 'Collections & press (optional)',
  cta: 'Closing call to action',
};

function bioSectionIsVisible(bio: SiteContentByPage['bio'], sectionKey: BioSectionKey): boolean {
  if (sectionKey === 'statement') return bio.showStatement;
  if (sectionKey === 'background') return bio.showBackground;
  if (sectionKey === 'achievements') return bio.showAchievements;
  if (sectionKey === 'studio') return bio.showStudio;
  if (sectionKey === 'collections') return bio.showCollections;
  return bio.showCta;
}

const NAV_PAGE_LABELS: Record<string, string> = {
  home: 'Home page',
  portfolio: 'Portfolio',
  shop: 'Shop',
  blog: 'Updates',
  bio: 'Bio',
  contact: 'Contact',
};

type ArtworkOption = { slug: string; title: string; featured: boolean; category: string[]; image: string };

function artworkImage(images: unknown): string {
  if (!images || typeof images !== 'object') return '';
  const { thumbnail, main } = images as { thumbnail?: unknown; main?: unknown };
  if (typeof thumbnail === 'string' && thumbnail.trim()) return thumbnail;
  return typeof main === 'string' ? main : '';
}

const adminJsonFetcher = async (url: string) => {
  const response = await fetch(url);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || `Request failed with status ${response.status}`);
  }
  return data;
};

const swrPagesOptions = {
  revalidateOnFocus: false,
  dedupingInterval: 10_000,
} as const;

function samePageContent<P extends SiteContentPage>(left: SiteContentByPage[P], right: SiteContentByPage[P]): boolean {
  if (left === right) return true;
  return JSON.stringify(left) === JSON.stringify(right);
}

/** Merge API payload with defaults; validation runs server-side only. */
function assignPage<P extends SiteContentPage>(
  target: SiteContentByPage,
  page: P,
  value: SiteContentByPage[P],
): void {
  target[page] = value;
}

function hydrateSiteContent(data: Record<string, unknown>): SiteContentByPage {
  const next = { ...SITE_CONTENT_DEFAULTS };
  for (const page of SITE_CONTENT_PAGES) {
    const incoming = data[page];
    if (incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
      try {
        assignPage(next, page, PAGE_SCHEMAS[page].parse(incoming) as SiteContentByPage[typeof page]);
      } catch {
        // Keep defaults when a page payload fails validation.
      }
    }
  }
  return next;
}

type BuiltInEditorPage = Exclude<SiteContentPage, 'customPages'>;
type ActiveEditorTab = BuiltInEditorPage | `custom:${string}`;
type PreviewRouteKey = Exclude<BuiltInEditorPage, 'identity'> | `custom:${string}`;

const PAGE_TABS: Array<{ key: BuiltInEditorPage; label: string; description: string }> = [
  { key: 'identity', label: 'Site Design', description: 'Colors, typography, header & footer, photo framing, studio identity, and navigation.' },
  { key: 'home', label: 'Home', description: 'Homepage sections, custom color blocks, hero banner, featured works, about, updates, and newsletter.' },
  { key: 'bio', label: 'Bio', description: 'How you present yourself — narrative structure, statement, optional CV sections, and portraits.' },
  { key: 'contact', label: 'Contact', description: 'Form labels, inquiry types, sidebar copy, and response details.' },
  { key: 'portfolio', label: 'Portfolio', description: 'Grid layout, page colors, image framing, and categories.' },
  { key: 'shop', label: 'Shop', description: 'Grid and filters, page colors, shop copy, and purchase-information blocks.' },
  { key: 'blog', label: 'Updates', description: 'Public feed, studio/journal filters, collector-only section, and subscribe links.' },
];

function BoundedIntField({
  label,
  value,
  min,
  max,
  help,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  help?: string;
  onChange: (value: number) => void;
}) {
  return (
    <IntegerField
      label={label}
      value={value}
      min={min}
      max={max}
      help={help}
      onChange={(next) => {
        if (typeof next === 'number') onChange(next);
      }}
    />
  );
}

function HeroImagePlacementPicker({
  value,
  hasPhoto,
  onChange,
}: {
  value: string;
  hasPhoto: boolean;
  onChange: (value: string) => void;
}) {
  const options = [
    { value: 'inline', label: 'Beside the headline', preview: (
      <div className="flex h-12 w-full gap-1 rounded border border-gray-300 bg-gray-50 p-1">
        <div className="flex flex-1 flex-col justify-center gap-0.5 px-1">
          <div className="h-1 w-3/4 rounded bg-gray-400" />
          <div className="h-1 w-1/2 rounded bg-gray-300" />
        </div>
        <div className="w-5 rounded bg-gray-400" />
      </div>
    ) },
    { value: 'badge', label: 'Small circle below buttons', preview: (
      <div className="flex h-12 w-full flex-col items-center justify-center gap-1 rounded border border-gray-300 bg-gray-50 p-1">
        <div className="h-1 w-2/3 rounded bg-gray-400" />
        <div className="h-3 w-3 rounded-full bg-gray-400" />
      </div>
    ) },
    { value: 'background', label: 'Full background image', preview: (
      <div className="relative h-12 w-full overflow-hidden rounded border border-gray-300 bg-gray-400 p-1">
        <div className="absolute inset-0 bg-gray-500/60" />
        <div className="relative flex h-full flex-col justify-center gap-0.5 px-1">
          <div className="h-1 w-2/3 rounded bg-white/90" />
          <div className="h-1 w-1/2 rounded bg-white/70" />
        </div>
      </div>
    ) },
  ] as const;

  return (
    <fieldset>
      <legend className="text-sm font-medium text-gray-700">Where your photo appears</legend>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {options.map((option) => (
          <label
            key={option.value}
            className={`cursor-pointer rounded-md border p-2 ${value === option.value ? 'border-primary ring-2 ring-primary' : 'border-gray-200 hover:border-gray-400'}`}
          >
            <input
              type="radio"
              name="hero-image-placement"
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.preview}
            <span className="mt-1 block text-xs text-gray-700">{option.label}</span>
          </label>
        ))}
      </div>
      {!hasPhoto && (
        <p className="mt-1.5 text-xs text-gray-500">Add a photo below to see this placement on your homepage.</p>
      )}
    </fieldset>
  );
}

function LegalPagesEditor({
  values,
  loading,
  error,
  onChange,
}: {
  values: Record<LegalPageKey, string>;
  loading: boolean;
  error: string | null;
  onChange: (key: LegalPageKey, html: string) => void;
}) {
  if (loading) {
    return <p className="text-sm text-gray-500">Loading legal pages…</p>;
  }

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {LEGAL_PAGES.map((page) => {
        const value = values[page.key] || '';
        return (
          <div key={page.key} className="space-y-2">
            <HtmlField
              label={page.title}
              value={value}
              onChange={(html) => onChange(page.key, html)}
              help={`Shown at ${page.href}. Leave blank to keep the built-in studio policy.`}
            />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {!value.trim() && (
                <button
                  type="button"
                  onClick={() => onChange(page.key, page.defaultHtml)}
                  className="font-medium text-primary hover:underline"
                >
                  Load default {page.title.toLowerCase()} to customize
                </button>
              )}
              <a
                href={page.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-500 hover:text-gray-900 hover:underline"
              >
                View {page.href} ↗
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function OrderedListEditor<T extends { key: string; label: string; visible: boolean }>({
  items,
  labelFor,
  visibleLabel = 'Visible',
  extra,
  onChange,
}: {
  items: T[];
  labelFor?: (item: T) => string;
  visibleLabel?: string;
  extra?: (item: T, index: number) => React.ReactNode;
  onChange: (items: T[]) => void;
}) {
  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const heading = labelFor ? labelFor(item) : (NAV_PAGE_LABELS[item.key] || item.key);
        return (
          <div key={item.key} className="rounded-md border border-gray-200 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">{heading}</p>
              <div className="flex gap-2">
                <ReorderButtons name={heading} index={index} count={items.length} onMove={(direction) => onChange(reorder(items, index, direction))} />
              </div>
            </div>
            <TextField
              label="Label"
              value={item.label}
              onChange={(label) => onChange(items.map((current, currentIndex) => currentIndex === index ? { ...current, label } : current))}
            />
            <CheckboxField
              label={visibleLabel}
              checked={item.visible}
              onChange={(visible) => onChange(items.map((current, currentIndex) => currentIndex === index ? { ...current, visible } : current))}
            />
            {extra?.(item, index)}
          </div>
        );
      })}
    </div>
  );
}

function PortfolioCategoryEditor({
  items,
  onChange,
  artworkTags,
}: {
  items: PortfolioCategory[];
  onChange: (items: PortfolioCategory[]) => void;
  artworkTags: string[];
}) {
  const [draftLabel, setDraftLabel] = useState('');

  function addCategory(labelInput: string) {
    const label = labelInput.trim();
    if (!label) return;
    const key = normalizePortfolioCategoryKey(label);
    if (items.some((item) => normalizePortfolioCategoryKey(item.key) === key)) {
      setDraftLabel('');
      return;
    }
    onChange([...items, { key, label, visible: true }]);
    setDraftLabel('');
  }

  const importableCount = mergePortfolioCategoriesFromTags(items, artworkTags).length - items.length;
  const similarCategory = findSimilarCategoryMatch(
    draftLabel,
    items.map((item) => item.label),
  );

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">
        Choose the filters visitors see. Match these names when tagging artworks — spelling can vary; we normalize them.
      </p>
      {items.length === 0 && (
        <p className="text-sm text-gray-500">
          No categories yet. Type any category below, or import tags already on your artworks.
        </p>
      )}
      {artworkTags.length > 0 && (
        <button
          type="button"
          onClick={() => onChange(mergePortfolioCategoriesFromTags(items, artworkTags))}
          disabled={importableCount <= 0}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {importableCount > 0
            ? `Add ${importableCount} tag${importableCount === 1 ? '' : 's'} from your artworks`
            : 'All artwork tags already listed'}
        </button>
      )}
      {items.map((item, index) => (
        <div key={item.key} className="rounded-md border border-gray-200 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-gray-900">{item.label}</p>
            <div className="flex gap-2">
              <ReorderButtons name={item.label || 'category'} index={index} count={items.length} onMove={(direction) => onChange(reorder(items, index, direction))} />
              <button
                type="button"
                className="inline-flex min-h-9 items-center rounded border border-red-200 px-3 text-xs text-red-700 hover:bg-red-50"
                onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}
              >
                Remove
              </button>
            </div>
          </div>
          <TextField
            label="Display label"
            value={item.label}
            onChange={(label) => onChange(items.map((current, currentIndex) => (
              currentIndex === index ? { ...current, label } : current
            )))}
          />
          <CheckboxField
            label="Show in filters"
            checked={item.visible}
            onChange={(visible) => onChange(items.map((current, currentIndex) => (
              currentIndex === index ? { ...current, visible } : current
            )))}
          />
        </div>
      ))}
      <div className="space-y-2">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[12rem] flex-1">
            <TextField
              label="Add category"
              value={draftLabel}
              onChange={setDraftLabel}
              help="Example: Paintings, Works on paper, Commissions"
            />
          </div>
          <button
            type="button"
            onClick={() => addCategory(draftLabel)}
            disabled={!draftLabel.trim() || Boolean(similarCategory?.exact)}
            className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {similarCategory && !similarCategory.exact ? 'Add anyway' : 'Add'}
          </button>
        </div>
        {similarCategory && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            <span>
              {similarCategory.exact
                ? `“${similarCategory.match}” is already in your portfolio categories.`
                : `Looks similar to existing “${similarCategory.match}”.`}
            </span>
            <button
              type="button"
              onClick={() => setDraftLabel('')}
              className="font-medium text-amber-950 underline underline-offset-2 hover:text-amber-800"
            >
              Keep “{similarCategory.match}”
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const PREVIEW_ROUTES: Array<{ page: Exclude<BuiltInEditorPage, 'identity'>; label: string; href: string }> = [
  { page: 'home', label: 'Home', href: SITE_CONTENT_PREVIEW_HREF.home },
  { page: 'shop', label: 'Shop', href: SITE_CONTENT_PREVIEW_HREF.shop },
  { page: 'portfolio', label: 'Portfolio', href: SITE_CONTENT_PREVIEW_HREF.portfolio },
  { page: 'bio', label: 'Bio', href: SITE_CONTENT_PREVIEW_HREF.bio },
  { page: 'contact', label: 'Contact', href: SITE_CONTENT_PREVIEW_HREF.contact },
  { page: 'blog', label: 'Updates', href: SITE_CONTENT_PREVIEW_HREF.blog },
];

type AdminSiteContentProps = {
  onOpenStudioTab?: (tab: string, options?: { view?: string }) => void;
};

export default function AdminSiteContent({ onOpenStudioTab }: AdminSiteContentProps = {}) {
  const searchParams = useSearchParams();
  const {
    data: swrSiteContent,
    error: swrSiteContentError,
    isLoading: swrSiteContentLoading,
    mutate: mutateSiteContent,
  } = useSWR<Record<string, unknown>>('/api/admin/site-content', adminJsonFetcher, swrPagesOptions);
  const {
    data: swrSettings,
    error: swrSettingsError,
    isLoading: swrSettingsLoading,
    mutate: mutateSettings,
  } = useSWR<{ settings?: Array<{ key: string; value?: string }> }>('/api/admin/settings', adminJsonFetcher, swrPagesOptions);
  const { data: swrArtworks } = useSWR<{
    artworks?: Array<{
      slug: string;
      title: string;
      featured: boolean;
      category?: unknown;
      images?: unknown;
    }>;
  }>('/api/admin/artworks', adminJsonFetcher, swrPagesOptions);

  const [activePage, setActivePage] = useState<ActiveEditorTab>('identity');
  const [designTab, setDesignTab] = useState<AppearanceTab>('colors');
  const [previewRoute, setPreviewRoute] = useState<PreviewRouteKey>('home');
  const initialHydrated = useMemo(
    () => (swrSiteContent ? hydrateSiteContent(swrSiteContent) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [content, setContent] = useState<SiteContentByPage | null>(initialHydrated);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [previewToken, setPreviewToken] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewMounted, setPreviewMounted] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [saved, setSaved] = useState<SiteContentByPage | null>(initialHydrated);
  const initialLegal = useMemo(() => {
    if (!swrSettings?.settings) return EMPTY_LEGAL_PAGES;
    const records = Object.fromEntries(swrSettings.settings.map((item) => [item.key, item.value || '']));
    return Object.fromEntries(
      LEGAL_PAGES.map((page) => [page.key, records[page.settingKey] || '']),
    ) as Record<LegalPageKey, string>;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [legalPages, setLegalPages] = useState<Record<LegalPageKey, string>>(initialLegal);
  const [savedLegalPages, setSavedLegalPages] = useState<Record<LegalPageKey, string>>(initialLegal);
  const legalHydratedRef = useRef(Boolean(swrSettings?.settings));
  const contentHydratedRef = useRef(Boolean(initialHydrated));
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const previewScrollRef = useRef<number>(0);
  const hasPreviewDraftRef = useRef(false);
  const lastSyncedSearchRef = useRef<string | null>(null);

  const loading = swrSiteContentLoading && !content;
  const legalLoading = swrSettingsLoading && !legalHydratedRef.current;
  const legalLoadError = swrSettingsError ? 'Could not load legal pages.' : null;

  const artworkOptions = useMemo<ArtworkOption[]>(() => {
    if (!Array.isArray(swrArtworks?.artworks)) return [];
    return swrArtworks.artworks.map((artwork) => {
      const rawCategory = artwork.category;
      let category: string[] = [];
      if (Array.isArray(rawCategory)) {
        category = rawCategory.filter((entry): entry is string => typeof entry === 'string');
      } else if (typeof rawCategory === 'string' && rawCategory.trim()) {
        category = rawCategory.split(',').map((part: string) => part.trim()).filter(Boolean);
      }
      return {
        slug: artwork.slug,
        title: artwork.title,
        featured: artwork.featured,
        category,
        image: artworkImage(artwork.images),
      };
    });
  }, [swrArtworks]);

  const selectPageTab = useCallback((page: ActiveEditorTab, section?: string) => {
    setActivePage(page);
    if (page !== 'identity') {
      previewScrollRef.current = 0;
      setPreviewRoute(page);
    } else if (section === 'navigation' || section === 'legal') {
      setDesignTab('identity');
    } else if (section === 'footer') {
      setDesignTab('chrome');
    } else if (section === 'cards') {
      setDesignTab('cards');
    } else if (section === 'branding') {
      setDesignTab('colors');
    }
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    params.set('tab', 'pages');
    params.set('page', page);
    if (section) {
      params.set('section', section);
    } else {
      params.delete('section');
    }
    const query = params.toString();
    lastSyncedSearchRef.current = query;
    window.history.replaceState(null, '', `/admin?${query}`);
  }, []);

  const isPreviewExpanded = previewOpen && previewViewport !== 'mobile';

  const selectPreviewViewport = useCallback((viewport: 'mobile' | 'tablet' | 'desktop') => {
    setPreviewViewport(viewport);
    setPreviewOpen(true);
    setPreviewMounted(true);
  }, []);

  // Defer mounting the full-site preview iframe briefly so passing through Site -> Portfolio/Updates
  // does not spin up and abort an entire homepage load, and the editor paints first.
  useEffect(() => {
    if (!previewOpen || previewMounted) return undefined;
    const timer = window.setTimeout(() => setPreviewMounted(true), 250);
    return () => window.clearTimeout(timer);
  }, [previewOpen, previewMounted]);

  useEffect(() => {
    if (!isPreviewExpanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewViewport('mobile');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPreviewExpanded]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 1024px)');
    const sync = () => {
      setPreviewOpen((open) => (media.matches ? true : open && previewViewport !== 'mobile'));
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [previewViewport]);

  const legalDirty = useMemo(
    () => LEGAL_PAGES.some((page) => legalPages[page.key] !== savedLegalPages[page.key]),
    [legalPages, savedLegalPages],
  );
  const dirtyContentPages = useMemo(
    () => (content && saved
      ? SITE_CONTENT_PAGES.filter((page) => !samePageContent(content[page], saved[page]))
      : []),
    [content, saved],
  );
  const dirtyPages: SiteContentPage[] = legalDirty && !dirtyContentPages.includes('identity')
    ? ['identity', ...dirtyContentPages]
    : dirtyContentPages;
  const isDirty = dirtyPages.length > 0;

  const capturePreviewScroll = useCallback(() => {
    try {
      const scrollY = previewIframeRef.current?.contentWindow?.scrollY;
      if (typeof scrollY === 'number' && Number.isFinite(scrollY)) {
        previewScrollRef.current = scrollY;
      }
    } catch {
      // Ignore cross-origin scroll read failures.
    }
  }, []);

  const pushPreview = useCallback(async (snapshot: SiteContentByPage) => {
    try {
      const response = await fetch('/api/admin/site-content/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(snapshot),
      });
      if (response.ok) {
        hasPreviewDraftRef.current = true;
      }
      capturePreviewScroll();
      setPreviewToken((current) => current + 1);
    } catch {
      // Preview failures should not block editing.
    }
  }, [capturePreviewScroll]);

  const clearPreview = useCallback(async () => {
    try {
      await fetch('/api/admin/site-content/preview', {
        method: 'DELETE',
        credentials: 'include',
      });
      hasPreviewDraftRef.current = false;
      capturePreviewScroll();
      setPreviewToken((current) => current + 1);
    } catch {
      // Preview cleanup failures should not block editing.
    }
  }, [capturePreviewScroll]);

  async function loadContent() {
    setLoadError(null);
    contentHydratedRef.current = false;
    try {
      const data = await mutateSiteContent();
      if (data) {
        const hydrated = hydrateSiteContent(data);
        setContent(hydrated);
        setSaved(hydrated);
        contentHydratedRef.current = true;
      }
    } catch (error) {
      setContent(null);
      setLoadError(error instanceof Error ? error.message : 'Failed to load site content');
    }
  }

  const searchParamsKey = searchParams.toString();
  useEffect(() => {
    if (lastSyncedSearchRef.current === searchParamsKey) return;
    lastSyncedSearchRef.current = searchParamsKey;

    const params = new URLSearchParams(searchParamsKey);
    const page = params.get('page');
    if (page) {
      if (isCustomNavKey(page)) {
        setActivePage(page);
        previewScrollRef.current = 0;
        setPreviewRoute(page);
      } else if (SITE_CONTENT_PAGES.includes(page as SiteContentPage) && page !== 'customPages') {
        const nextPage = page as BuiltInEditorPage;
        setActivePage(nextPage);
        if (nextPage !== 'identity') {
          previewScrollRef.current = 0;
          setPreviewRoute(nextPage);
        }
      }
    }
    const section = params.get('section');
    if (page === 'identity' || !page) {
      if (section === 'navigation' || section === 'legal') setDesignTab('identity');
      else if (section === 'footer') setDesignTab('chrome');
      else if (section === 'cards') setDesignTab('cards');
      else if (section === 'branding') setDesignTab('colors');
    }
  }, [searchParamsKey]);

  useEffect(() => {
    const section = searchParams.get('section');
    if (!section || loading || !content || isCustomNavKey(activePage)) return undefined;

    const elementId = cmsSectionElementId(activePage, section);
    const timer = window.setTimeout(() => {
      const element = document.getElementById(elementId);
      if (element instanceof HTMLDetailsElement) {
        element.open = true;
      }
      element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [searchParams, activePage, loading, content]);

  useEffect(() => {
    if (swrSiteContent && !contentHydratedRef.current) {
      const hydrated = hydrateSiteContent(swrSiteContent);
      setContent(hydrated);
      setSaved(hydrated);
      setLoadError(null);
      contentHydratedRef.current = true;
    } else if (swrSiteContentError && !content) {
      setLoadError(swrSiteContentError instanceof Error ? swrSiteContentError.message : 'Failed to load site content');
    }
  }, [swrSiteContent, swrSiteContentError, content]);

  useEffect(() => {
    if (swrSettings?.settings && !legalHydratedRef.current) {
      const records = Object.fromEntries(swrSettings.settings.map((item) => [item.key, item.value || '']));
      const loaded = Object.fromEntries(
        LEGAL_PAGES.map((page) => [page.key, records[page.settingKey] || '']),
      ) as Record<LegalPageKey, string>;
      setLegalPages(loaded);
      setSavedLegalPages(loaded);
      legalHydratedRef.current = true;
    }
  }, [swrSettings]);

  const hasDirtyContent = dirtyContentPages.length > 0;
  useEffect(() => {
    if (!content) return undefined;
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    if (hasDirtyContent && previewOpen) {
      previewTimerRef.current = setTimeout(() => {
        void pushPreview(content);
      }, 650);
    } else if (!hasDirtyContent && hasPreviewDraftRef.current) {
      previewTimerRef.current = setTimeout(() => {
        void clearPreview();
      }, 300);
    }
    return () => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, [content, hasDirtyContent, previewOpen, pushPreview, clearPreview]);

  useUnsavedChangesGuard(isDirty);

  async function saveChanges() {
    if (!content || !saved || !isDirty) return;

    const submitted = Object.fromEntries(dirtyContentPages.map((page) => [page, content[page]])) as Partial<SiteContentByPage>;
    const submittedLegal = legalDirty ? { ...legalPages } : null;
    setSaving(true);
    setMessage(null);
    try {
      let stored: Partial<SiteContentByPage> = submitted;
      if (dirtyContentPages.length > 0) {
        const response = await fetch('/api/admin/site-content', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pages: submitted }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to save site content');
        stored = (data.pages ?? submitted) as Partial<SiteContentByPage>;
      }
      if (submittedLegal) {
        const legalResponse = await fetch('/api/admin/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            settings: Object.fromEntries(
              LEGAL_PAGES.map((page) => [page.settingKey, submittedLegal[page.key]]),
            ),
          }),
        });
        const legalData = await legalResponse.json().catch(() => ({}));
        if (!legalResponse.ok) throw new Error(legalData.error || 'Failed to save legal pages');
        setSavedLegalPages(submittedLegal);
        void mutateSettings();
      }
      if (dirtyContentPages.length > 0) {
        const nextSaved = { ...saved };
        for (const page of dirtyContentPages) {
          if (stored[page]) assignPage(nextSaved, page, stored[page] as SiteContentByPage[typeof page]);
        }
        setSaved(nextSaved);
        void mutateSiteContent(nextSaved as unknown as Record<string, unknown>, { revalidate: false });
        // Keep edits made while the request was in flight; only pages unchanged since submit adopt the stored copy.
        setContent((current) => {
          if (!current) return current;
          const next = { ...current };
          for (const page of dirtyContentPages) {
            if (samePageContent(current[page], submitted[page] as SiteContentByPage[typeof page])) {
              assignPage(next, page, nextSaved[page]);
            }
          }
          return next;
        });
      }
      setMessage(dirtyPages.length === 1 ? 'Saved and published.' : `Saved and published ${dirtyPages.length} pages.`);
      await clearPreview();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to save site content');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await saveChanges();
  }

  if (loading && !content) {
    return (
      <div className="rounded-lg border bg-white p-6 text-sm text-gray-600">
        <p>Loading site pages...</p>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-red-800">
        <p>{loadError || 'Site pages could not be loaded.'}</p>
        <button type="button" onClick={() => void loadContent()} className="mt-3 text-sm font-medium underline">
          Retry
        </button>
      </div>
    );
  }

  const customPagesList = content.customPages.pages;
  const activeCustomPageId = customPageIdFromNavKey(activePage);
  const activeCustomPage = activeCustomPageId
    ? customPagesList.find((page) => page.id === activeCustomPageId) ?? null
    : null;
  const activeBuiltInTab = PAGE_TABS.find((tab) => tab.key === activePage) ?? PAGE_TABS[0];

  const previewCustomPageId = customPageIdFromNavKey(previewRoute);
  const previewCustomPage = previewCustomPageId
    ? customPagesList.find((page) => page.id === previewCustomPageId) ?? null
    : null;
  const previewHref = previewCustomPage
    ? `/${previewCustomPage.slug}`
    : isCustomNavKey(previewRoute)
      ? '/'
      : SITE_CONTENT_PREVIEW_HREF[previewRoute];
  const previewLabel = previewCustomPage
    ? previewCustomPage.title
    : PREVIEW_ROUTES.find((route) => route.page === previewRoute)?.label ?? activeBuiltInTab.label;

  function handleCreateCustomPage() {
    if (!content) return;
    const created = createBlankCustomPage(content.customPages.pages);
    const nextContent: SiteContentByPage = {
      ...content,
      customPages: { pages: [...content.customPages.pages, created] },
    };
    setContent(nextContent);
    selectPageTab(customNavKey(created.id));
    void pushPreview(nextContent);
  }

  function handleUpdateCustomPage(pageId: string, updater: (current: CustomPageContent) => CustomPageContent) {
    setContent((prev) => {
      if (!prev) return prev;
      const previous = prev.customPages.pages.find((p) => p.id === pageId);
      if (!previous) return prev;
      const updated = updater(previous);
      const nextPages = prev.customPages.pages.map((p) => (p.id === pageId ? updated : p));
      const navKey = customNavKey(updated.id);
      const nextNav = syncNavigationWithCustomPages(
        prev.identity.navigation.map((item) => {
          if (item.key !== navKey) return item;
          const shouldRenameLabel = item.label === previous.title;
          return {
            ...item,
            href: `/${updated.slug}`,
            label: shouldRenameLabel && updated.title.trim() ? updated.title.trim() : item.label,
          };
        }),
        nextPages,
      );
      return {
        ...prev,
        customPages: { pages: nextPages },
        identity: { ...prev.identity, navigation: nextNav },
      };
    });
  }

  function handleSetCustomPageNav(pageId: string, patch: { visible?: boolean; showInFooter?: boolean }) {
    setContent((prev) => {
      if (!prev) return prev;
      const page = prev.customPages.pages.find((p) => p.id === pageId);
      if (!page) return prev;
      const navKey = customNavKey(page.id);
      const existing = prev.identity.navigation.find((item) => item.key === navKey);
      const nextVisible = patch.visible ?? existing?.visible ?? false;
      const nextFooter = patch.showInFooter ?? existing?.showInFooter ?? false;
      let nextNav: NavItem[];
      if (!nextVisible && !nextFooter) {
        nextNav = prev.identity.navigation.filter((item) => item.key !== navKey);
      } else if (existing) {
        nextNav = prev.identity.navigation.map((item) => (
          item.key === navKey
            ? { ...item, href: `/${page.slug}`, visible: nextVisible, showInFooter: nextFooter }
            : item
        ));
      } else {
        nextNav = [
          ...prev.identity.navigation,
          {
            key: navKey,
            href: `/${page.slug}`,
            label: page.title.trim() || 'Custom page',
            visible: nextVisible,
            showInFooter: nextFooter,
          },
        ];
      }
      return {
        ...prev,
        identity: { ...prev.identity, navigation: syncNavigationWithCustomPages(nextNav, prev.customPages.pages) },
      };
    });
  }

  function handleDuplicateCustomPage(source: CustomPageContent) {
    if (!content) return;
    const copySlug = uniqueCustomPageSlug(`${source.slug}-copy`, content.customPages.pages.map((p) => p.slug));
    const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const duplicated: CustomPageContent = {
      ...source,
      id: `pg-${suffix}`,
      title: `${source.title} (Copy)`,
      slug: copySlug,
      status: 'draft',
      blocks: source.blocks.map((block, idx) => (
        block.type === 'columns'
          ? {
            ...block,
            id: `${block.type}-${suffix}-${idx}`,
            items: block.items.map((item, itemIdx) => ({ ...item, id: `col-${suffix}-${idx}-${itemIdx}` })),
          }
          : { ...block, id: `${block.type}-${suffix}-${idx}` }
      )),
      updatedAt: new Date().toISOString(),
    };
    const nextContent: SiteContentByPage = {
      ...content,
      customPages: { pages: [...content.customPages.pages, duplicated] },
    };
    setContent(nextContent);
    selectPageTab(customNavKey(duplicated.id));
    void pushPreview(nextContent);
  }

  function handleDeleteCustomPage(pageId: string) {
    if (!content) return;
    const nextPages = content.customPages.pages.filter((p) => p.id !== pageId);
    const navKey = customNavKey(pageId);
    const nextNav = syncNavigationWithCustomPages(
      content.identity.navigation.filter((item) => item.key !== navKey),
      nextPages,
    );
    setContent({
      ...content,
      customPages: { pages: nextPages },
      identity: { ...content.identity, navigation: nextNav },
    });
    if (previewRoute === navKey) {
      setPreviewRoute('home');
    }
    if (nextPages.length > 0) {
      selectPageTab(customNavKey(nextPages[0].id));
    } else {
      selectPageTab('identity');
    }
  }

  const savedCustomPagesById = new Map((saved?.customPages.pages ?? []).map((p) => [p.id, p]));
  const isCustomPageDirty = (page: CustomPageContent) => {
    const savedPage = savedCustomPagesById.get(page.id);
    if (!savedPage) return true;
    return JSON.stringify(page) !== JSON.stringify(savedPage);
  };

  return (
    <div className="space-y-4" data-testid="site-content-editor">
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50/80 p-1.5">
        {PAGE_TABS.map((tab, index) => {
          const tabDirty = dirtyPages.includes(tab.key);
          const isDesign = tab.key === 'identity';
          const selected = activePage === tab.key;
          return (
            <React.Fragment key={tab.key}>
              <button
                type="button"
                onClick={() => selectPageTab(tab.key)}
                aria-current={selected ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  selected
                    ? 'bg-gray-900 text-white shadow-sm'
                    : isDesign
                      ? 'bg-white border border-gray-300 text-gray-900 hover:bg-gray-100'
                      : 'text-gray-700 hover:bg-white hover:text-gray-900'
                }`}
              >
                {isDesign && <Palette className="h-3.5 w-3.5" aria-hidden="true" />}
                {tab.label}
                {tabDirty && (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden />
                    <span className="sr-only">(unsaved changes)</span>
                  </>
                )}
              </button>
              {index === 0 && (
                <span className="mx-1 h-5 w-px bg-gray-300 hidden sm:inline-block" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}

        {customPagesList.length > 0 && (
          <span className="mx-1 h-5 w-px bg-gray-300 hidden sm:inline-block" aria-hidden="true" />
        )}

        {customPagesList.map((customPage) => {
          const tabKey = customNavKey(customPage.id);
          const selected = activePage === tabKey;
          const pageDirty = isCustomPageDirty(customPage);
          return (
            <button
              key={customPage.id}
              type="button"
              onClick={() => selectPageTab(tabKey)}
              aria-current={selected ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${selected ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-700 hover:bg-white hover:text-gray-900'}`}
            >
              <span className="max-w-[11rem] truncate">{customPage.title || 'Untitled page'}</span>
              {customPage.status === 'draft' && (
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${selected ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}`}>
                  Draft
                </span>
              )}
              {pageDirty && (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden />
                  <span className="sr-only">(unsaved changes)</span>
                </>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleCreateCustomPage}
          data-testid="new-custom-page-button"
          className="ml-auto inline-flex items-center gap-1 rounded-md border border-dashed border-gray-400 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-gray-700 hover:border-gray-900 hover:text-gray-900"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New page
        </button>
      </div>

      <div className={isPreviewExpanded ? 'grid grid-cols-1 gap-6' : 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] lg:items-start'}>
      <form onSubmit={handleSubmit} className={isPreviewExpanded ? 'hidden' : 'rounded-lg border bg-white p-6 pb-20 space-y-6'}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {activeCustomPage ? activeCustomPage.title || 'Untitled page' : activeBuiltInTab.label}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {activeCustomPage
                ? `Custom page at /${activeCustomPage.slug} — compose blocks, format sections, and publish whenever you are ready.`
                : activeBuiltInTab.description}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => selectPreviewViewport('desktop')}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 lg:hidden"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              Full preview
            </button>
            <a
              href={activeCustomPage?.status === 'draft' ? `${previewHref}?cmsPreview=1` : previewHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              {activeCustomPage?.status === 'draft' ? 'Preview draft ↗' : 'View live ↗'}
            </a>
          </div>
        </div>

        {message && (
          <div className="rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{message}</div>
        )}

        {activePage === 'identity' && (
          <div id={cmsSectionElementId('identity', 'branding')}>
            <SiteAppearancePanel
              theme={content.identity.theme}
              savedTheme={saved?.identity.theme ?? content.identity.theme}
              onChange={(theme) => setContent({ ...content, identity: { ...content.identity, theme } })}
              announcement={content.identity.announcement}
              onAnnouncementChange={(announcement) => setContent({
                ...content,
                identity: { ...content.identity, announcement },
              })}
              footerBanner={content.identity.footerBanner}
              onFooterBannerChange={(footerBanner) => setContent({
                ...content,
                identity: { ...content.identity, footerBanner },
              })}
              footerContent={content.identity.footer}
              onFooterContentChange={(footer) => setContent({
                ...content,
                identity: { ...content.identity, footer },
              })}
              activeTab={designTab}
              onTabChange={setDesignTab}
              artworkChoices={artworkOptions
                .filter((artwork) => artwork.image && artwork.image !== PRODUCT_IMAGE_FALLBACK)
                .map((artwork) => ({ url: artwork.image, label: artwork.title }))}
              identitySlot={(
                <div className="space-y-4">
                  <EditorSection title="Studio identity" defaultOpen>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <TextField label="Site name" value={content.identity.siteName} onChange={(value) => setContent({ ...content, identity: { ...content.identity, siteName: value } })} help="Used in page titles, footer, and metadata." />
                      <TextField label="Header name" value={content.identity.headerName} onChange={(value) => setContent({ ...content, identity: { ...content.identity, headerName: value } })} help="Optional shorter name for the navigation bar. Leave blank to use the full site name." />
                      <TextField label="Copyright name" value={content.identity.copyrightName} onChange={(value) => setContent({ ...content, identity: { ...content.identity, copyrightName: value } })} />
                      <TextField
                        label="Tagline"
                        value={content.identity.tagline}
                        onChange={(value) => setContent({ ...content, identity: { ...content.identity, tagline: value } })}
                        help="Shown in the footer, optional header masthead, and search previews."
                      />
                      <div className="md:col-span-2">
                        <TextField label="Footer note" value={content.identity.footerTagline} onChange={(value) => setContent({ ...content, identity: { ...content.identity, footerTagline: value } })} />
                      </div>
                      <div className="md:col-span-2 space-y-3">
                        <MediaImageField
                          label="Logo (optional)"
                          value={content.identity.logoImage}
                          onChange={(value) => setContent({ ...content, identity: { ...content.identity, logoImage: value } })}
                          help="Upload a signature, icon emblem, or wordmark. A transparent PNG or WebP works best."
                        />
                        {content.identity.logoImage.trim() && (
                          <SelectField
                            label="Logo display in header"
                            value={content.identity.logoDisplay ?? 'logo-only'}
                            onChange={(value) => setContent({
                              ...content,
                              identity: {
                                ...content.identity,
                                logoDisplay: value as 'logo-only' | 'logo-with-name',
                              },
                            })}
                            options={[
                              { value: 'logo-only', label: 'Logo only (replaces text name)' },
                              { value: 'logo-with-name', label: 'Logo emblem + site name together' },
                            ]}
                          />
                        )}
                      </div>
                    </div>
                  </EditorSection>
                  <EditorSection title="Navigation & footer links" id={cmsSectionElementId('identity', 'navigation')}>
                    <p className="text-sm text-gray-600">Reorder built-in and custom pages, rename links, and choose where each appears. Create new custom pages with the “+ New page” button above.</p>
                    <OrderedListEditor
                      items={syncNavigationWithCustomPages(content.identity.navigation, customPagesList)}
                      visibleLabel="Show in header"
                      labelFor={(item) => {
                        const customId = customPageIdFromNavKey(item.key);
                        if (!customId) return NAV_PAGE_LABELS[item.key] || item.key;
                        const found = customPagesList.find((p) => p.id === customId);
                        return found
                          ? `${found.title} (/${found.slug}${found.status === 'draft' ? ' · draft' : ''})`
                          : item.label;
                      }}
                      onChange={(navigation: NavItem[]) => setContent({ ...content, identity: { ...content.identity, navigation } })}
                      extra={(item, index) => (
                        <CheckboxField
                          label="Show in footer"
                          checked={item.showInFooter}
                          onChange={(showInFooter) => setContent({
                            ...content,
                            identity: {
                              ...content.identity,
                              navigation: content.identity.navigation.map((current, currentIndex) => currentIndex === index ? { ...current, showInFooter } : current),
                            },
                          })}
                        />
                      )}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-600">
                      <span>Footer layout, headings, colors &amp; contact form live in Header &amp; Footer.</span>
                      <button
                        type="button"
                        onClick={() => selectPageTab('identity', 'footer')}
                        className="font-medium text-primary hover:underline"
                      >
                        Open Footer settings →
                      </button>
                    </div>
                  </EditorSection>
                  <EditorSection title="Legal pages" id={cmsSectionElementId('identity', 'legal')}>
                    <p className="text-sm text-gray-600">Privacy, terms, and shipping/returns/refunds pages linked from your footer. Saved together with Site Design changes.</p>
                    <LegalPagesEditor
                      values={legalPages}
                      loading={legalLoading}
                      error={legalLoadError}
                      onChange={(key, html) => setLegalPages((prev) => ({ ...prev, [key]: html }))}
                    />
                  </EditorSection>
                </div>
              )}
            />
          </div>
        )}

        {activePage === 'home' && (
          <div className="space-y-4">
            <EditorSection title="Homepage sections & order" defaultOpen>
              <p className="text-sm text-gray-600">Turn built-in sections on or off and place any section or custom color block in any order.</p>
              <div className="space-y-2.5">
                {(() => {
                  const blocks = content.home.blocks ?? [];
                  const blocksById = new Map(blocks.map((block) => [block.id, block]));
                  const orderedItems: HomeOrderItem[] = normalizeHomeSectionOrder(
                    content.home.sectionOrder,
                    blocks.map((block) => block.id),
                  );
                  return orderedItems.map((orderKey, index) => {
                    if (isHomeBlockOrderKey(orderKey)) {
                      const blockId = homeBlockIdFromOrderKey(orderKey);
                      const block = blockId ? blocksById.get(blockId) : undefined;
                      if (!block) return null;
                      const label = customBlockSummary(block);
                      return (
                        <div key={orderKey} className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50/50 px-3 py-2.5">
                          <div className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-gray-900">
                            <span className="shrink-0 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-700">
                              Block
                            </span>
                            <span className="truncate">{label}</span>
                          </div>
                          <div className="flex gap-2">
                            <ReorderButtons
                              name={label}
                              index={index}
                              count={orderedItems.length}
                              onMove={(direction) => setContent({
                                ...content,
                                home: {
                                  ...content.home,
                                  layoutTemplate: 'classic',
                                  sectionOrder: reorder(orderedItems, index, direction),
                                },
                              })}
                            />
                          </div>
                        </div>
                      );
                    }

                    const visible = homeSectionIsVisible(content.home, orderKey);
                    const setVisible = (checked: boolean) => {
                      if (orderKey === 'hero') {
                        setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, showSection: checked } } });
                      } else if (orderKey === 'featured') {
                        setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, showSection: checked } } });
                      } else if (orderKey === 'about') {
                        setContent({ ...content, home: { ...content.home, about: { ...content.home.about, showSection: checked } } });
                      } else if (orderKey === 'blog') {
                        setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, showSection: checked } } });
                      } else {
                        setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, showSection: checked } } });
                      }
                    };
                    return (
                      <div key={orderKey} className="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-3 py-2.5">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium text-gray-900">
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={(event) => setVisible(event.target.checked)}
                            className="h-4 w-4 rounded border-gray-300"
                          />
                          <span className={visible ? 'text-gray-900' : 'text-gray-500'}>{HOME_SECTION_LABELS[orderKey]}</span>
                          {!visible && (
                            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-500">Hidden</span>
                          )}
                        </label>
                        <div className="flex gap-2">
                          <ReorderButtons
                            name={HOME_SECTION_LABELS[orderKey]}
                            index={index}
                            count={orderedItems.length}
                            onMove={(direction) => setContent({
                              ...content,
                              home: {
                                ...content.home,
                                layoutTemplate: 'classic',
                                sectionOrder: reorder(orderedItems, index, direction),
                              },
                            })}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </EditorSection>
            <EditorSection title="Custom sections & color blocks" defaultOpen={(content.home.blocks ?? []).length > 0}>
              <CustomBlocksBuilder
                blocks={content.home.blocks ?? []}
                heading="Custom homepage blocks"
                description="Add color-blocked photo galleries, scrolling marquees, story cards, scalloped dividers, or live grids. Reorder them anywhere on the page above."
                emptyMessage="No custom homepage blocks yet — pick any block below to compose your homepage."
                contextTitle="Home"
                showReorder={false}
                onChange={(updater) => setContent((prev) => {
                  if (!prev) return prev;
                  const nextBlocks = updater(prev.home.blocks ?? []);
                  return {
                    ...prev,
                    home: {
                      ...prev.home,
                      blocks: nextBlocks,
                      sectionOrder: normalizeHomeSectionOrder(
                        prev.home.sectionOrder,
                        nextBlocks.map((block) => block.id),
                      ),
                    },
                  };
                })}
                onBlockAdded={(created) => setContent((prev) => {
                  if (!prev) return prev;
                  const blockKey = homeBlockOrderKey(created.id);
                  const currentOrder = prev.home.sectionOrder.includes(blockKey)
                    ? prev.home.sectionOrder
                    : [...prev.home.sectionOrder, blockKey];
                  return {
                    ...prev,
                    home: {
                      ...prev.home,
                      sectionOrder: currentOrder,
                    },
                  };
                })}
                onBlockRemoved={(removed) => setContent((prev) => {
                  if (!prev) return prev;
                  const blockKey = homeBlockOrderKey(removed.id);
                  return {
                    ...prev,
                    home: {
                      ...prev.home,
                      sectionOrder: prev.home.sectionOrder.filter((entry) => entry !== blockKey),
                    },
                  };
                })}
              />
            </EditorSection>
            <EditorSection title="Page background override" defaultOpen={Boolean(content.home.canvasColor?.trim())}>
              <OptionalColorField
                label="Home page background override (optional)"
                value={content.home.canvasColor ?? ''}
                onChange={(canvasColor) => setContent({ ...content, home: { ...content.home, canvasColor } })}
                help="Overrides the site canvas for the Home page only. Leave empty to inherit from Site Design."
              />
            </EditorSection>
            <EditorSection title="Hero & welcome banner" defaultOpen id={cmsSectionElementId('home', 'hero')}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SelectField
                  label="Hero surface"
                  value={content.home.hero.surface}
                  onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, surface: value as typeof content.home.hero.surface } } })}
                  options={[
                    { value: 'tinted', label: 'Soft tinted band' },
                    { value: 'canvas', label: 'Seamless page canvas' },
                    { value: 'brand', label: 'Bold brand color block' },
                    { value: 'photo-strip', label: '4-photo artwork showcase strip' },
                  ]}
                  help="Photo strip displays up to 4 works edge-to-edge above your headline."
                />
                <SelectField
                  label="Text alignment"
                  value={content.home.hero.align}
                  onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, align: value as typeof content.home.hero.align } } })}
                  options={[
                    { value: 'center', label: 'Centered' },
                    { value: 'left', label: 'Left-aligned' },
                  ]}
                />
                {content.home.hero.surface !== 'photo-strip' && (
                  <SelectField
                    label="Banner size"
                    value={content.home.hero.height}
                    onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, height: value as typeof content.home.hero.height } } })}
                    options={[
                      { value: 'compact', label: 'Compact — artwork appears sooner' },
                      { value: 'full', label: 'Tall — full screen banner' },
                    ]}
                  />
                )}
                {content.home.hero.surface !== 'photo-strip' && content.home.hero.imagePlacement === 'background' && content.home.hero.portraitImage.trim() && (
                  <SelectField
                    label="Photo focus"
                    value={content.home.hero.imageFocus ?? 'upper'}
                    onChange={(value) => setContent({
                      ...content,
                      home: { ...content.home, hero: { ...content.home.hero, imageFocus: value as typeof content.home.hero.imageFocus } },
                    })}
                    options={[
                      { value: 'top', label: 'Top of photo' },
                      { value: 'upper', label: 'Upper (portraits)' },
                      { value: 'center', label: 'Center' },
                      { value: 'bottom', label: 'Bottom of photo' },
                    ]}
                    help="Shifts which part of your background photo stays centered behind the headline."
                  />
                )}
                {content.home.hero.surface === 'photo-strip' && (
                  <>
                    <div className="md:col-span-2">
                      <GalleryField
                        label="Strip photos (optional)"
                        value={content.home.hero.stripImages ?? []}
                        onChange={(stripImages) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, stripImages } } })}
                        help="Upload up to 4 photos to feature in the edge-to-edge hero strip. Leave empty to pull from your featured works automatically."
                      />
                    </div>
                    <OptionalColorField
                      label="Strip divider gap color (optional)"
                      value={content.home.hero.stripGapColor ?? ''}
                      onChange={(stripGapColor) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, stripGapColor } } })}
                      placeholder="Match page background"
                    />
                    <div className="md:col-span-2">
                      <PhotoStyleFields
                        imageShape={content.home.hero.imageShape ?? 'inherit'}
                        photoFrame={content.home.hero.photoFrame ?? 'inherit'}
                        inheritLabel="Edge-to-edge (default)"
                        onShapeChange={(imageShape) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, imageShape } } })}
                        onFrameChange={(photoFrame) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, photoFrame } } })}
                      />
                    </div>
                  </>
                )}
                {content.home.hero.surface !== 'photo-strip' && (
                  <>
                    <div className="md:col-span-2">
                      <HeroImagePlacementPicker
                        value={content.home.hero.imagePlacement}
                        hasPhoto={Boolean(content.home.hero.portraitImage.trim())}
                        onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, imagePlacement: value as typeof content.home.hero.imagePlacement } } })}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <MediaImageField label="Your photo" value={content.home.hero.portraitImage} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, portraitImage: value } } })} help="Upload an image or pick from your library. Leave blank to hide." />
                    </div>
                    {content.home.hero.imagePlacement === 'inline' && content.home.hero.portraitImage.trim() && (
                      <div className="md:col-span-2">
                        <PhotoStyleFields
                          imageShape={content.home.hero.imageShape ?? 'inherit'}
                          photoFrame={content.home.hero.photoFrame ?? 'inherit'}
                          onShapeChange={(imageShape) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, imageShape } } })}
                          onFrameChange={(photoFrame) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, photoFrame } } })}
                        />
                      </div>
                    )}
                  </>
                )}
                <SelectField
                  label="Primary button"
                  value={content.home.hero.primaryCta}
                  onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, primaryCta: value as typeof content.home.hero.primaryCta } } })}
                  options={[
                    { value: 'shop', label: 'Shop' },
                    { value: 'portfolio', label: 'Portfolio' },
                    { value: 'contact', label: 'Contact' },
                  ]}
                  help="The filled button. Other buttons become outlines."
                />
                <CheckboxField
                  label="Show extra buttons below the main button"
                  checked={content.home.hero.showSecondaryCtas}
                  onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, showSecondaryCtas: value } } })}
                  help="Turn off to show only the main button."
                />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-gray-100 pt-4">
                <TextField label="Title line 1" value={content.home.hero.titleLine1} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, titleLine1: value } } })} />
                <TextField label="Title line 2 (optional)" value={content.home.hero.titleLine2} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, titleLine2: value } } })} />
                <div className="md:col-span-2"><TextAreaField label="Subtitle" value={content.home.hero.subtitle} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, subtitle: value } } })} /></div>
                {(content.home.hero.showSecondaryCtas || content.home.hero.primaryCta === 'shop') && (
                  <TextField label="Shop button" value={content.home.hero.ctaShop} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, ctaShop: value } } })} />
                )}
                {(content.home.hero.showSecondaryCtas || content.home.hero.primaryCta === 'portfolio') && (
                  <TextField label="Portfolio button" value={content.home.hero.ctaPortfolio} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, ctaPortfolio: value } } })} />
                )}
                {(content.home.hero.showSecondaryCtas || content.home.hero.primaryCta === 'contact') && (
                  <TextField label="Contact button" value={content.home.hero.ctaContact} onChange={(value) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, ctaContact: value } } })} />
                )}
                <OptionalColorField
                  label="Hero background color (optional)"
                  value={content.home.hero.backgroundColor ?? ''}
                  onChange={(backgroundColor) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, backgroundColor } } })}
                  placeholder="Inherit surface color"
                />
                <OptionalColorField
                  label="Hero text color (optional)"
                  value={content.home.hero.textColor ?? ''}
                  onChange={(textColor) => setContent({ ...content, home: { ...content.home, hero: { ...content.home.hero, textColor } } })}
                  placeholder="Auto contrast"
                />
              </div>
            </EditorSection>
            <EditorSection title="Featured works spotlight" id={cmsSectionElementId('home', 'featured')}>
              <CheckboxField label="Show this section" checked={content.home.featured.showSection} onChange={(value) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, showSection: value } } })} />
              {content.home.featured.showSection && (
                <>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <SelectField
                      label="Spotlight source"
                      value={content.home.featured.source}
                      onChange={(value) => {
                        const nextSource = value as typeof content.home.featured.source;
                        const currentCta = content.home.featured.cta.trim();
                        const nextCta =
                          nextSource === 'shop' && currentCta === 'View Full Portfolio →'
                            ? 'Browse Shop →'
                            : nextSource === 'portfolio' && currentCta === 'Browse Shop →'
                              ? 'View Full Portfolio →'
                              : content.home.featured.cta;
                        setContent({
                          ...content,
                          home: {
                            ...content.home,
                            featured: {
                              ...content.home.featured,
                              source: nextSource,
                              cta: nextCta,
                            },
                          },
                        });
                      }}
                      options={[
                        { value: 'portfolio', label: 'Portfolio artworks' },
                        { value: 'shop', label: 'Shop products (with prices & Add to Cart)' },
                      ]}
                    />
                    <SelectField
                      label="Grid columns"
                      value={content.home.featured.columns}
                      onChange={(value) => setContent({
                        ...content,
                        home: {
                          ...content.home,
                          featured: { ...content.home.featured, columns: value as typeof content.home.featured.columns },
                        },
                      })}
                      options={[
                        { value: '2', label: '2 columns' },
                        { value: '3', label: '3 columns' },
                        { value: '4', label: '4 columns' },
                      ]}
                    />
                  </div>
                  <SelectField
                    label="Which works to show"
                    value={content.home.featured.selectionMode}
                    onChange={(value) => setContent({
                      ...content,
                      home: {
                        ...content.home,
                        featured: { ...content.home.featured, selectionMode: value as typeof content.home.featured.selectionMode },
                      },
                    })}
                    options={
                      content.home.featured.source === 'shop'
                        ? [
                            { value: 'featured_flag', label: 'Shop items marked featured' },
                            { value: 'latest', label: 'Latest shop items' },
                          ]
                        : [
                            { value: 'featured_flag', label: 'Portfolio items marked featured' },
                            { value: 'latest', label: 'Latest portfolio items' },
                            { value: 'manual', label: 'Pick specific works' },
                          ]
                    }
                  />
                  <BoundedIntField
                    label="Number of works"
                    value={content.home.featured.limit}
                    min={1}
                    max={12}
                    onChange={(limit) => setContent({
                      ...content,
                      home: { ...content.home, featured: { ...content.home.featured, limit } },
                    })}
                    help="Between 1 and 12."
                  />
                  {content.home.featured.source !== 'shop' && content.home.featured.selectionMode === 'manual' && (
                    <div className="space-y-2">
                      <span className="block text-sm font-medium text-gray-700">Selected works (in order)</span>
                      {artworkOptions.length === 0 ? (
                        <p className="text-sm text-gray-500">Add portfolio items in the Content tab first.</p>
                      ) : (
                        artworkOptions.map((artwork) => {
                          const selected = content.home.featured.manualSlugs.includes(artwork.slug);
                          return (
                            <label key={artwork.slug} className="flex items-center gap-2 text-sm text-gray-700">
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={(event) => {
                                  const manualSlugs = event.target.checked
                                    ? [...content.home.featured.manualSlugs, artwork.slug]
                                    : content.home.featured.manualSlugs.filter((slug) => slug !== artwork.slug);
                                  setContent({
                                    ...content,
                                    home: { ...content.home, featured: { ...content.home.featured, manualSlugs } },
                                  });
                                }}
                              />
                              <span>{artwork.title}{artwork.featured ? ' (featured)' : ''}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  )}
                  <TextField label="Section title" value={content.home.featured.title} onChange={(value) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, title: value } } })} />
                  <TextAreaField label="Section description" value={content.home.featured.description} onChange={(value) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, description: value } } })} />
                  <TextField label="View-all link text" value={content.home.featured.cta} onChange={(value) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, cta: value } } })} />
                  <CheckboxField
                    label="Show artwork descriptions under thumbnails"
                    checked={content.home.featured.showDescriptions}
                    onChange={(value) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, showDescriptions: value } } })}
                  />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-gray-100 pt-3">
                    <SelectField
                      label="Photo crop"
                      value={content.home.featured.thumbAspect ?? 'inherit'}
                      onChange={(value) => setContent({
                        ...content,
                        home: { ...content.home, featured: { ...content.home.featured, thumbAspect: value as PhotoAspectOverride } },
                      })}
                      options={PHOTO_ASPECT_OVERRIDE_OPTIONS.map((opt) => (
                        opt.value === 'inherit'
                          ? { ...opt, label: content.home.featured.source === 'shop' ? 'Match Shop page' : 'Match Portfolio page' }
                          : opt
                      ))}
                    />
                    <SelectField
                      label="Photo fit"
                      value={content.home.featured.imageFit ?? 'inherit'}
                      onChange={(value) => setContent({
                        ...content,
                        home: { ...content.home, featured: { ...content.home.featured, imageFit: value as PhotoFitOverride } },
                      })}
                      options={PHOTO_FIT_OVERRIDE_OPTIONS.map((opt) => (
                        opt.value === 'inherit'
                          ? { ...opt, label: content.home.featured.source === 'shop' ? 'Match Shop page' : 'Match Portfolio page' }
                          : opt
                      ))}
                    />
                  </div>
                  <PhotoStyleFields
                    imageShape={content.home.featured.imageShape ?? 'inherit'}
                    photoFrame={content.home.featured.photoFrame ?? 'inherit'}
                    onShapeChange={(imageShape) => setContent({
                      ...content,
                      home: { ...content.home, featured: { ...content.home.featured, imageShape } },
                    })}
                    onFrameChange={(photoFrame) => setContent({
                      ...content,
                      home: { ...content.home, featured: { ...content.home.featured, photoFrame } },
                    })}
                    help="Overrides site-wide photo shape & border for just this spotlight section."
                  />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-gray-100 pt-3">
                    <OptionalColorField
                      label="Section background (optional)"
                      value={content.home.featured.backgroundColor ?? ''}
                      onChange={(backgroundColor) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, backgroundColor } } })}
                    />
                    <OptionalColorField
                      label="Section text color (optional)"
                      value={content.home.featured.textColor ?? ''}
                      onChange={(textColor) => setContent({ ...content, home: { ...content.home, featured: { ...content.home.featured, textColor } } })}
                      placeholder="Auto contrast"
                    />
                  </div>
                </>
              )}
            </EditorSection>
            <EditorSection title="About preview" id={cmsSectionElementId('home', 'about')}>
              <CheckboxField label="Show this section" checked={content.home.about.showSection} onChange={(value) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, showSection: value } } })} />
              {content.home.about.showSection && (
                <>
                  <TextField label="Section title" value={content.home.about.title} onChange={(value) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, title: value } } })} />
                  <TextAreaField
                    label="About text"
                    value={[content.home.about.paragraph1, content.home.about.paragraph2].filter((block) => block.trim()).join('\n\n')}
                    help="Write one or more paragraphs about yourself. Leave a blank line between paragraphs."
                    onChange={(value) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, paragraph1: value, paragraph2: '' } } })}
                  />
                  <TextField label="Call-to-action button" value={content.home.about.cta} onChange={(value) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, cta: value } } })} help="Leave blank to hide this button." />
                  <MediaImageField label="Studio image" value={content.home.about.studioImage} onChange={(value) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, studioImage: value } } })} help="Leave blank to hide the image." />
                  {content.home.about.studioImage.trim() && (
                    <PhotoStyleFields
                      imageShape={content.home.about.imageShape ?? 'inherit'}
                      photoFrame={content.home.about.photoFrame ?? 'inherit'}
                      onShapeChange={(imageShape) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, imageShape } } })}
                      onFrameChange={(photoFrame) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, photoFrame } } })}
                    />
                  )}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-gray-100 pt-3">
                    <OptionalColorField
                      label="Section background (optional)"
                      value={content.home.about.backgroundColor ?? ''}
                      onChange={(backgroundColor) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, backgroundColor } } })}
                    />
                    <OptionalColorField
                      label="Section text color (optional)"
                      value={content.home.about.textColor ?? ''}
                      onChange={(textColor) => setContent({ ...content, home: { ...content.home, about: { ...content.home.about, textColor } } })}
                      placeholder="Auto contrast"
                    />
                  </div>
                </>
              )}
            </EditorSection>
            <EditorSection title="Updates preview" id={cmsSectionElementId('home', 'blog')}>
              <CheckboxField label="Show this section" checked={content.home.blog.showSection} onChange={(value) => setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, showSection: value } } })} />
              {content.home.blog.showSection && (
                <>
                  <TextField label="Section title" value={content.home.blog.title} onChange={(value) => setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, title: value } } })} />
                  <TextAreaField label="Section description" value={content.home.blog.description} onChange={(value) => setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, description: value } } })} />
                  <TextField label="View-all link text" value={content.home.blog.cta} onChange={(value) => setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, cta: value } } })} />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-gray-100 pt-3">
                    <OptionalColorField
                      label="Section background (optional)"
                      value={content.home.blog.backgroundColor ?? ''}
                      onChange={(backgroundColor) => setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, backgroundColor } } })}
                    />
                    <OptionalColorField
                      label="Section text color (optional)"
                      value={content.home.blog.textColor ?? ''}
                      onChange={(textColor) => setContent({ ...content, home: { ...content.home, blog: { ...content.home.blog, textColor } } })}
                      placeholder="Auto contrast"
                    />
                  </div>
                </>
              )}
            </EditorSection>
            <EditorSection title="Newsletter" id={cmsSectionElementId('home', 'newsletter')}>
              <CheckboxField label="Show this section" checked={content.home.newsletter.showSection} onChange={(value) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, showSection: value } } })} />
              {content.home.newsletter.showSection && (
                <>
                  <TextField label="Section title" value={content.home.newsletter.title} onChange={(value) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, title: value } } })} />
                  <TextAreaField label="Section description" value={content.home.newsletter.description} onChange={(value) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, description: value } } })} />
                  <TextField label="Email placeholder" value={content.home.newsletter.placeholder} onChange={(value) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, placeholder: value } } })} />
                  <TextField label="Subscribe button" value={content.home.newsletter.buttonLabel} onChange={(value) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, buttonLabel: value } } })} />
                  <TextField label="Disclaimer" value={content.home.newsletter.disclaimer} onChange={(value) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, disclaimer: value } } })} />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-gray-100 pt-3">
                    <OptionalColorField
                      label="Section background (optional)"
                      value={content.home.newsletter.backgroundColor ?? ''}
                      onChange={(backgroundColor) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, backgroundColor } } })}
                    />
                    <OptionalColorField
                      label="Section text color (optional)"
                      value={content.home.newsletter.textColor ?? ''}
                      onChange={(textColor) => setContent({ ...content, home: { ...content.home, newsletter: { ...content.home.newsletter, textColor } } })}
                      placeholder="Auto contrast"
                    />
                  </div>
                </>
              )}
            </EditorSection>
          </div>
        )}

        {activePage === 'bio' && (
          <div className="space-y-4">
            <EditorSection title="Bio & artist statement" defaultOpen id={cmsSectionElementId('bio', 'hero')}>
              <TextField label="Page title" value={content.bio.hero.title} onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, title: value } } })} />
              <TextAreaField label="Intro bio" value={content.bio.hero.subtitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, subtitle: value } } })} help="Shown under the title on your public bio. Leave a blank line between paragraphs." />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SelectField
                  label="Header size"
                  value={content.bio.hero.height ?? 'compact'}
                  onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, height: value as typeof content.bio.hero.height } } })}
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'full', label: 'Spacious' },
                  ]}
                />
                <SelectField
                  label="Header alignment"
                  value={content.bio.hero.headerAlign ?? 'center'}
                  onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, headerAlign: value as typeof content.bio.hero.headerAlign } } })}
                  options={[
                    { value: 'center', label: 'Centered' },
                    { value: 'left', label: 'Left-aligned' },
                  ]}
                />
              </div>
              <OptionalColorField
                label="Page background override (optional)"
                value={content.bio.canvasColor ?? ''}
                onChange={(canvasColor) => setContent({ ...content, bio: { ...content.bio, canvasColor } })}
              />
              <MediaImageField label="Your photo" value={content.bio.hero.portraitImage} onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, portraitImage: value } } })} help="Leave blank for a clean text-first header." />
              {content.bio.hero.portraitImage.trim() && (
                <>
                  <TextField label="Photo description" value={content.bio.hero.portraitImageAlt} onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, portraitImageAlt: value } } })} help="Short alt text for accessibility. Leave blank for a generic label." />
                  <PhotoStyleFields
                    imageShape={content.bio.hero.imageShape ?? 'inherit'}
                    photoFrame={content.bio.hero.photoFrame ?? 'inherit'}
                    onShapeChange={(imageShape) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, imageShape } } })}
                    onFrameChange={(photoFrame) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, photoFrame } } })}
                  />
                </>
              )}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField label="Portfolio button" value={content.bio.hero.ctaPortfolio} onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, ctaPortfolio: value } } })} help="Leave blank to hide this button." />
                <TextField label="Contact button" value={content.bio.hero.ctaContact} onChange={(value) => setContent({ ...content, bio: { ...content.bio, hero: { ...content.bio.hero, ctaContact: value } } })} help="Leave blank to hide this button." />
              </div>
              {content.bio.showStatement && (
                <div id={cmsSectionElementId('bio', 'statement')} className="space-y-4 border-t border-gray-100 pt-4">
                  <TextField label="Artist statement heading (optional)" value={content.bio.statementTitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, statementTitle: value } })} help="Leave blank to flow straight into the text without a separate heading." />
                  <HtmlField label="Artist statement (formatted)" value={content.bio.artistStatementHtml} help="Formatted paragraphs about what you make and why. Use the alignment buttons to center headings or text. Stays hidden until you write something." onChange={(value) => setContent({ ...content, bio: { ...content.bio, artistStatementHtml: value } })} />
                </div>
              )}
            </EditorSection>
            <EditorSection title="Page sections & order" defaultOpen>
              <p className="text-sm text-gray-600">
                Turn off anything that does not fit your story and reorder what stays visible. Empty CV blocks never appear on the public page.
              </p>
              <div className="space-y-2.5">
                {content.bio.sectionOrder.map((sectionKey, index) => {
                  const visible = bioSectionIsVisible(content.bio, sectionKey);
                  const toggleSection = (checked: boolean) => {
                    if (sectionKey === 'statement') setContent({ ...content, bio: { ...content.bio, showStatement: checked } });
                    else if (sectionKey === 'background') setContent({ ...content, bio: { ...content.bio, showBackground: checked } });
                    else if (sectionKey === 'achievements') setContent({ ...content, bio: { ...content.bio, showAchievements: checked } });
                    else if (sectionKey === 'studio') setContent({ ...content, bio: { ...content.bio, showStudio: checked } });
                    else if (sectionKey === 'collections') setContent({ ...content, bio: { ...content.bio, showCollections: checked } });
                    else setContent({ ...content, bio: { ...content.bio, showCta: checked } });
                  };
                  return (
                    <div key={sectionKey} className="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-3 py-2.5">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium text-gray-900">
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={(event) => toggleSection(event.target.checked)}
                          className="h-4 w-4 rounded border-gray-300"
                        />
                        <span className={visible ? 'text-gray-900' : 'text-gray-500'}>{BIO_SECTION_LABELS[sectionKey]}</span>
                        {!visible && (
                          <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-500">Hidden</span>
                        )}
                      </label>
                      <div className="flex gap-2">
                        <ReorderButtons
                          name={BIO_SECTION_LABELS[sectionKey]}
                          index={index}
                          count={content.bio.sectionOrder.length}
                          onMove={(direction) => setContent({
                            ...content,
                            bio: { ...content.bio, sectionOrder: reorder(content.bio.sectionOrder, index, direction) },
                          })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </EditorSection>
            {content.bio.showStudio && (
              <EditorSection title="How you work" id={cmsSectionElementId('bio', 'studio')}>
                <TextField label="Section heading" value={content.bio.studioTitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, studioTitle: value } })} />
                <MediaImageField label="Studio image" value={content.bio.studioImage} onChange={(value) => setContent({ ...content, bio: { ...content.bio, studioImage: value } })} help="Optional. Leave blank to hide." />
                {content.bio.studioImage.trim() && (
                  <TextField label="Studio image description" value={content.bio.studioImageAlt} onChange={(value) => setContent({ ...content, bio: { ...content.bio, studioImageAlt: value } })} help="Short alt text for accessibility." />
                )}
                <HtmlField label="Process / studio notes" value={content.bio.studioPracticeHtml} onChange={(value) => setContent({ ...content, bio: { ...content.bio, studioPracticeHtml: value } })} />
              </EditorSection>
            )}
            {(content.bio.showBackground || content.bio.showAchievements) && (
              <EditorSection title="Optional CV blocks" id={cmsSectionElementId('bio', 'background')}>
                {content.bio.showBackground && (
                  <>
                    <TextField label="Path heading" value={content.bio.backgroundTitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, backgroundTitle: value } })} />
                    <HtmlField label="Your path" value={content.bio.backgroundHtml} help="Optional. School, self-taught route, or anything that frames your practice." onChange={(value) => setContent({ ...content, bio: { ...content.bio, backgroundHtml: value } })} />
                  </>
                )}
                {content.bio.showAchievements && (
                  <>
                    <TextField label="Recognition heading" value={content.bio.achievementsTitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, achievementsTitle: value } })} />
                    <HtmlField label="Shows & recognition" value={content.bio.achievementsHtml} help="Optional. Exhibitions, awards, or residencies." onChange={(value) => setContent({ ...content, bio: { ...content.bio, achievementsHtml: value } })} />
                  </>
                )}
              </EditorSection>
            )}
            {content.bio.showCollections && (
              <EditorSection title="Collections & press" id={cmsSectionElementId('bio', 'collections')}>
                <TextField label="Section heading" value={content.bio.collectionsTitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, collectionsTitle: value } })} />
                <HtmlField label="Collections & press" value={content.bio.collectionsHtml} help="Optional press mentions or public/private collections." onChange={(value) => setContent({ ...content, bio: { ...content.bio, collectionsHtml: value } })} />
              </EditorSection>
            )}
            {content.bio.showCta && (
              <EditorSection title="Closing call to action" id={cmsSectionElementId('bio', 'cta')}>
                <TextField label="Closing section title" value={content.bio.cta.title} onChange={(value) => setContent({ ...content, bio: { ...content.bio, cta: { ...content.bio.cta, title: value } } })} />
                <TextAreaField label="Closing section subtitle" value={content.bio.cta.subtitle} onChange={(value) => setContent({ ...content, bio: { ...content.bio, cta: { ...content.bio.cta, subtitle: value } } })} />
                <TextField label="Closing portfolio button" value={content.bio.cta.portfolioLabel} onChange={(value) => setContent({ ...content, bio: { ...content.bio, cta: { ...content.bio.cta, portfolioLabel: value } } })} help="Leave blank to hide." />
                <TextField label="Closing shop button" value={content.bio.cta.shopLabel} onChange={(value) => setContent({ ...content, bio: { ...content.bio, cta: { ...content.bio.cta, shopLabel: value } } })} help="Leave blank to hide." />
                <TextField label="Closing contact button" value={content.bio.cta.contactLabel} onChange={(value) => setContent({ ...content, bio: { ...content.bio, cta: { ...content.bio.cta, contactLabel: value } } })} help="Leave blank to hide." />
              </EditorSection>
            )}
          </div>
        )}

        {activePage === 'contact' && (
          <div className="space-y-4">
            <EditorSection title="Contact page intro" defaultOpen id={cmsSectionElementId('contact', 'header')}>
              <TextField label="Page title" value={content.contact.header.title} onChange={(value) => setContent({ ...content, contact: { ...content.contact, header: { ...content.contact.header, title: value } } })} />
              <TextAreaField label="Page subtitle" value={content.contact.header.subtitle} onChange={(value) => setContent({ ...content, contact: { ...content.contact, header: { ...content.contact.header, subtitle: value } } })} />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SelectField
                  label="Header size"
                  value={content.contact.header.height ?? 'compact'}
                  onChange={(value) => setContent({ ...content, contact: { ...content.contact, header: { ...content.contact.header, height: value as typeof content.contact.header.height } } })}
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'full', label: 'Spacious' },
                  ]}
                />
                <SelectField
                  label="Header alignment"
                  value={content.contact.header.align ?? 'center'}
                  onChange={(value) => setContent({ ...content, contact: { ...content.contact, header: { ...content.contact.header, align: value as typeof content.contact.header.align } } })}
                  options={[
                    { value: 'center', label: 'Centered' },
                    { value: 'left', label: 'Left-aligned' },
                  ]}
                />
              </div>
              <OptionalColorField
                label="Page background override (optional)"
                value={content.contact.canvasColor ?? ''}
                onChange={(canvasColor) => setContent({ ...content, contact: { ...content.contact, canvasColor } })}
              />
              <TextField label="Form heading" value={content.contact.form.title} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, title: value } } })} />
              <TextField label="Submit button" value={content.contact.form.submitLabel} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, submitLabel: value } } })} />
              <TextAreaField label="Success message" value={content.contact.form.successMessage} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, successMessage: value } } })} />
            </EditorSection>
            <EditorSection title="Form field labels & placeholders">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField label="Inquiry label" value={content.contact.form.inquiryLabel} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, inquiryLabel: value } } })} />
                <TextField label="Name label" value={content.contact.form.nameLabel} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, nameLabel: value } } })} />
                <TextField label="Email label" value={content.contact.form.emailLabel} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, emailLabel: value } } })} />
                <TextField label="Subject label" value={content.contact.form.subjectLabel} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, subjectLabel: value } } })} />
                <TextField label="Message label" value={content.contact.form.messageLabel} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, messageLabel: value } } })} />
                <TextField label="Name placeholder" value={content.contact.form.namePlaceholder} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, namePlaceholder: value } } })} />
                <TextField label="Email placeholder" value={content.contact.form.emailPlaceholder} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, emailPlaceholder: value } } })} />
                <TextField label="Subject placeholder" value={content.contact.form.subjectPlaceholder} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, subjectPlaceholder: value } } })} />
              </div>
              <TextAreaField label="Message placeholder" value={content.contact.form.messagePlaceholder} onChange={(value) => setContent({ ...content, contact: { ...content.contact, form: { ...content.contact.form, messagePlaceholder: value } } })} />
            </EditorSection>
            <EditorSection title="Inquiry types" id={cmsSectionElementId('contact', 'inquiry')}>
              <p className="text-sm text-gray-600">Reorder, rename, or hide inquiry categories shown in your contact form.</p>
              <OrderedListEditor
                items={content.contact.form.inquiryTypes}
                onChange={(inquiryTypes: ContactInquiryType[]) => setContent({
                  ...content,
                  contact: { ...content.contact, form: { ...content.contact.form, inquiryTypes } },
                })}
              />
            </EditorSection>
            <EditorSection title="Side panel" id={cmsSectionElementId('contact', 'sidebar')}>
              <TextField label="Side panel heading" value={content.contact.sidebar.connectTitle} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, connectTitle: value } } })} />
              <TextAreaField label="Side panel intro" value={content.contact.sidebar.connectText} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, connectText: value } } })} />
              <TextField label="Contact info heading" value={content.contact.sidebar.contactInfoTitle} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, contactInfoTitle: value } } })} />
              <TextField label="Location" value={content.contact.sidebar.location} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, location: value } } })} />
              <TextField label="Instagram handle" value={content.contact.sidebar.instagramHandle} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, instagramHandle: value } } })} />
              <TextField label="Response time heading" value={content.contact.sidebar.responseTimeTitle} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, responseTimeTitle: value } } })} />
              <HtmlField label="Response time block" value={content.contact.sidebar.responseTimeHtml} help="Collapses on phones." onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, responseTimeHtml: value } } })} />
              <TextField label="Commission heading" value={content.contact.sidebar.commissionTitle} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, commissionTitle: value } } })} />
              <HtmlField label="Commission info block" value={content.contact.sidebar.commissionHtml} onChange={(value) => setContent({ ...content, contact: { ...content.contact, sidebar: { ...content.contact.sidebar, commissionHtml: value } } })} />
              <MediaImageField label="Portrait image" value={content.contact.portraitImage} onChange={(value) => setContent({ ...content, contact: { ...content.contact, portraitImage: value } })} />
            </EditorSection>
          </div>
        )}

        {activePage === 'portfolio' && (
          <div className="space-y-4">
            <EditorSection title="Listing intro" defaultOpen id={cmsSectionElementId('portfolio', 'listing')}>
              <TextField label="Page title" value={content.portfolio.title} onChange={(value) => setContent({ ...content, portfolio: { ...content.portfolio, title: value } })} />
              <TextAreaField label="Page subtitle" value={content.portfolio.subtitle} onChange={(value) => setContent({ ...content, portfolio: { ...content.portfolio, subtitle: value } })} help="Optional line under the title. Leave blank for a quieter header." />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SelectField
                  label="Header size"
                  value={content.portfolio.hero.height}
                  onChange={(value) => setContent({ ...content, portfolio: { ...content.portfolio, hero: { ...content.portfolio.hero, height: value as typeof content.portfolio.hero.height } } })}
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'full', label: 'Spacious' },
                  ]}
                />
                <SelectField
                  label="Header alignment"
                  value={content.portfolio.layout.headerAlign}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, headerAlign: value as typeof content.portfolio.layout.headerAlign },
                    },
                  })}
                  options={[
                    { value: 'center', label: 'Centered' },
                    { value: 'left', label: 'Left-aligned' },
                  ]}
                />
              </div>
              <OptionalColorField
                label="Page background override (optional)"
                value={content.portfolio.canvasColor ?? ''}
                onChange={(canvasColor) => setContent({ ...content, portfolio: { ...content.portfolio, canvasColor } })}
              />
              <SelectField
                label="Artwork page layout"
                value={content.portfolio.artworkDetailLayout}
                onChange={(value) => setContent({ ...content, portfolio: { ...content.portfolio, artworkDetailLayout: value as typeof content.portfolio.artworkDetailLayout } })}
                options={[
                  { value: 'standard', label: 'Standard — gallery and details side by side' },
                  { value: 'gallery-focus', label: 'Gallery focus — full-width image above details' },
                ]}
              />
            </EditorSection>
            <EditorSection title="Grid & photos" defaultOpen>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <SelectField
                  label="Grid columns"
                  value={content.portfolio.layout.gridColumns}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, gridColumns: value as typeof content.portfolio.layout.gridColumns },
                    },
                  })}
                  options={[
                    { value: '2', label: '2 columns' },
                    { value: '3', label: '3 columns' },
                    { value: '4', label: '4 columns' },
                  ]}
                />
                <SelectField
                  label="Photo crop"
                  value={content.portfolio.layout.thumbAspect}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, thumbAspect: value as typeof content.portfolio.layout.thumbAspect },
                    },
                  })}
                  options={[
                    { value: 'square', label: 'Square (1:1)' },
                    { value: 'portrait', label: 'Portrait (4:5)' },
                    { value: 'landscape', label: 'Landscape (3:2)' },
                    { value: 'natural', label: 'Natural (no crop)' },
                  ]}
                />
                <SelectField
                  label="Photo fit"
                  value={content.portfolio.layout.imageFit}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, imageFit: value as typeof content.portfolio.layout.imageFit },
                    },
                  })}
                  options={[
                    { value: 'cover', label: 'Fill frame (may crop)' },
                    { value: 'contain', label: 'Show full artwork' },
                  ]}
                />
              </div>
              <PhotoStyleFields
                imageShape={content.portfolio.layout.imageShape ?? 'inherit'}
                photoFrame={content.portfolio.layout.photoFrame ?? 'inherit'}
                onShapeChange={(imageShape) => setContent({
                  ...content,
                  portfolio: { ...content.portfolio, layout: { ...content.portfolio.layout, imageShape } },
                })}
                onFrameChange={(photoFrame) => setContent({
                  ...content,
                  portfolio: { ...content.portfolio, layout: { ...content.portfolio.layout, photoFrame } },
                })}
                help="Overrides site-wide photo shape & border for just the Portfolio page."
              />
              <CheckboxField
                label="Masonry layout"
                checked={content.portfolio.layout.masonry}
                onChange={(value) => setContent({
                  ...content,
                  portfolio: {
                    ...content.portfolio,
                    layout: { ...content.portfolio.layout, masonry: value },
                  },
                })}
                help="Column flow with taller portrait frames."
              />
              <CheckboxField
                label="Show category filters"
                checked={content.portfolio.layout.showFilters}
                onChange={(value) => setContent({
                  ...content,
                  portfolio: {
                    ...content.portfolio,
                    layout: { ...content.portfolio.layout, showFilters: value },
                  },
                })}
                help="Filters appear once you define categories below."
              />
              <CheckboxField
                label="Also show artwork tags not listed below"
                checked={content.portfolio.layout.includeUnlistedCategories}
                onChange={(value) => setContent({
                  ...content,
                  portfolio: {
                    ...content.portfolio,
                    layout: { ...content.portfolio.layout, includeUnlistedCategories: value },
                  },
                })}
                help="Off by default so your filter list stays intentional."
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <CheckboxField
                  label="Show featured badge"
                  checked={content.portfolio.layout.showFeaturedBadge}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, showFeaturedBadge: value },
                    },
                  })}
                />
                <CheckboxField
                  label="Show not available badge"
                  checked={content.portfolio.layout.showSoldBadge}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, showSoldBadge: value },
                    },
                  })}
                />
                <CheckboxField
                  label="Show medium / size / year"
                  checked={content.portfolio.layout.showMeta}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, showMeta: value },
                    },
                  })}
                />
                <CheckboxField
                  label="Show price on cards"
                  checked={content.portfolio.layout.showPrice}
                  onChange={(value) => setContent({
                    ...content,
                    portfolio: {
                      ...content.portfolio,
                      layout: { ...content.portfolio.layout, showPrice: value },
                    },
                  })}
                  help="Off by default — keep prices on the shop if you prefer a quieter portfolio."
                />
              </div>
            </EditorSection>
            <div
              id={cmsSectionElementId('portfolio', 'sketchbooks')}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50/70 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">
                  Sketchbooks ({content.portfolio.sketchbooks.items.length})
                </p>
                <p className="text-xs text-gray-600">
                  Upload sketchbook covers, scanned pages, and shelf placement alongside your artworks in Portfolio.
                </p>
              </div>
              {onOpenStudioTab ? (
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('portfolio', { view: 'sketchbooks' })}
                  className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50"
                >
                  Manage sketchbooks →
                </button>
              ) : (
                <Link
                  href="/admin?tab=portfolio&view=sketchbooks"
                  className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50"
                >
                  Manage sketchbooks →
                </Link>
              )}
            </div>
            <EditorSection title="Categories" defaultOpen>
              <PortfolioCategoryEditor
                items={content.portfolio.categories}
                artworkTags={Array.from(new Set(artworkOptions.flatMap((artwork) => artwork.category)))}
                onChange={(categories) => setContent({
                  ...content,
                  portfolio: { ...content.portfolio, categories },
                })}
              />
            </EditorSection>
          </div>
        )}

        {activePage === 'shop' && (
          <div className="space-y-4">
            <EditorSection title="Header & filters" defaultOpen id={cmsSectionElementId('shop', 'listing')}>
              <TextField label="Page title" value={content.shop.title} onChange={(value) => setContent({ ...content, shop: { ...content.shop, title: value } })} />
              <TextAreaField label="Page subtitle" value={content.shop.subtitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, subtitle: value } })} />
              <OptionalColorField
                label="Page background override (optional)"
                value={content.shop.canvasColor ?? ''}
                onChange={(canvasColor) => setContent({ ...content, shop: { ...content.shop, canvasColor } })}
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SelectField
                  label="Header size"
                  value={content.shop.hero.height}
                  onChange={(value) => setContent({ ...content, shop: { ...content.shop, hero: { ...content.shop.hero, height: value as typeof content.shop.hero.height } } })}
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'full', label: 'Spacious' },
                  ]}
                />
                <SelectField
                  label="Header alignment"
                  value={content.shop.layout.headerAlign}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, headerAlign: value as typeof content.shop.layout.headerAlign } },
                  })}
                  options={[
                    { value: 'center', label: 'Centered' },
                    { value: 'left', label: 'Left-aligned' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <CheckboxField
                  label="Show shop filters"
                  checked={content.shop.layout.showFilters}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showFilters: value } },
                  })}
                />
                {content.shop.layout.showFilters && (
                  <SelectField
                    label="Filter layout"
                    value={content.shop.layout.filterStyle}
                    onChange={(value) => setContent({
                      ...content,
                      shop: { ...content.shop, layout: { ...content.shop.layout, filterStyle: value as typeof content.shop.layout.filterStyle } },
                    })}
                    options={[
                      { value: 'sidebar', label: 'Sidebar (categories, price, availability)' },
                      { value: 'pills', label: 'Category pills above grid (boutique feel)' },
                    ]}
                  />
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <CheckboxField
                  label="Show search bar"
                  checked={content.shop.layout.showSearch}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showSearch: value } },
                  })}
                  help="Turn off for a quieter boutique listing."
                />
                <CheckboxField
                  label="Show item count"
                  checked={content.shop.layout.showCount ?? true}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showCount: value } },
                  })}
                  help="Shows the total number of artworks above the grid."
                />
                <CheckboxField
                  label="Show sort dropdown"
                  checked={content.shop.layout.showSort}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showSort: value } },
                  })}
                  help="Lets visitors sort by price or newest."
                />
              </div>
              {content.shop.layout.showSearch && (
                <TextField label="Search placeholder" value={content.shop.searchPlaceholder} onChange={(value) => setContent({ ...content, shop: { ...content.shop, searchPlaceholder: value } })} />
              )}
            </EditorSection>

            <EditorSection title="Product grid & cards" defaultOpen>
              <p className="text-xs text-gray-600">
                Card framing (framed vs open on canvas), photo corners, button style, and hover motion are set in{' '}
                <button
                  type="button"
                  onClick={() => selectPageTab('identity', 'cards')}
                  className="font-medium text-primary hover:underline"
                >
                  Site Design → Photos &amp; Motion
                </button>
                .
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <SelectField
                  label="Grid columns"
                  value={content.shop.layout.gridColumns}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, gridColumns: value as typeof content.shop.layout.gridColumns } },
                  })}
                  options={[
                    { value: '2', label: '2 columns' },
                    { value: '3', label: '3 columns' },
                    { value: '4', label: '4 columns' },
                  ]}
                />
                <SelectField
                  label="Photo crop"
                  value={content.shop.layout.thumbAspect}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, thumbAspect: value as typeof content.shop.layout.thumbAspect } },
                  })}
                  options={[
                    { value: 'square', label: 'Square (1:1)' },
                    { value: 'portrait', label: 'Portrait (4:5)' },
                    { value: 'landscape', label: 'Landscape (3:2)' },
                    { value: 'natural', label: 'Natural (no crop)' },
                  ]}
                />
                <SelectField
                  label="Photo fit"
                  value={content.shop.layout.imageFit}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, imageFit: value as typeof content.shop.layout.imageFit } },
                  })}
                  options={[
                    { value: 'cover', label: 'Fill frame (may crop)' },
                    { value: 'contain', label: 'Show full artwork' },
                  ]}
                />
              </div>
              <PhotoStyleFields
                imageShape={content.shop.layout.imageShape ?? 'inherit'}
                photoFrame={content.shop.layout.photoFrame ?? 'inherit'}
                onShapeChange={(imageShape) => setContent({
                  ...content,
                  shop: { ...content.shop, layout: { ...content.shop.layout, imageShape } },
                })}
                onFrameChange={(photoFrame) => setContent({
                  ...content,
                  shop: { ...content.shop, layout: { ...content.shop.layout, photoFrame } },
                })}
                help="Overrides site-wide photo shape & border for just the Shop page."
              />
              <TextField
                label="Featured badge text"
                value={content.shop.layout.featuredBadgeLabel}
                onChange={(value) => setContent({
                  ...content,
                  shop: { ...content.shop, layout: { ...content.shop.layout, featuredBadgeLabel: value } },
                })}
                placeholder="Featured"
                help="Examples: Featured, New!, Studio pick. Leave blank to hide the badge."
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <CheckboxField
                  label="Show direct Add to Cart button"
                  checked={content.shop.layout.showAddToCart}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showAddToCart: value } },
                  })}
                  help="Lets collectors add right from the shop grid (or pick options if variants exist)."
                />
                {content.shop.layout.showAddToCart && (
                  <SelectField
                    label="Add to Cart placement"
                    value={content.shop.layout.addToCartStyle}
                    onChange={(value) => setContent({
                      ...content,
                      shop: { ...content.shop, layout: { ...content.shop.layout, addToCartStyle: value as typeof content.shop.layout.addToCartStyle } },
                    })}
                    options={[
                      { value: 'hover', label: 'Pill overlay on photo hover' },
                      { value: 'below', label: 'Full-width button below price' },
                    ]}
                  />
                )}
                <CheckboxField
                  label="Show Sold / Reserved badge"
                  checked={content.shop.layout.showSoldBadge}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showSoldBadge: value } },
                  })}
                  help="Marks unavailable pieces cleanly without showing In Stock labels."
                />
                <CheckboxField
                  label="Show In Stock / Low Stock pill"
                  checked={content.shop.layout.showStockBadge}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showStockBadge: value } },
                  })}
                />
                <CheckboxField
                  label="Show medium & dimensions"
                  checked={content.shop.layout.showCardMeta}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showCardMeta: value } },
                  })}
                />
                <CheckboxField
                  label="Show short description"
                  checked={content.shop.layout.showCardDescription}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showCardDescription: value } },
                  })}
                />
                <CheckboxField
                  label="Show Ask & Quick look links"
                  checked={content.shop.layout.showCardQuickActions}
                  onChange={(value) => setContent({
                    ...content,
                    shop: { ...content.shop, layout: { ...content.shop.layout, showCardQuickActions: value } },
                  })}
                />
              </div>
            </EditorSection>

            <EditorSection title="Product page & discovery">
              <SelectField
                label="Product page layout"
                value={content.shop.productDetailLayout}
                onChange={(value) => setContent({ ...content, shop: { ...content.shop, productDetailLayout: value as typeof content.shop.productDetailLayout } })}
                options={[
                  { value: 'standard', label: 'Standard — gallery and details side by side' },
                  { value: 'gallery-focus', label: 'Gallery focus — full-width image above details' },
                ]}
              />
              <CheckboxField label="Show recently viewed" checked={content.shop.showRecentlyViewed} onChange={(value) => setContent({ ...content, shop: { ...content.shop, showRecentlyViewed: value } })} />
              <CheckboxField label="Show recommendations" checked={content.shop.showRecommendations} onChange={(value) => setContent({ ...content, shop: { ...content.shop, showRecommendations: value } })} help="Shown to all visitors; guests see featured works." />
            </EditorSection>

            <EditorSection title="Purchase information" id={cmsSectionElementId('shop', 'purchase')}>
              <CheckboxField label="Show this section" checked={content.shop.showPurchaseInfo} onChange={(value) => setContent({ ...content, shop: { ...content.shop, showPurchaseInfo: value } })} />
              {content.shop.showPurchaseInfo && (
                <>
                  <TextField label="Section title" value={content.shop.purchaseInfo.title} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, title: value } } })} />
                  <TextField label="Authenticity heading" value={content.shop.purchaseInfo.authenticityTitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, authenticityTitle: value } } })} />
                  <TextAreaField label="Authenticity text" value={content.shop.purchaseInfo.authenticityText} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, authenticityText: value } } })} />
                  <TextField label="Shipping heading" value={content.shop.purchaseInfo.shippingTitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, shippingTitle: value } } })} />
                  <TextAreaField label="Shipping text" value={content.shop.purchaseInfo.shippingText} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, shippingText: value } } })} />
                  <TextField label="Commissions heading" value={content.shop.purchaseInfo.commissionsTitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, commissionsTitle: value } } })} />
                  <TextAreaField label="Commissions text" value={content.shop.purchaseInfo.commissionsText} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, commissionsText: value } } })} />
                  <TextField label="Contact button" value={content.shop.purchaseInfo.ctaLabel} onChange={(value) => setContent({ ...content, shop: { ...content.shop, purchaseInfo: { ...content.shop.purchaseInfo, ctaLabel: value } } })} help="Leave blank to hide." />
                </>
              )}
            </EditorSection>

            <EditorSection title="Checkout & confirmation" id={cmsSectionElementId('shop', 'checkout')}>
              <TextField label="Checkout page title" value={content.shop.checkoutPageTitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, checkoutPageTitle: value } })} />
              <TextField label="Checkout page subtitle" value={content.shop.checkoutPageSubtitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, checkoutPageSubtitle: value } })} />
              <TextField label="Step: Contact" value={content.shop.checkoutStepContact} onChange={(value) => setContent({ ...content, shop: { ...content.shop, checkoutStepContact: value } })} />
              <TextField label="Step: Shipping" value={content.shop.checkoutStepShipping} onChange={(value) => setContent({ ...content, shop: { ...content.shop, checkoutStepShipping: value } })} />
              <TextField label="Step: Review & pay" value={content.shop.checkoutStepReview} onChange={(value) => setContent({ ...content, shop: { ...content.shop, checkoutStepReview: value } })} />
              <TextAreaField label="Checkout trust copy" value={content.shop.checkoutTrustCopy} onChange={(value) => setContent({ ...content, shop: { ...content.shop, checkoutTrustCopy: value } })} help="Displayed below the pay button on checkout." />
              <TextField label="Success page title" value={content.shop.successTitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, successTitle: value } })} />
              <TextField label="Success page subtitle" value={content.shop.successSubtitle} onChange={(value) => setContent({ ...content, shop: { ...content.shop, successSubtitle: value } })} />
              <HtmlField label="What happens next" value={content.shop.successNextStepsHtml} onChange={(value) => setContent({ ...content, shop: { ...content.shop, successNextStepsHtml: value } })} help="Shown on the order confirmation page after checkout." />
            </EditorSection>
          </div>
        )}

        {activePage === 'blog' && (
          <div className="space-y-4" id={cmsSectionElementId('blog', 'listing')}>
            <p className="text-sm text-gray-600">
              Header and footer link text lives in{' '}
              <button
                type="button"
                onClick={() => selectPageTab('identity', 'navigation')}
                className="font-medium text-primary hover:underline"
              >
                Site Design → Identity &amp; Nav
              </button>
              . This page controls the Updates feed itself.
            </p>
            <EditorSection title="Feed header & layout" defaultOpen>
              <TextField label="Page title" value={content.blog.title} onChange={(value) => setContent({ ...content, blog: { ...content.blog, title: value } })} />
              <TextAreaField label="Page subtitle" value={content.blog.subtitle} onChange={(value) => setContent({ ...content, blog: { ...content.blog, subtitle: value } })} />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <SelectField
                  label="Header size"
                  value={content.blog.hero.height}
                  onChange={(value) => setContent({ ...content, blog: { ...content.blog, hero: { ...content.blog.hero, height: value as typeof content.blog.hero.height } } })}
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'full', label: 'Spacious' },
                  ]}
                />
                <SelectField
                  label="Header alignment"
                  value={content.blog.headerAlign ?? 'center'}
                  onChange={(value) => setContent({ ...content, blog: { ...content.blog, headerAlign: value as typeof content.blog.headerAlign } })}
                  options={[
                    { value: 'center', label: 'Centered' },
                    { value: 'left', label: 'Left-aligned' },
                  ]}
                />
                <SelectField
                  label="Feed layout"
                  value={content.blog.feedLayout}
                  onChange={(value) => setContent({ ...content, blog: { ...content.blog, feedLayout: value as typeof content.blog.feedLayout } })}
                  options={[
                    { value: 'timeline', label: 'Timeline (captions under media)' },
                    { value: 'grid', label: 'Grid (studio wall)' },
                  ]}
                />
              </div>
              <OptionalColorField
                label="Page background override (optional)"
                value={content.blog.canvasColor ?? ''}
                onChange={(canvasColor) => setContent({ ...content, blog: { ...content.blog, canvasColor } })}
              />
              <CheckboxField label="Show journal / studio filters" checked={content.blog.showFormatFilters} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showFormatFilters: value } })} />
              {content.blog.showFormatFilters && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <TextField label="Journal filter label" value={content.blog.journalLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, journalLabel: value } })} />
                  <TextField label="Studio filter label" value={content.blog.studioLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, studioLabel: value } })} />
                </div>
              )}
              <div className="grid grid-cols-1 gap-2 pt-1 md:grid-cols-3">
                <CheckboxField label="Show dates" checked={content.blog.showFeedDate} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showFeedDate: value } })} />
                <CheckboxField label="Show author" checked={content.blog.showFeedAuthor} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showFeedAuthor: value } })} />
                <CheckboxField label="Show tags" checked={content.blog.showFeedTags} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showFeedTags: value } })} />
              </div>
            </EditorSection>
            <EditorSection title="Collector-only section">
              <CheckboxField label="Show collector-only section" checked={content.blog.showPrivateSection} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showPrivateSection: value } })} help="Private updates appear only to signed-in emails you whitelist on the post." />
              {content.blog.showPrivateSection && (
                <>
                  <TextField label="Collector section title" value={content.blog.privateSectionTitle} onChange={(value) => setContent({ ...content, blog: { ...content.blog, privateSectionTitle: value } })} />
                  <TextAreaField label="Collector section description" value={content.blog.privateSectionSubtitle} onChange={(value) => setContent({ ...content, blog: { ...content.blog, privateSectionSubtitle: value } })} />
                  <TextField label="Sign-in button" value={content.blog.privateSignInLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, privateSignInLabel: value } })} />
                </>
              )}
            </EditorSection>
            <EditorSection title="Reactions, comments & labels">
              <CheckboxField label="Show comments on updates" checked={content.blog.showComments} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showComments: value } })} help="Signed-in visitors comment on the post page; hide or restore comments in Inbox." />
              <CheckboxField label="Show likes on updates" checked={content.blog.showLikes} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showLikes: value } })} help="Anyone can like without signing in." />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {content.blog.showComments && (
                  <TextField label="Comments section label" value={content.blog.commentsLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, commentsLabel: value } })} />
                )}
                {content.blog.showLikes && (
                  <TextField label="Like button label" value={content.blog.likeLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, likeLabel: value } })} />
                )}
                <TextField label="Quick look button" value={content.blog.quickLookLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, quickLookLabel: value } })} />
                <TextField label="Save update button" value={content.blog.saveUpdateLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, saveUpdateLabel: value } })} />
                <TextField label="Ask artist button" value={content.blog.askArtistLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, askArtistLabel: value } })} />
                <TextField label="Featured badge label" value={content.blog.featuredLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, featuredLabel: value } })} />
                <TextField label="Public tab label" value={content.blog.publicTabLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, publicTabLabel: value } })} />
                <TextField label="All filter label" value={content.blog.allFilterLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, allFilterLabel: value } })} />
              </div>
            </EditorSection>
            <EditorSection title="Subscriptions & email digests">
              <CheckboxField label="Show subscribe button" checked={content.blog.showSubscribe} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showSubscribe: value } })} />
              {content.blog.showSubscribe && (
                <TextField label="Subscribe button label" value={content.blog.subscribeLabel} onChange={(value) => setContent({ ...content, blog: { ...content.blog, subscribeLabel: value } })} />
              )}
              <CheckboxField label="Show RSS and Atom feeds" checked={content.blog.showRss} onChange={(value) => setContent({ ...content, blog: { ...content.blog, showRss: value } })} />
              <div className="space-y-3 border-t border-gray-100 pt-3">
                <SelectField
                  label="Auto-create private update when order enters processing"
                  value={content.blog.autoOrderProgressPost}
                  onChange={(value) => setContent({ ...content, blog: { ...content.blog, autoOrderProgressPost: value as typeof content.blog.autoOrderProgressPost } })}
                  options={[
                    { value: 'off', label: 'Off' },
                    { value: 'draft', label: 'Create as draft for review' },
                    { value: 'publish', label: 'Publish and notify collector' },
                  ]}
                />
                {content.blog.autoOrderProgressPost !== 'off' && (
                  <TextAreaField label="Order progress update template" value={content.blog.autoOrderProgressExcerpt} onChange={(value) => setContent({ ...content, blog: { ...content.blog, autoOrderProgressExcerpt: value } })} help="Use {{summary}} and {{orderNumber}} placeholders." />
                )}
              </div>
              <div className="space-y-3 border-t border-gray-100 pt-3">
                <CheckboxField label="Send public updates digest email" checked={content.blog.digestEnabled} onChange={(value) => setContent({ ...content, blog: { ...content.blog, digestEnabled: value } })} />
                {content.blog.digestEnabled && (
                  <>
                    <BoundedIntField
                      label="Digest interval (days)"
                      value={content.blog.digestIntervalDays}
                      min={1}
                      max={30}
                      onChange={(digestIntervalDays) => setContent({ ...content, blog: { ...content.blog, digestIntervalDays } })}
                      help="Between 1 and 30 days."
                    />
                    <TextField label="Digest email subject" value={content.blog.digestSubject} onChange={(value) => setContent({ ...content, blog: { ...content.blog, digestSubject: value } })} />
                    <TextAreaField label="Digest email intro" value={content.blog.digestIntro} onChange={(value) => setContent({ ...content, blog: { ...content.blog, digestIntro: value } })} />
                  </>
                )}
              </div>
              <div className="space-y-3 border-t border-gray-100 pt-3">
                <CheckboxField label="Send collector private-updates digest" checked={content.blog.collectorDigestEnabled} onChange={(value) => setContent({ ...content, blog: { ...content.blog, collectorDigestEnabled: value } })} />
                {content.blog.collectorDigestEnabled && (
                  <>
                    <TextField label="Collector digest subject" value={content.blog.collectorDigestSubject} onChange={(value) => setContent({ ...content, blog: { ...content.blog, collectorDigestSubject: value } })} />
                    <TextAreaField label="Collector digest intro" value={content.blog.collectorDigestIntro} onChange={(value) => setContent({ ...content, blog: { ...content.blog, collectorDigestIntro: value } })} />
                  </>
                )}
              </div>
            </EditorSection>
          </div>
        )}

        {activeCustomPage && (() => {
          const navEntry = content.identity.navigation.find((item) => item.key === customNavKey(activeCustomPage.id));
          return (
            <CustomPageEditor
              page={activeCustomPage}
              otherSlugs={customPagesList.filter((p) => p.id !== activeCustomPage.id).map((p) => p.slug)}
              inHeaderNav={Boolean(navEntry?.visible)}
              inFooterNav={Boolean(navEntry?.showInFooter)}
              onChange={(updater) => handleUpdateCustomPage(activeCustomPage.id, updater)}
              onToggleHeaderNav={(visible) => handleSetCustomPageNav(activeCustomPage.id, { visible })}
              onToggleFooterNav={(showInFooter) => handleSetCustomPageNav(activeCustomPage.id, { showInFooter })}
              onDuplicate={() => handleDuplicateCustomPage(activeCustomPage)}
              onDelete={() => handleDeleteCustomPage(activeCustomPage.id)}
            />
          );
        })()}

        <div className="sticky bottom-above-admin-nav md:bottom-0 -mx-6 -mb-6 flex flex-wrap items-center justify-end gap-3 rounded-b-lg border-t border-gray-200 bg-white/95 px-6 py-3 backdrop-blur">
          <p className="mr-auto text-xs text-gray-600" role="status">
            {isDirty
              ? `Unsaved changes on ${dirtyPages.map((page) => (page === 'customPages' ? 'Custom pages' : (PAGE_TABS.find((tab) => tab.key === page)?.label ?? page))).join(', ')}`
              : 'All changes published'}
          </p>
          {isDirty && saved && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (!window.confirm('Discard all unsaved page changes?')) return;
                setContent(saved);
                setLegalPages(savedLegalPages);
                const currentCustomId = customPageIdFromNavKey(activePage);
                if (currentCustomId && !saved.customPages.pages.some((p) => p.id === currentCustomId)) {
                  selectPageTab('identity');
                  setPreviewRoute('home');
                }
                setMessage('Unsaved changes discarded.');
                void clearPreview();
              }}
              className="shrink-0 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Discard changes
            </button>
          )}
          <button type="submit" disabled={saving || !isDirty} className="btn-primary shrink-0 whitespace-nowrap px-5 py-2 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <div
        className={
          isPreviewExpanded
            ? 'scroll-mt-24 rounded-lg border bg-white overflow-hidden shadow-sm'
            : 'scroll-mt-24 rounded-lg border bg-white overflow-hidden lg:sticky lg:top-28'
        }
        data-testid="live-preview-panel"
        data-preview-viewport={previewViewport}
      >
        <div className="border-b px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h3 className="text-sm font-semibold text-gray-900">Live preview</h3>
            <select
              aria-label="Preview page"
              value={previewRoute}
              onChange={(event) => {
                previewScrollRef.current = 0;
                setPreviewRoute(event.target.value as PreviewRouteKey);
              }}
              className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700"
            >
              {PREVIEW_ROUTES.map((route) => (
                <option key={route.page} value={route.page}>
                  {route.label}
                </option>
              ))}
              {customPagesList.length > 0 && (
                <optgroup label="Custom pages">
                  {customPagesList.map((customPage) => (
                    <option key={customPage.id} value={customNavKey(customPage.id)}>
                      {customPage.title} (/{customPage.slug}){customPage.status === 'draft' ? ' · draft' : ''}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {isPreviewExpanded && isDirty && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                Unsaved draft
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Preview size"
              className="inline-flex items-center rounded-md border border-gray-200 bg-gray-50 p-0.5"
            >
              {(
                [
                  { id: 'mobile', label: 'Mobile', Icon: Smartphone },
                  { id: 'tablet', label: 'Tablet', Icon: Tablet },
                  { id: 'desktop', label: 'Desktop', Icon: Monitor },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = previewOpen && previewViewport === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectPreviewViewport(id)}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            {isPreviewExpanded ? (
              <>
                {isDirty && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveChanges()}
                    className="btn-primary inline-flex min-h-8 items-center px-3 py-1.5 text-xs disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to editor
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen((open) => {
                    const next = !open;
                    if (next) setPreviewMounted(true);
                    return next;
                  });
                }}
                className="inline-flex min-h-8 items-center text-xs font-medium text-gray-700 hover:text-gray-900 px-1.5"
                aria-expanded={previewOpen}
              >
                {previewOpen ? 'Hide' : 'Show'}
              </button>
            )}
            {isDirty && (
              <a
                href={`${previewHref}?cmsPreview=1&preview=${previewToken}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-8 items-center text-xs font-medium text-primary hover:opacity-80 px-1"
              >
                Open draft ↗
              </a>
            )}
          </div>
        </div>
        {previewOpen && (
          <div
            className={
              previewViewport === 'tablet'
                ? 'flex justify-center bg-gray-100 p-4'
                : 'bg-white'
            }
          >
            {previewMounted ? (
              <iframe
                key={previewHref}
                ref={previewIframeRef}
                title={`Preview ${previewLabel}`}
                src={`${previewHref}?cmsPreview=1&preview=${previewToken}`}
                onLoad={() => {
                  const targetY = previewScrollRef.current;
                  if (targetY > 0) {
                    try {
                      previewIframeRef.current?.contentWindow?.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
                    } catch {
                      // Ignore cross-origin scroll restore errors.
                    }
                  }
                }}
                className={
                  previewViewport === 'tablet'
                    ? 'w-full max-w-[768px] h-[calc(100vh-14rem)] min-h-[560px] rounded-md border border-gray-200 bg-white shadow-sm'
                    : previewViewport === 'desktop'
                      ? 'w-full h-[calc(100vh-14rem)] min-h-[560px] bg-white'
                      : 'w-full h-[min(70vh,720px)] bg-white'
                }
              />
            ) : (
              <div
                className="flex h-[min(70vh,720px)] w-full items-center justify-center bg-gray-50 text-xs text-gray-500"
                aria-busy="true"
              >
                Loading live preview…
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
