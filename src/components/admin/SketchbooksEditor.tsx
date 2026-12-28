'use client';

import React, { useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import { BookOpen, Check, ExternalLink, Link2, Plus, Trash2 } from 'lucide-react';
import {
  DEFAULT_PORTFOLIO_PAGE,
  slugifySketchbookTitle,
  type PortfolioPageContent,
  type PortfolioSketchbooksConfig,
  type SketchbookBinding,
  type SketchbookDisplay,
  type SketchbookItem,
  type SketchbookPageFormat,
  type SketchbookPlacement,
  type SketchbookViewMode,
  type SiteContentByPage,
} from '@/lib/site-content-shared';
import { useUnsavedChangesGuard } from '@/components/admin/useUnsavedChangesGuard';
import {
  ReorderButtons,
  SelectField,
  TextField,
  reorder,
} from '@/components/admin/EditorFields';
import MediaImageField from '@/components/admin/MediaImageField';
import GalleryField from '@/components/admin/GalleryField';
import MediaThumb from '@/components/admin/MediaThumb';

type SketchbooksEditorProps = {
  value: PortfolioSketchbooksConfig;
  onChange: (next: PortfolioSketchbooksConfig) => void;
};

function createBlankSketchbook(existing: readonly SketchbookItem[]): SketchbookItem {
  const slug = slugifySketchbookTitle(
    '',
    existing.map((item) => item.slug),
  );
  return {
    id: `sb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    slug,
    title: '',
    subtitle: '',
    description: '',
    coverImage: '',
    backCoverImage: '',
    spineColor: '',
    binding: 'hardcover',
    pageFormat: 'single',
    defaultView: 'flipbook',
    pages: [],
  };
}

export default function SketchbooksEditor({ value, onChange }: SketchbooksEditorProps) {
  const [expandedId, setExpandedId] = useState<string | null>(() => value.items[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const items = value.items;

  function updateConfig(patch: Partial<PortfolioSketchbooksConfig>) {
    onChange({ ...value, ...patch });
  }

  function updateBook(bookId: string, updater: (book: SketchbookItem) => SketchbookItem) {
    updateConfig({
      items: items.map((book) => (book.id === bookId ? updater(book) : book)),
    });
  }

  function handleAddBook() {
    const nextBook = createBlankSketchbook(items);
    updateConfig({ items: [...items, nextBook] });
    setExpandedId(nextBook.id);
  }

  function handleRemoveBook(bookId: string) {
    const nextItems = items.filter((book) => book.id !== bookId);
    updateConfig({ items: nextItems });
    if (expandedId === bookId) {
      setExpandedId(nextItems[0]?.id ?? null);
    }
  }

  function handleTitleChange(book: SketchbookItem, nextTitle: string) {
    const otherSlugs = items.filter((entry) => entry.id !== book.id).map((entry) => entry.slug);
    const derivedSlug = slugifySketchbookTitle(nextTitle, otherSlugs);
    updateBook(book.id, (current) => ({
      ...current,
      title: nextTitle,
      slug: derivedSlug,
    }));
  }

  function handlePagesChange(book: SketchbookItem, nextUrls: string[]) {
    const existingCaptions = new Map(book.pages.map((page) => [page.image, page.caption]));
    const nextPages = nextUrls.map((url) => ({
      image: url,
      caption: existingCaptions.get(url) ?? '',
    }));
    updateBook(book.id, (current) => ({ ...current, pages: nextPages }));
  }

  function handleCaptionChange(bookId: string, pageIndex: number, caption: string) {
    updateBook(bookId, (current) => ({
      ...current,
      pages: current.pages.map((page, idx) => (idx === pageIndex ? { ...page, caption } : page)),
    }));
  }

  async function copyShareLink(book: SketchbookItem) {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/portfolio?sketchbook=${encodeURIComponent(book.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(book.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === book.id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable; fail silently.
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-600">
            Let visitors flip, scroll, and zoom through your physical sketchbooks right on your portfolio.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddBook}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-gray-900 bg-gray-900 px-3.5 text-sm font-medium text-white hover:bg-gray-800 transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add sketchbook
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50/70 p-6 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-gray-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-gray-900">No sketchbooks added yet</p>
          <p className="mt-1 text-xs text-gray-500 max-w-md mx-auto">
            Upload a cover and scanned pages (single pages or full double-page spreads). Visitors can flip through like a real book, scroll horizontally, or scan the contact sheet.
          </p>
        </div>
      ) : (
        <>
          {/* Compact Showcase Placement & Display Settings */}
          <div className="rounded-md border border-gray-200 bg-gray-50/70 p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <SelectField
                label="Where to show on Portfolio"
                value={value.placement}
                onChange={(next) => updateConfig({ placement: next as SketchbookPlacement })}
                options={[
                  { value: 'top', label: 'Above portfolio artworks' },
                  { value: 'bottom', label: 'Below portfolio artworks' },
                  { value: 'tab', label: 'Dedicated “Sketchbooks” filter tab' },
                ]}
              />
              <SelectField
                label="Showcase style"
                value={value.display}
                onChange={(next) => updateConfig({ display: next as SketchbookDisplay })}
                options={[
                  { value: 'shelf', label: '3D Book Shelf (click a book to open full screen)' },
                  { value: 'inline', label: 'Open Book Inline (flip directly on portfolio page)' },
                ]}
              />
              <TextField
                label="Section heading"
                value={value.heading}
                onChange={(next) => updateConfig({ heading: next })}
                placeholder="Sketchbooks"
              />
              <TextField
                label="Section note (optional)"
                value={value.subtitle}
                onChange={(next) => updateConfig({ subtitle: next })}
                placeholder="Process studies, travel notebooks, and daily drawings."
              />
            </div>
          </div>

          {/* Individual Sketchbooks */}
          <div className="space-y-3">
            {items.map((book, index) => {
              const isOpen = expandedId === book.id;
              const pageCount = book.pages.filter((p) => p.image.trim()).length;
              const thumbSrc = book.coverImage.trim() || book.pages[0]?.image.trim() || '';

              return (
                <div
                  key={book.id}
                  className="overflow-hidden rounded-md border border-gray-200 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50/80 px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : book.id)}
                      aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {thumbSrc ? (
                        <MediaThumb src={thumbSrc} sizes="40px" className="h-11 w-9 shrink-0 rounded border border-gray-200" />
                      ) : (
                        <span className="flex h-11 w-9 shrink-0 items-center justify-center rounded border border-gray-200 bg-white text-gray-400">
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {book.title.trim() || 'Untitled Sketchbook'}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {[
                            book.subtitle.trim(),
                            `${pageCount} ${book.pageFormat === 'spread' ? (pageCount === 1 ? 'spread' : 'spreads') : (pageCount === 1 ? 'page' : 'pages')}`,
                            book.binding,
                          ].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyShareLink(book)}
                        title={`/portfolio?sketchbook=${book.slug}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded border border-gray-300 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        {copiedId === book.id ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Link2 className="h-3.5 w-3.5" />}
                        {copiedId === book.id ? 'Copied' : 'Copy link'}
                      </button>
                      <ReorderButtons
                        name={book.title || `sketchbook ${index + 1}`}
                        index={index}
                        count={items.length}
                        onMove={(direction) => updateConfig({ items: reorder(items, index, direction) })}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveBook(book.id)}
                        aria-label={`Remove ${book.title || 'sketchbook'}`}
                        className="inline-flex min-h-9 items-center rounded border border-gray-300 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-4 border-t border-gray-200 p-4">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <TextField
                          label="Sketchbook title"
                          value={book.title}
                          onChange={(next) => handleTitleChange(book, next)}
                          placeholder="e.g. USA, Istanbul, Budapest, Vienna"
                        />
                        <TextField
                          label="Subtitle / Year"
                          value={book.subtitle}
                          onChange={(next) => updateBook(book.id, (current) => ({ ...current, subtitle: next }))}
                          placeholder="e.g. Sketchbook 2024 · Ink & Charcoal"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <MediaImageField
                          label="Front cover photo"
                          value={book.coverImage}
                          onChange={(next) => updateBook(book.id, (current) => ({ ...current, coverImage: next }))}
                          help="Shown on the 3D shelf and as the closed book cover."
                        />
                        <MediaImageField
                          label="Back cover photo (optional)"
                          value={book.backCoverImage}
                          onChange={(next) => updateBook(book.id, (current) => ({ ...current, backCoverImage: next }))}
                          help="Shown after the final spread."
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <SelectField
                          label="Binding style"
                          value={book.binding}
                          onChange={(next) => updateBook(book.id, (current) => ({ ...current, binding: next as SketchbookBinding }))}
                          options={[
                            { value: 'hardcover', label: 'Hardcover' },
                            { value: 'spiral', label: 'Spiral (wire-o)' },
                            { value: 'softcover', label: 'Softcover / Zine' },
                          ]}
                        />
                        <SelectField
                          label="Page scan format"
                          value={book.pageFormat}
                          onChange={(next) => updateBook(book.id, (current) => ({ ...current, pageFormat: next as SketchbookPageFormat }))}
                          options={[
                            { value: 'single', label: 'Single pages (2 per spread)' },
                            { value: 'spread', label: 'Double-page spreads' },
                          ]}
                        />
                        <SelectField
                          label="Default reader view"
                          value={book.defaultView}
                          onChange={(next) => updateBook(book.id, (current) => ({ ...current, defaultView: next as SketchbookViewMode }))}
                          options={[
                            { value: 'flipbook', label: '3D Flipbook' },
                            { value: 'strip', label: 'Horizontal Scroll' },
                            { value: 'grid', label: 'Contact Sheet Grid' },
                          ]}
                        />
                        <div className="text-sm font-medium text-gray-700">
                          <span className="block">Spine color (optional)</span>
                          <div className="mt-1 flex items-center gap-2">
                            <input
                              type="color"
                              aria-label="Spine color"
                              value={book.spineColor || '#1f2937'}
                              onChange={(event) => updateBook(book.id, (current) => ({ ...current, spineColor: event.target.value }))}
                              className="h-10 w-10 cursor-pointer rounded border border-gray-300 bg-white p-0.5"
                            />
                            <input
                              type="text"
                              value={book.spineColor}
                              onChange={(event) => updateBook(book.id, (current) => ({ ...current, spineColor: event.target.value }))}
                              placeholder="Auto"
                              className="h-10 min-w-0 flex-1 rounded-md border border-gray-300 px-2.5 text-sm font-normal text-gray-900"
                            />
                            {book.spineColor && (
                              <button
                                type="button"
                                onClick={() => updateBook(book.id, (current) => ({ ...current, spineColor: '' }))}
                                className="text-xs text-gray-500 hover:text-gray-800"
                              >
                                Auto
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <GalleryField
                        label="Sketchbook pages"
                        help="Drop multiple scans at once or choose from your Media Library. Use arrows to set exact page order."
                        value={book.pages.map((p) => p.image)}
                        onChange={(urls) => handlePagesChange(book, urls)}
                      />

                      {book.pages.length > 0 && (
                        <details className="rounded-md border border-gray-200 bg-gray-50/50 p-3">
                          <summary className="cursor-pointer text-xs font-medium text-gray-700">
                            Optional page notes / captions ({book.pages.filter((p) => p.caption.trim()).length} of {book.pages.length} annotated)
                          </summary>
                          <div className="mt-3 space-y-2">
                            {book.pages.map((page, pageIdx) => (
                              <div key={`${page.image}-${pageIdx}`} className="flex items-center gap-2.5">
                                <MediaThumb src={page.image} sizes="40px" className="h-10 w-10 shrink-0 rounded border border-gray-200" />
                                <span className="w-16 shrink-0 text-xs font-medium text-gray-500">
                                  {book.pageFormat === 'spread' ? `Spread ${pageIdx + 1}` : `Page ${pageIdx + 1}`}
                                </span>
                                <input
                                  type="text"
                                  value={page.caption}
                                  onChange={(event) => handleCaptionChange(book.id, pageIdx, event.target.value)}
                                  placeholder="Optional note, date, or location…"
                                  className="h-9 min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-2.5 text-xs text-gray-900"
                                />
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Self-contained Sketchbooks management workspace for Studio → Portfolio → Sketchbooks.
 * Reads and persists `portfolio.sketchbooks` directly through `/api/admin/site-content`
 * while preserving all other Portfolio page settings.
 */
const siteContentSwrFetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load portfolio sketchbooks');
  return res.json() as Promise<SiteContentByPage>;
};

export function AdminSketchbooksPanel() {
  const {
    data: siteContentData,
    error: swrError,
    isLoading: swrLoading,
    mutate: mutateSiteContent,
  } = useSWR<SiteContentByPage>('/api/admin/site-content', siteContentSwrFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10_000,
  });
  const initialPortfolio = siteContentData ? (siteContentData.portfolio ?? DEFAULT_PORTFOLIO_PAGE) : null;
  const [portfolio, setPortfolio] = useState<PortfolioPageContent | null>(initialPortfolio);
  const [savedJson, setSavedJson] = useState(() => (initialPortfolio ? JSON.stringify(initialPortfolio.sketchbooks) : ''));
  const hydratedRef = useRef(Boolean(initialPortfolio));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loading = swrLoading && !portfolio;

  useEffect(() => {
    if (siteContentData && !hydratedRef.current) {
      const nextPortfolio = siteContentData.portfolio ?? DEFAULT_PORTFOLIO_PAGE;
      setPortfolio(nextPortfolio);
      setSavedJson(JSON.stringify(nextPortfolio.sketchbooks));
      hydratedRef.current = true;
    } else if (swrError && !portfolio) {
      setError(swrError instanceof Error ? swrError.message : 'Could not load portfolio sketchbooks');
    }
  }, [siteContentData, swrError, portfolio]);

  const currentJson = portfolio ? JSON.stringify(portfolio.sketchbooks) : '';
  const hasChanges = Boolean(portfolio) && currentJson !== savedJson;
  useUnsavedChangesGuard(hasChanges);

  async function handleSave() {
    if (!portfolio || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/site-content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages: { portfolio } }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        pages?: { portfolio?: PortfolioPageContent };
      };
      if (!res.ok) {
        throw new Error(payload.error || 'Could not save sketchbooks');
      }
      const persisted = payload.pages?.portfolio ?? portfolio;
      setPortfolio(persisted);
      setSavedJson(JSON.stringify(persisted.sketchbooks));
      if (siteContentData) {
        void mutateSiteContent({ ...siteContentData, portfolio: persisted }, { revalidate: false });
      } else {
        void mutateSiteContent();
      }
      setNotice('Sketchbooks saved to your live portfolio.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save sketchbooks');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6" aria-busy="true">
        <div className="animate-pulse space-y-3">
          <div className="h-5 w-48 rounded bg-gray-200" />
          <div className="h-24 rounded bg-gray-100" />
        </div>
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error || 'Could not load sketchbooks.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/portfolio"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              View live portfolio
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            {hasChanges && (
              <span className="text-xs font-medium text-amber-700">Unsaved changes</span>
            )}
            {notice && !hasChanges && (
              <span className="text-xs font-medium text-green-700">{notice}</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !hasChanges}
            className="inline-flex min-h-10 items-center justify-center rounded-md bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save sketchbooks'}
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <SketchbooksEditor
          value={portfolio.sketchbooks}
          onChange={(next) => {
            setNotice(null);
            setPortfolio((prev) => (prev ? { ...prev, sketchbooks: next } : prev));
          }}
        />
      </div>
    </div>
  );
}
