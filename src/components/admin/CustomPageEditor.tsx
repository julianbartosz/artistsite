'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  LayoutGrid,
  Columns3,
  MessageSquareQuote,
  Megaphone,
  Plus,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Type,
} from 'lucide-react';
import {
  CheckboxField,
  EditorSection,
  HtmlField,
  OptionalColorField,
  PhotoStyleFields,
  ReorderButtons,
  SelectField,
  TextAreaField,
  TextField,
  reorder,
} from '@/components/admin/EditorFields';
import { IntegerField } from '@/components/admin/StudioFormFields';
import MediaImageField from '@/components/admin/MediaImageField';
import MediaThumb from '@/components/admin/MediaThumb';
import GalleryField from '@/components/admin/GalleryField';
import {
  PHOTO_ASPECT_OVERRIDE_OPTIONS,
  PHOTO_FRAME_OVERRIDE_OPTIONS,
  PHOTO_SHAPE_OVERRIDE_OPTIONS,
  createCustomPageBlock,
  isReservedCustomPageSlug,
  isValidCustomPageSlug,
  slugifyCustomPageSlug,
  type CustomBlockAlign,
  type CustomBlockSurface,
  type CustomBlockTextScale,
  type CustomBlockWidth,
  type CustomPageBlock,
  type CustomPageBlockType,
  type CustomPageContent,
  type CustomPageGalleryBlock,
  type PhotoAspectOverride,
  type PhotoFrameOverride,
  type PhotoShapeOverride,
} from '@/lib/site-content-shared';

type CustomPageEditorProps = {
  page: CustomPageContent;
  otherSlugs: string[];
  inHeaderNav: boolean;
  inFooterNav: boolean;
  onChange: (updater: (current: CustomPageContent) => CustomPageContent) => void;
  onToggleHeaderNav: (visible: boolean) => void;
  onToggleFooterNav: (visible: boolean) => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

const BLOCK_CATALOG: Array<{
  type: CustomPageBlockType;
  label: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'hero', label: 'Hero banner', description: 'Opening headline, photo, and buttons', Icon: Sparkles },
  { type: 'text', label: 'Rich text', description: 'Formatted writing, headings, and lists', Icon: Type },
  { type: 'split', label: 'Image + text', description: 'Side-by-side photo and story', Icon: SplitSquareHorizontal },
  { type: 'gallery', label: 'Photo gallery', description: 'Grid, masonry, or filmstrip photos', Icon: ImageIcon },
  { type: 'columns', label: 'Columns & cards', description: '2 or 3 cards for tiers, steps, or FAQs', Icon: Columns3 },
  { type: 'quote', label: 'Pull quote', description: 'Collector quote or press highlight', Icon: MessageSquareQuote },
  { type: 'cta', label: 'Call to action', description: 'Focused band with action buttons', Icon: Megaphone },
  { type: 'embed', label: 'Live module / divider', description: 'Shop, portfolio, signup, contact, or rule', Icon: LayoutGrid },
];

const BLOCK_LABELS: Record<CustomPageBlockType, string> = {
  hero: 'Hero banner',
  text: 'Rich text',
  split: 'Image + text',
  gallery: 'Photo gallery',
  columns: 'Columns & cards',
  quote: 'Pull quote',
  cta: 'Call to action',
  embed: 'Live module',
};

const EMBED_LABELS: Record<Extract<CustomPageBlock, { type: 'embed' }>['module'], string> = {
  'shop-grid': 'Shop grid',
  'portfolio-grid': 'Portfolio grid',
  newsletter: 'Newsletter signup',
  'contact-form': 'Contact form',
  marquee: 'Scrolling marquee',
  divider: 'Section divider',
};

export function customBlockSummary(block: CustomPageBlock): string {
  switch (block.type) {
    case 'hero':
      return block.heading.trim() || 'Hero banner';
    case 'text':
      return block.heading.trim() || 'Rich text';
    case 'split':
      return block.heading.trim() || 'Image + text';
    case 'gallery': {
      const count = block.images.length;
      const base = block.heading.trim() || 'Photo gallery';
      return `${base} (${count} photo${count === 1 ? '' : 's'})`;
    }
    case 'columns':
      return block.heading.trim() || `${block.items.length} card${block.items.length === 1 ? '' : 's'}`;
    case 'quote':
      return block.attribution.trim() || block.quote.trim().slice(0, 40) || 'Pull quote';
    case 'cta':
      return block.heading.trim() || 'Call to action';
    case 'embed': {
      if (block.module === 'marquee') {
        return block.marqueeText.trim() ? `Marquee · ${block.marqueeText.trim().slice(0, 36)}` : 'Scrolling marquee';
      }
      return `${EMBED_LABELS[block.module]}${block.heading.trim() ? ` · ${block.heading.trim()}` : ''}`;
    }
  }
}

function GalleryPhotosInspector({
  images,
  onChange,
}: {
  images: CustomPageGalleryBlock['images'];
  onChange: (next: CustomPageGalleryBlock['images']) => void;
}) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [bulkShape, setBulkShape] = useState<PhotoShapeOverride | ''>('');
  const [bulkFrame, setBulkFrame] = useState<PhotoFrameOverride | ''>('');
  const [bulkAspect, setBulkAspect] = useState<PhotoAspectOverride | ''>('');

  const activeSelection = selectedIndices.filter((idx) => idx >= 0 && idx < images.length);
  const allSelected = images.length > 0 && activeSelection.length === images.length;
  const overrideCount = images.filter(
    (img) => (img.shape && img.shape !== 'inherit')
      || (img.frame && img.frame !== 'inherit')
      || (img.aspect && img.aspect !== 'inherit'),
  ).length;

  function toggleSelection(idx: number) {
    setSelectedIndices((prev) => (prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]));
  }

  function applyBulkToSelected() {
    if (activeSelection.length === 0) return;
    if (!bulkShape && !bulkFrame && !bulkAspect) return;
    const targets = new Set(activeSelection);
    onChange(
      images.map((img, idx) => {
        if (!targets.has(idx)) return img;
        return {
          ...img,
          ...(bulkShape ? { shape: bulkShape } : {}),
          ...(bulkFrame ? { frame: bulkFrame } : {}),
          ...(bulkAspect ? { aspect: bulkAspect } : {}),
        };
      }),
    );
  }

  function resetAllOverrides() {
    onChange(images.map((img) => ({ ...img, shape: 'inherit', frame: 'inherit', aspect: 'inherit' })));
  }

  const shapeOptions = PHOTO_SHAPE_OVERRIDE_OPTIONS.map((opt) => (
    opt.value === 'inherit' ? { ...opt, label: 'Match gallery' } : opt
  ));
  const frameOptions = PHOTO_FRAME_OVERRIDE_OPTIONS.map((opt) => (
    opt.value === 'inherit' ? { ...opt, label: 'Match gallery' } : opt
  ));
  const aspectOptions = PHOTO_ASPECT_OVERRIDE_OPTIONS.map((opt) => (
    opt.value === 'inherit' ? { ...opt, label: 'Match gallery' } : opt
  ));

  return (
    <details className="rounded-md border border-gray-200 p-3">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-xs font-medium text-gray-700">
        <span>
          Individual photo styling, captions &amp; alt text ({images.length})
        </span>
        {overrideCount > 0 && (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
            {overrideCount} custom
          </span>
        )}
      </summary>
      <div className="mt-3 space-y-3">
        {images.length > 1 && (
          <div className="rounded-md border border-gray-200 bg-gray-50 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIndices(allSelected ? [] : images.map((_, idx) => idx))}
                  className="font-medium text-gray-700 underline-offset-2 hover:text-gray-900 hover:underline"
                >
                  {allSelected ? 'Clear selection' : 'Select all'}
                </button>
                <span className="text-gray-500">
                  {activeSelection.length > 0
                    ? `${activeSelection.length} selected`
                    : 'Select photos below to style them in bulk'}
                </span>
              </div>
              {overrideCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllOverrides}
                  className="text-gray-600 underline-offset-2 hover:text-gray-900 hover:underline"
                >
                  Reset all photo overrides
                </button>
              )}
            </div>
            {activeSelection.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 sm:items-end">
                <SelectField
                  label="Shape"
                  value={bulkShape}
                  onChange={(value) => setBulkShape(value as PhotoShapeOverride | '')}
                  options={[{ value: '', label: 'Keep current' }, ...shapeOptions]}
                />
                <SelectField
                  label="Border"
                  value={bulkFrame}
                  onChange={(value) => setBulkFrame(value as PhotoFrameOverride | '')}
                  options={[{ value: '', label: 'Keep current' }, ...frameOptions]}
                />
                <SelectField
                  label="Crop"
                  value={bulkAspect}
                  onChange={(value) => setBulkAspect(value as PhotoAspectOverride | '')}
                  options={[{ value: '', label: 'Keep current' }, ...aspectOptions]}
                />
                <button
                  type="button"
                  disabled={!bulkShape && !bulkFrame && !bulkAspect}
                  onClick={applyBulkToSelected}
                  className="h-10 rounded-md bg-gray-900 px-3 text-xs font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Apply to {activeSelection.length}
                </button>
              </div>
            )}
          </div>
        )}

        {images.map((img, imgIdx) => {
          const isSelected = activeSelection.includes(imgIdx);
          return (
            <div
              key={`${img.url}-${imgIdx}`}
              className={`rounded-md border p-2.5 space-y-2.5 ${isSelected ? 'border-gray-900 bg-gray-50/70' : 'border-gray-200 bg-white'}`}
            >
              <div className="flex items-start gap-3">
                {images.length > 1 && (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelection(imgIdx)}
                    aria-label={`Select photo ${imgIdx + 1} for bulk styling`}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300"
                  />
                )}
                <MediaThumb
                  src={img.url}
                  kind="image"
                  sizes="56px"
                  className="h-14 w-14 shrink-0 overflow-hidden rounded border border-gray-200"
                />
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                  <TextField
                    label={`Photo ${imgIdx + 1} caption`}
                    value={img.caption}
                    onChange={(caption) => onChange(
                      images.map((cur, idx) => (idx === imgIdx ? { ...cur, caption } : cur)),
                    )}
                    placeholder="Optional caption"
                  />
                  <TextField
                    label={`Photo ${imgIdx + 1} alt text`}
                    value={img.alt}
                    onChange={(alt) => onChange(
                      images.map((cur, idx) => (idx === imgIdx ? { ...cur, alt } : cur)),
                    )}
                    placeholder="Accessible description"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <SelectField
                  label="Shape"
                  value={img.shape ?? 'inherit'}
                  onChange={(value) => onChange(
                    images.map((cur, idx) => (idx === imgIdx ? { ...cur, shape: value as PhotoShapeOverride } : cur)),
                  )}
                  options={shapeOptions}
                />
                <SelectField
                  label="Border"
                  value={img.frame ?? 'inherit'}
                  onChange={(value) => onChange(
                    images.map((cur, idx) => (idx === imgIdx ? { ...cur, frame: value as PhotoFrameOverride } : cur)),
                  )}
                  options={frameOptions}
                />
                <SelectField
                  label="Crop"
                  value={img.aspect ?? 'inherit'}
                  onChange={(value) => onChange(
                    images.map((cur, idx) => (idx === imgIdx ? { ...cur, aspect: value as PhotoAspectOverride } : cur)),
                  )}
                  options={aspectOptions}
                />
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

function cloneBlockWithNewId(block: CustomPageBlock): CustomPageBlock {
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  if (block.type === 'columns') {
    return {
      ...block,
      id: `${block.type}-${suffix}`,
      items: block.items.map((item, idx) => ({ ...item, id: `col-${suffix}-${idx}` })),
    };
  }
  return { ...block, id: `${block.type}-${suffix}` };
}

function BlockStyleFields({
  block,
  onChange,
}: {
  block: CustomPageBlock;
  onChange: (
    patch: Partial<
      Pick<
        CustomPageBlock,
        'surface' | 'customBgColor' | 'customTextColor' | 'customHeadingColor' | 'width' | 'align' | 'textScale'
      >
    >,
  ) => void;
}) {
  const isMarquee = block.type === 'embed' && block.module === 'marquee';
  return (
    <div className="rounded-md border border-gray-200 bg-gray-50/70 p-3 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {isMarquee ? 'Banner colors' : 'Section layout, text & colors'}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          label="Background"
          value={block.surface}
          onChange={(surface) => onChange({ surface: surface as CustomBlockSurface })}
          options={[
            { value: 'canvas', label: 'Page canvas' },
            { value: 'tinted', label: 'Soft tint' },
            { value: 'elevated', label: 'Elevated card' },
            { value: 'brand', label: 'Primary brand' },
            { value: 'custom', label: 'Custom color' },
          ]}
        />
        {!isMarquee && (
          <>
            <SelectField
              label="Width"
              value={block.width}
              onChange={(width) => onChange({ width: width as CustomBlockWidth })}
              options={[
                { value: 'narrow', label: 'Narrow (reading)' },
                { value: 'standard', label: 'Standard' },
                { value: 'wide', label: 'Wide' },
                { value: 'full', label: 'Full bleed' },
              ]}
            />
            <SelectField
              label="Alignment"
              value={block.align}
              onChange={(align) => onChange({ align: align as CustomBlockAlign })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Centered' },
              ]}
            />
            <SelectField
              label="Text size"
              value={block.textScale ?? 'standard'}
              onChange={(textScale) => onChange({ textScale: textScale as CustomBlockTextScale })}
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'standard', label: 'Standard' },
                { value: 'large', label: 'Large display' },
              ]}
            />
          </>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {block.surface === 'custom' && (
          <OptionalColorField
            size="sm"
            label="Background color"
            value={block.customBgColor}
            fallback="#f5f0e8"
            placeholder="#f5f0e8"
            onChange={(customBgColor) => onChange({ customBgColor })}
          />
        )}
        <OptionalColorField
          size="sm"
          label="Text color (optional)"
          value={block.customTextColor ?? ''}
          fallback="#111827"
          placeholder="Auto contrast"
          onChange={(customTextColor) => onChange({ customTextColor })}
        />
        {!isMarquee && (
          <OptionalColorField
            size="sm"
            label="Heading color (optional)"
            value={block.customHeadingColor ?? ''}
            fallback="#111827"
            placeholder="Match text"
            onChange={(customHeadingColor) => onChange({ customHeadingColor })}
          />
        )}
      </div>
    </div>
  );
}

export default function CustomPageEditor({
  page,
  otherSlugs,
  inHeaderNav,
  inFooterNav,
  onChange,
  onToggleHeaderNav,
  onToggleFooterNav,
  onDuplicate,
  onDelete,
}: CustomPageEditorProps) {
  const [slugDraft, setSlugDraft] = useState(page.slug);
  const [slugTouched, setSlugTouched] = useState(false);

  // Sync draft when switching to a different custom page
  const [trackedPageId, setTrackedPageId] = useState(page.id);
  if (trackedPageId !== page.id) {
    setTrackedPageId(page.id);
    setSlugDraft(page.slug);
    setSlugTouched(false);
  }

  const normalizedDraft = slugifyCustomPageSlug(slugDraft);
  const otherSlugSet = new Set(otherSlugs.map((s) => s.toLowerCase()));
  const slugError = !normalizedDraft
    ? 'Enter a URL path using letters, numbers, or hyphens.'
    : isReservedCustomPageSlug(normalizedDraft)
      ? `"/${normalizedDraft}" is reserved by a built-in page. Choose another URL.`
      : otherSlugSet.has(normalizedDraft)
        ? `Another custom page already uses "/${normalizedDraft}".`
        : !isValidCustomPageSlug(normalizedDraft)
          ? 'Use lowercase letters, numbers, and hyphens only.'
          : null;

  function patchPage(
    patch: Partial<CustomPageContent> | ((current: CustomPageContent) => Partial<CustomPageContent>),
  ) {
    onChange((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
      updatedAt: new Date().toISOString(),
    }));
  }

  function handleTitleChange(title: string) {
    if (!slugTouched && (page.title === 'New page' || slugifyCustomPageSlug(page.title) === page.slug)) {
      const autoSlug = slugifyCustomPageSlug(title);
      if (autoSlug && isValidCustomPageSlug(autoSlug) && !otherSlugSet.has(autoSlug)) {
        setSlugDraft(autoSlug);
        patchPage({ title, slug: autoSlug });
        return;
      }
    }
    patchPage({ title });
  }

  function handleSlugInput(raw: string) {
    setSlugTouched(true);
    setSlugDraft(raw);
    const cleaned = slugifyCustomPageSlug(raw);
    if (cleaned && isValidCustomPageSlug(cleaned) && !otherSlugSet.has(cleaned)) {
      patchPage({ slug: cleaned });
    }
  }

  return (
    <div className="space-y-6" data-testid="custom-page-editor">
      {/* Page basics & publishing controls */}
      <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                page.status === 'published'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {page.status === 'published' ? 'Published' : 'Draft'}
            </span>
            <span className="text-xs font-mono text-gray-500">/{page.slug}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5" role="group" aria-label="Page visibility">
              <button
                type="button"
                onClick={() => patchPage({ status: 'draft' })}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  page.status === 'draft' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                Draft
              </button>
              <button
                type="button"
                onClick={() => patchPage({ status: 'published' })}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  page.status === 'published' ? 'bg-emerald-700 text-white' : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                Published
              </button>
            </div>

            <button
              type="button"
              onClick={onDuplicate}
              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${page.title}"? This removes the page and its navigation link.`)) {
                  onDelete();
                }
              }}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Page title"
            value={page.title}
            onChange={handleTitleChange}
            placeholder="e.g. Commissions, Exhibitions, FAQ"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700">URL path</label>
            <div className="mt-1 flex rounded-md shadow-sm">
              <span className="inline-flex items-center rounded-l-md border border-r-0 border-gray-300 bg-gray-100 px-3 text-sm text-gray-500 font-mono">
                /
              </span>
              <input
                type="text"
                value={slugDraft}
                onChange={(event) => handleSlugInput(event.target.value)}
                onBlur={() => {
                  if (normalizedDraft && !slugError) {
                    setSlugDraft(normalizedDraft);
                  } else {
                    setSlugDraft(page.slug);
                  }
                }}
                placeholder="commissions"
                className="block w-full rounded-r-md border border-gray-300 px-3 py-2 text-sm font-mono focus:border-gray-900 focus:outline-none"
              />
            </div>
            {slugError ? (
              <p className="mt-1 text-xs text-red-600">{slugError}</p>
            ) : (
              <p className="mt-1 text-xs text-gray-500">
                Visitors reach this page at <span className="font-mono">/{page.slug}</span> once published.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-gray-200 pt-3">
          <CheckboxField
            label="Show in header navigation"
            checked={inHeaderNav}
            onChange={onToggleHeaderNav}
          />
          <CheckboxField
            label="Show in footer links"
            checked={inFooterNav}
            onChange={onToggleFooterNav}
          />
        </div>
      </div>

      {/* Collapsible page header, canvas, and SEO settings */}
      <EditorSection title="Page header, canvas & SEO" defaultOpen={false}>
        <CheckboxField
          label="Show page title header at top"
          checked={page.showHeader}
          onChange={(showHeader) => patchPage({ showHeader })}
          help="Turn off if you start the page with a full-bleed Hero banner block."
        />
        {page.showHeader && (
          <>
            <TextAreaField
              label="Subtitle (optional)"
              value={page.subtitle}
              onChange={(subtitle) => patchPage({ subtitle })}
              rows={2}
              placeholder="A brief introduction shown beneath the page title."
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label="Header alignment"
                value={page.headerAlign}
                onChange={(headerAlign) => patchPage({ headerAlign: headerAlign as CustomPageContent['headerAlign'] })}
                options={[
                  { value: 'center', label: 'Centered' },
                  { value: 'left', label: 'Left aligned' },
                ]}
              />
              <SelectField
                label="Header background"
                value={page.headerSurface}
                onChange={(headerSurface) => patchPage({ headerSurface: headerSurface as CustomPageContent['headerSurface'] })}
                options={[
                  { value: 'canvas', label: 'Page canvas' },
                  { value: 'tinted', label: 'Soft tint' },
                  { value: 'brand', label: 'Primary brand color' },
                ]}
              />
            </div>
          </>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Default content width"
            value={page.contentWidth}
            onChange={(contentWidth) => patchPage({ contentWidth: contentWidth as CustomPageContent['contentWidth'] })}
            options={[
              { value: 'narrow', label: 'Narrow (editorial reading)' },
              { value: 'standard', label: 'Standard' },
              { value: 'wide', label: 'Wide (gallery showcase)' },
            ]}
          />
          <OptionalColorField
            label="Page background override (optional)"
            value={page.canvasColor}
            placeholder="Inherit site canvas"
            onChange={(canvasColor) => patchPage({ canvasColor })}
          />
        </div>

        <TextAreaField
          label="Search & social description (SEO)"
          value={page.seoDescription}
          onChange={(seoDescription) => patchPage({ seoDescription })}
          rows={2}
          placeholder="Short summary for search engines and link previews."
        />
      </EditorSection>

      {/* Block Composer */}
      <CustomBlocksBuilder
        key={page.id}
        blocks={page.blocks}
        onChange={(updater) => patchPage((current) => ({ blocks: updater(current.blocks) }))}
        contextTitle={page.title}
      />
    </div>
  );
}

export type CustomBlocksBuilderProps = {
  blocks: CustomPageBlock[];
  onChange: (updater: (current: CustomPageBlock[]) => CustomPageBlock[]) => void;
  heading?: string;
  description?: string;
  emptyMessage?: string;
  contextTitle?: string;
  showReorder?: boolean;
  onBlockAdded?: (block: CustomPageBlock) => void;
  onBlockRemoved?: (block: CustomPageBlock) => void;
};

export function CustomBlocksBuilder({
  blocks,
  onChange,
  heading = 'Page blocks',
  description = 'Stack, reorder, and color-block any mix of galleries, stories, marquees, and live modules.',
  emptyMessage = 'Your canvas is blank — pick a block below to start building.',
  contextTitle = 'Page',
  showReorder = true,
  onBlockAdded,
  onBlockRemoved,
}: CustomBlocksBuilderProps) {
  const [expandedBlockIds, setExpandedBlockIds] = useState<Record<string, boolean>>(() => (
    blocks[0] ? { [blocks[0].id]: true } : {}
  ));

  function updateBlock(index: number, nextBlock: CustomPageBlock) {
    onChange((current) =>
      current.map((block, currentIndex) => (currentIndex === index ? nextBlock : block)),
    );
  }

  function addBlock(type: CustomPageBlockType) {
    const created = createCustomPageBlock(type);
    onChange((current) => [...current, created]);
    onBlockAdded?.(created);
    setExpandedBlockIds((prev) => ({ ...prev, [created.id]: true }));
  }

  function duplicateBlock(index: number) {
    const source = blocks[index];
    if (!source) return;
    const copy = cloneBlockWithNewId(source);
    onChange((current) => {
      const next = [...current];
      next.splice(index + 1, 0, copy);
      return next;
    });
    onBlockAdded?.(copy);
    setExpandedBlockIds((prev) => ({ ...prev, [copy.id]: true }));
  }

  function removeBlock(index: number) {
    const target = blocks[index];
    onChange((current) => current.filter((_, currentIndex) => currentIndex !== index));
    if (target) onBlockRemoved?.(target);
  }

  function toggleBlock(id: string) {
    setExpandedBlockIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{heading}</h3>
            <p className="text-xs text-gray-500">{description}</p>
          </div>
          <span className="text-xs text-gray-500">
            {blocks.length} block{blocks.length === 1 ? '' : 's'}
          </span>
        </div>

        {blocks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50/50 p-6 text-center text-sm text-gray-600">
            {emptyMessage}
          </div>
        ) : (
          <div className="space-y-3">
            {blocks.map((block, index) => {
              const isOpen = Boolean(expandedBlockIds[block.id]);
              return (
                <div
                  key={block.id}
                  className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden"
                  data-testid={`custom-block-${block.type}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50/80 px-3.5 py-2.5 border-b border-gray-200">
                    <button
                      type="button"
                      onClick={() => toggleBlock(block.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      aria-expanded={isOpen}
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                      )}
                      <span className="shrink-0 rounded bg-gray-200/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-gray-700">
                        {BLOCK_LABELS[block.type]}
                      </span>
                      <span className="truncate text-sm font-medium text-gray-900">
                        {customBlockSummary(block)}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {showReorder && (
                        <ReorderButtons
                          name={customBlockSummary(block)}
                          index={index}
                          count={blocks.length}
                          onMove={(direction) => onChange((current) => reorder(current, index, direction))}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => duplicateBlock(index)}
                        title="Duplicate block"
                        aria-label={`Duplicate ${customBlockSummary(block)}`}
                        className="inline-flex min-h-9 items-center rounded border border-gray-300 bg-white px-2 text-xs text-gray-700 hover:bg-gray-50"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBlock(index)}
                        title="Remove block"
                        aria-label={`Remove ${customBlockSummary(block)}`}
                        className="inline-flex min-h-9 items-center rounded border border-red-200 bg-white px-2 text-xs text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="p-4 space-y-4">
                      {block.type === 'hero' && (
                        <>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Eyebrow (optional)"
                              value={block.eyebrow}
                              onChange={(eyebrow) => updateBlock(index, { ...block, eyebrow })}
                              placeholder="e.g. Now booking Fall 2026"
                            />
                            <TextField
                              label="Heading"
                              value={block.heading}
                              onChange={(heading) => updateBlock(index, { ...block, heading })}
                            />
                          </div>
                          <TextAreaField
                            label="Subtitle"
                            value={block.subtitle}
                            onChange={(subtitle) => updateBlock(index, { ...block, subtitle })}
                            rows={2}
                          />
                          <MediaImageField
                            label="Hero image (optional)"
                            value={block.image}
                            onChange={(image) => updateBlock(index, { ...block, image })}
                          />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <SelectField
                              label="Image layout"
                              value={block.imagePlacement}
                              onChange={(imagePlacement) => updateBlock(index, { ...block, imagePlacement: imagePlacement as typeof block.imagePlacement })}
                              options={[
                                { value: 'background', label: 'Full-bleed background' },
                                { value: 'split-left', label: 'Photo left, text right' },
                                { value: 'split-right', label: 'Photo right, text left' },
                                { value: 'top', label: 'Photo above text' },
                              ]}
                            />
                            <SelectField
                              label="Banner height"
                              value={block.height}
                              onChange={(height) => updateBlock(index, { ...block, height: height as typeof block.height })}
                              options={[
                                { value: 'compact', label: 'Compact' },
                                { value: 'tall', label: 'Tall showcase' },
                              ]}
                            />
                            <TextField
                              label="Image alt text"
                              value={block.imageAlt}
                              onChange={(imageAlt) => updateBlock(index, { ...block, imageAlt })}
                              placeholder="Describe the photo"
                            />
                          </div>
                          {block.imagePlacement !== 'background' && block.image.trim() && (
                            <PhotoStyleFields
                              imageShape={block.imageShape ?? 'inherit'}
                              photoFrame={block.photoFrame ?? 'inherit'}
                              onShapeChange={(imageShape) => updateBlock(index, { ...block, imageShape })}
                              onFrameChange={(photoFrame) => updateBlock(index, { ...block, photoFrame })}
                            />
                          )}
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Primary button label"
                              value={block.primaryLabel}
                              onChange={(primaryLabel) => updateBlock(index, { ...block, primaryLabel })}
                              placeholder="e.g. Request a commission"
                            />
                            <TextField
                              label="Primary button link"
                              value={block.primaryHref}
                              onChange={(primaryHref) => updateBlock(index, { ...block, primaryHref })}
                              placeholder="/contact or https://..."
                            />
                            <TextField
                              label="Secondary button label"
                              value={block.secondaryLabel}
                              onChange={(secondaryLabel) => updateBlock(index, { ...block, secondaryLabel })}
                              placeholder="Optional"
                            />
                            <TextField
                              label="Secondary button link"
                              value={block.secondaryHref}
                              onChange={(secondaryHref) => updateBlock(index, { ...block, secondaryHref })}
                              placeholder="/portfolio"
                            />
                          </div>
                          <OptionalColorField
                            size="sm"
                            label="Button color (optional)"
                            value={block.buttonColor ?? ''}
                            fallback="#111827"
                            placeholder="Use brand color"
                            onChange={(buttonColor) => updateBlock(index, { ...block, buttonColor })}
                          />
                        </>
                      )}

                      {block.type === 'text' && (
                        <>
                          <TextField
                            label="Section heading (optional)"
                            value={block.heading}
                            onChange={(heading) => updateBlock(index, { ...block, heading })}
                          />
                          <HtmlField
                            label="Body copy"
                            value={block.bodyHtml}
                            onChange={(bodyHtml) => updateBlock(index, { ...block, bodyHtml })}
                          />
                        </>
                      )}

                      {block.type === 'split' && (
                        <>
                          <MediaImageField
                            label="Photo"
                            value={block.image}
                            onChange={(image) => updateBlock(index, { ...block, image })}
                          />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <SelectField
                              label="Photo side"
                              value={block.mediaSide}
                              onChange={(mediaSide) => updateBlock(index, { ...block, mediaSide: mediaSide as typeof block.mediaSide })}
                              options={[
                                { value: 'left', label: 'Photo on left' },
                                { value: 'right', label: 'Photo on right' },
                              ]}
                            />
                            <SelectField
                              label="Photo crop"
                              value={block.imageAspect}
                              onChange={(imageAspect) => updateBlock(index, { ...block, imageAspect: imageAspect as typeof block.imageAspect })}
                              options={[
                                { value: 'auto', label: 'Original ratio' },
                                { value: 'square', label: 'Square (1:1)' },
                                { value: 'portrait', label: 'Portrait (4:5)' },
                                { value: 'landscape', label: 'Landscape (3:2)' },
                              ]}
                            />
                          </div>
                          <PhotoStyleFields
                            imageShape={block.imageShape ?? 'inherit'}
                            photoFrame={block.photoFrame ?? 'inherit'}
                            onShapeChange={(imageShape) => updateBlock(index, { ...block, imageShape })}
                            onFrameChange={(photoFrame) => updateBlock(index, { ...block, photoFrame })}
                          />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Eyebrow (optional)"
                              value={block.eyebrow}
                              onChange={(eyebrow) => updateBlock(index, { ...block, eyebrow })}
                            />
                            <TextField
                              label="Heading"
                              value={block.heading}
                              onChange={(heading) => updateBlock(index, { ...block, heading })}
                            />
                          </div>
                          <HtmlField
                            label="Story / details"
                            value={block.bodyHtml}
                            onChange={(bodyHtml) => updateBlock(index, { ...block, bodyHtml })}
                          />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Button label (optional)"
                              value={block.ctaLabel}
                              onChange={(ctaLabel) => updateBlock(index, { ...block, ctaLabel })}
                            />
                            <TextField
                              label="Button link"
                              value={block.ctaHref}
                              onChange={(ctaHref) => updateBlock(index, { ...block, ctaHref })}
                              placeholder="/shop or https://..."
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <OptionalColorField
                              size="sm"
                              label="Inner card background (optional)"
                              value={block.cardBgColor ?? ''}
                              fallback="#37513c"
                              placeholder="No inner card"
                              onChange={(cardBgColor) => updateBlock(index, { ...block, cardBgColor })}
                            />
                            <OptionalColorField
                              size="sm"
                              label="Button color (optional)"
                              value={block.buttonColor ?? ''}
                              fallback="#111827"
                              placeholder="Use brand color"
                              onChange={(buttonColor) => updateBlock(index, { ...block, buttonColor })}
                            />
                          </div>
                        </>
                      )}

                      {block.type === 'gallery' && (
                        <>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Gallery heading (optional)"
                              value={block.heading}
                              onChange={(heading) => updateBlock(index, { ...block, heading })}
                            />
                            <TextField
                              label="Intro note (optional)"
                              value={block.intro}
                              onChange={(intro) => updateBlock(index, { ...block, intro })}
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <SelectField
                              label="Layout"
                              value={block.layout}
                              onChange={(layout) => updateBlock(index, { ...block, layout: layout as typeof block.layout })}
                              options={[
                                { value: 'grid', label: 'Uniform grid' },
                                { value: 'masonry', label: 'Editorial masonry' },
                                { value: 'strip', label: 'Horizontal filmstrip' },
                              ]}
                            />
                            <SelectField
                              label="Columns"
                              value={String(block.columns)}
                              onChange={(value) => updateBlock(index, { ...block, columns: Number(value) as 2 | 3 | 4 })}
                              options={[
                                { value: '2', label: '2 columns' },
                                { value: '3', label: '3 columns' },
                                { value: '4', label: '4 columns' },
                              ]}
                            />
                            <SelectField
                              label="Photo crop"
                              value={block.aspect}
                              onChange={(aspect) => updateBlock(index, { ...block, aspect: aspect as typeof block.aspect })}
                              options={[
                                { value: 'square', label: 'Square' },
                                { value: 'portrait', label: 'Portrait' },
                                { value: 'landscape', label: 'Landscape' },
                                { value: 'natural', label: 'Natural height' },
                              ]}
                            />
                          </div>
                          <PhotoStyleFields
                            imageShape={block.imageShape ?? 'inherit'}
                            photoFrame={block.photoFrame ?? 'inherit'}
                            onShapeChange={(imageShape) => updateBlock(index, { ...block, imageShape })}
                            onFrameChange={(photoFrame) => updateBlock(index, { ...block, photoFrame })}
                            help="Applies to every photo in this gallery unless overridden on an individual photo below."
                          />
                          <GalleryField
                            label="Photos"
                            value={block.images.map((img) => img.url)}
                            onChange={(urls) => {
                              const existingByUrl = new Map(block.images.map((img) => [img.url, img]));
                              updateBlock(index, {
                                ...block,
                                images: urls.map((url) => existingByUrl.get(url) ?? {
                                  url,
                                  alt: '',
                                  caption: '',
                                  shape: 'inherit',
                                  frame: 'inherit',
                                  aspect: 'inherit',
                                }),
                              });
                            }}
                            help="Upload multiple images or pick from your media library. Reorder freely or select multiple to bulk-remove."
                          />
                          {block.images.length > 0 && (
                            <GalleryPhotosInspector
                              images={block.images}
                              onChange={(images) => updateBlock(index, { ...block, images })}
                            />
                          )}
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Button label (optional)"
                              value={block.ctaLabel ?? ''}
                              onChange={(ctaLabel) => updateBlock(index, { ...block, ctaLabel })}
                              placeholder="e.g. Shop all"
                            />
                            <TextField
                              label="Button link"
                              value={block.ctaHref ?? ''}
                              onChange={(ctaHref) => updateBlock(index, { ...block, ctaHref })}
                              placeholder="/shop"
                            />
                            <OptionalColorField
                              size="sm"
                              label="Button color (optional)"
                              value={block.buttonColor ?? ''}
                              fallback="#111827"
                              placeholder="Use brand color"
                              onChange={(buttonColor) => updateBlock(index, { ...block, buttonColor })}
                            />
                          </div>
                        </>
                      )}

                      {block.type === 'columns' && (
                        <>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Section heading (optional)"
                              value={block.heading}
                              onChange={(heading) => updateBlock(index, { ...block, heading })}
                            />
                            <TextField
                              label="Intro (optional)"
                              value={block.intro}
                              onChange={(intro) => updateBlock(index, { ...block, intro })}
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <SelectField
                              label="Columns per row"
                              value={String(block.columns)}
                              onChange={(value) => updateBlock(index, { ...block, columns: Number(value) as 2 | 3 })}
                              options={[
                                { value: '2', label: '2 columns' },
                                { value: '3', label: '3 columns' },
                              ]}
                            />
                            <SelectField
                              label="Card framing"
                              value={block.cardChrome}
                              onChange={(cardChrome) => updateBlock(index, { ...block, cardChrome: cardChrome as typeof block.cardChrome })}
                              options={[
                                { value: 'inherit', label: 'Match site theme' },
                                { value: 'framed', label: 'Framed cards' },
                                { value: 'open', label: 'Open / borderless' },
                              ]}
                            />
                          </div>
                          <PhotoStyleFields
                            imageShape={block.imageShape ?? 'inherit'}
                            photoFrame={block.photoFrame ?? 'inherit'}
                            onShapeChange={(imageShape) => updateBlock(index, { ...block, imageShape })}
                            onFrameChange={(photoFrame) => updateBlock(index, { ...block, photoFrame })}
                            help="Default photo style for card images in this section."
                          />
                          <div className="space-y-3">
                            {block.items.map((item, itemIdx) => (
                              <div key={item.id} className="rounded-md border border-gray-200 p-3 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-gray-700">
                                    Card {itemIdx + 1}{item.title.trim() ? ` · ${item.title}` : ''}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <ReorderButtons
                                      name={item.title || `card ${itemIdx + 1}`}
                                      index={itemIdx}
                                      count={block.items.length}
                                      onMove={(direction) => updateBlock(index, { ...block, items: reorder(block.items, itemIdx, direction) })}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => updateBlock(index, {
                                        ...block,
                                        items: block.items.filter((_, curIdx) => curIdx !== itemIdx),
                                      })}
                                      className="inline-flex min-h-9 items-center rounded border border-red-200 px-2.5 text-xs text-red-700 hover:bg-red-50"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                                <TextField
                                  label="Title"
                                  value={item.title}
                                  onChange={(title) => updateBlock(index, {
                                    ...block,
                                    items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, title } : cur)),
                                  })}
                                />
                                <HtmlField
                                  label="Description"
                                  value={item.bodyHtml}
                                  onChange={(bodyHtml) => updateBlock(index, {
                                    ...block,
                                    items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, bodyHtml } : cur)),
                                  })}
                                />
                                <MediaImageField
                                  label="Card image (optional)"
                                  value={item.image}
                                  onChange={(image) => updateBlock(index, {
                                    ...block,
                                    items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, image } : cur)),
                                  })}
                                />
                                {item.image.trim() && (
                                  <PhotoStyleFields
                                    imageShape={item.imageShape ?? 'inherit'}
                                    photoFrame={item.photoFrame ?? 'inherit'}
                                    inheritLabel="Match section"
                                    onShapeChange={(imageShape) => updateBlock(index, {
                                      ...block,
                                      items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, imageShape } : cur)),
                                    })}
                                    onFrameChange={(photoFrame) => updateBlock(index, {
                                      ...block,
                                      items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, photoFrame } : cur)),
                                    })}
                                  />
                                )}
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <TextField
                                    label="Link label (optional)"
                                    value={item.linkLabel}
                                    onChange={(linkLabel) => updateBlock(index, {
                                      ...block,
                                      items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, linkLabel } : cur)),
                                    })}
                                  />
                                  <TextField
                                    label="Link destination"
                                    value={item.linkHref}
                                    onChange={(linkHref) => updateBlock(index, {
                                      ...block,
                                      items: block.items.map((cur, curIdx) => (curIdx === itemIdx ? { ...cur, linkHref } : cur)),
                                    })}
                                    placeholder="/contact"
                                  />
                                </div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => updateBlock(index, {
                                ...block,
                                items: [
                                  ...block.items,
                                  {
                                    id: `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                                    image: '',
                                    imageAlt: '',
                                    imageShape: 'inherit',
                                    photoFrame: 'inherit',
                                    title: '',
                                    bodyHtml: '',
                                    linkLabel: '',
                                    linkHref: '',
                                  },
                                ],
                              })}
                              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Add card
                            </button>
                          </div>
                        </>
                      )}

                      {block.type === 'quote' && (
                        <>
                          <TextAreaField
                            label="Quote"
                            value={block.quote}
                            onChange={(quote) => updateBlock(index, { ...block, quote })}
                            rows={3}
                          />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Attribution (optional)"
                              value={block.attribution}
                              onChange={(attribution) => updateBlock(index, { ...block, attribution })}
                              placeholder="e.g. Elena Rossi"
                            />
                            <TextField
                              label="Role or publication (optional)"
                              value={block.role}
                              onChange={(role) => updateBlock(index, { ...block, role })}
                              placeholder="e.g. Private Collector, Brooklyn"
                            />
                          </div>
                        </>
                      )}

                      {block.type === 'cta' && (
                        <>
                          <TextField
                            label="Heading"
                            value={block.heading}
                            onChange={(heading) => updateBlock(index, { ...block, heading })}
                          />
                          <TextAreaField
                            label="Supporting copy"
                            value={block.body}
                            onChange={(body) => updateBlock(index, { ...block, body })}
                            rows={2}
                          />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <TextField
                              label="Primary button label"
                              value={block.primaryLabel}
                              onChange={(primaryLabel) => updateBlock(index, { ...block, primaryLabel })}
                            />
                            <TextField
                              label="Primary button link"
                              value={block.primaryHref}
                              onChange={(primaryHref) => updateBlock(index, { ...block, primaryHref })}
                              placeholder="/contact"
                            />
                            <TextField
                              label="Secondary button label (optional)"
                              value={block.secondaryLabel}
                              onChange={(secondaryLabel) => updateBlock(index, { ...block, secondaryLabel })}
                            />
                            <TextField
                              label="Secondary button link"
                              value={block.secondaryHref}
                              onChange={(secondaryHref) => updateBlock(index, { ...block, secondaryHref })}
                              placeholder="/shop"
                            />
                          </div>
                          <OptionalColorField
                            size="sm"
                            label="Button color (optional)"
                            value={block.buttonColor ?? ''}
                            fallback="#111827"
                            placeholder="Use brand color"
                            onChange={(buttonColor) => updateBlock(index, { ...block, buttonColor })}
                          />
                        </>
                      )}

                      {block.type === 'embed' && (
                        <>
                          <SelectField
                            label="Module type"
                            value={block.module}
                            onChange={(nextModule) => {
                              const moduleType = nextModule as typeof block.module;
                              updateBlock(index, {
                                ...block,
                                module: moduleType,
                              });
                            }}
                            options={[
                              { value: 'shop-grid', label: 'Live shop products grid' },
                              { value: 'portfolio-grid', label: 'Live portfolio artworks grid' },
                              { value: 'marquee', label: 'Announcement / marquee banner' },
                              { value: 'newsletter', label: 'Newsletter signup form' },
                              { value: 'contact-form', label: 'Inline contact / inquiry form' },
                              { value: 'divider', label: 'Visual divider / spacer' },
                            ]}
                          />

                          {block.module !== 'divider' && block.module !== 'marquee' && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <TextField
                                label="Heading (optional)"
                                value={block.heading}
                                onChange={(heading) => updateBlock(index, { ...block, heading })}
                              />
                              <TextField
                                label="Intro copy (optional)"
                                value={block.intro}
                                onChange={(intro) => updateBlock(index, { ...block, intro })}
                              />
                            </div>
                          )}

                          {block.module === 'marquee' && (
                            <div className="space-y-3">
                              <TextField
                                label="Banner text"
                                value={block.marqueeText ?? ''}
                                onChange={(marqueeText) => updateBlock(index, { ...block, marqueeText })}
                                placeholder="Announce a new release, studio drop, or headline"
                              />
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <SelectField
                                  label="Motion"
                                  value={block.marqueeStyle ?? 'marquee'}
                                  onChange={(marqueeStyle) => updateBlock(index, {
                                    ...block,
                                    marqueeStyle: marqueeStyle as 'marquee' | 'static',
                                  })}
                                  options={[
                                    { value: 'marquee', label: 'Scrolling marquee' },
                                    { value: 'static', label: 'Static centered bar' },
                                  ]}
                                />
                                <SelectField
                                  label="Text size"
                                  value={block.marqueeSize ?? 'compact'}
                                  onChange={(marqueeSize) => updateBlock(index, {
                                    ...block,
                                    marqueeSize: marqueeSize as 'compact' | 'display',
                                  })}
                                  options={[
                                    { value: 'display', label: 'Large display' },
                                    { value: 'compact', label: 'Compact ribbon' },
                                  ]}
                                />
                                <TextField
                                  label="Separator glyph"
                                  value={block.marqueeSeparator ?? ''}
                                  onChange={(marqueeSeparator) => updateBlock(index, { ...block, marqueeSeparator })}
                                  placeholder="✦"
                                />
                              </div>
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <TextField
                                  label="Link destination (optional)"
                                  value={block.linkHref ?? ''}
                                  onChange={(linkHref) => updateBlock(index, { ...block, linkHref })}
                                  placeholder="/shop"
                                />
                                <TextField
                                  label="Link label (optional)"
                                  value={block.linkLabel ?? ''}
                                  onChange={(linkLabel) => updateBlock(index, { ...block, linkLabel })}
                                  placeholder="Shop now"
                                />
                              </div>
                            </div>
                          )}

                          {(block.module === 'shop-grid' || block.module === 'portfolio-grid') && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                              <TextField
                                label="Category filter (optional)"
                                value={block.category}
                                onChange={(category) => updateBlock(index, { ...block, category })}
                                placeholder="Leave blank for all"
                              />
                              <SelectField
                                label="Columns"
                                value={String(block.columns)}
                                onChange={(value) => updateBlock(index, { ...block, columns: Number(value) as 2 | 3 | 4 })}
                                options={[
                                  { value: '2', label: '2 columns' },
                                  { value: '3', label: '3 columns' },
                                  { value: '4', label: '4 columns' },
                                ]}
                              />
                              <IntegerField
                                label="Max items"
                                value={block.limit}
                                min={1}
                                max={24}
                                onChange={(next) => {
                                  if (typeof next === 'number') updateBlock(index, { ...block, limit: next });
                                }}
                              />
                            </div>
                          )}

                          {(block.module === 'newsletter' || block.module === 'contact-form') && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <TextField
                                label="Button label (optional)"
                                value={block.buttonLabel}
                                onChange={(buttonLabel) => updateBlock(index, { ...block, buttonLabel })}
                                placeholder={block.module === 'newsletter' ? 'Subscribe' : 'Send inquiry'}
                              />
                              {block.module === 'contact-form' && (
                                <TextField
                                  label="Email subject tag"
                                  value={block.subject}
                                  onChange={(subject) => updateBlock(index, { ...block, subject })}
                                  placeholder={`e.g. ${contextTitle} inquiry`}
                                />
                              )}
                            </div>
                          )}

                          {block.module === 'divider' && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                              <SelectField
                                label="Divider style"
                                value={block.dividerStyle}
                                onChange={(dividerStyle) => updateBlock(index, { ...block, dividerStyle: dividerStyle as typeof block.dividerStyle })}
                                options={[
                                  { value: 'line', label: 'Subtle hairline' },
                                  { value: 'bold-rule', label: 'Accent bar' },
                                  { value: 'wave', label: 'Decorative wave' },
                                  { value: 'scallop', label: 'Decorative scallop' },
                                  { value: 'space', label: 'Open breathing space' },
                                ]}
                              />
                              {block.dividerStyle !== 'space' && (
                                <OptionalColorField
                                  size="sm"
                                  label="Upper / trim color"
                                  value={block.dividerColor}
                                  fallback="#8b2635"
                                  placeholder="Theme accent"
                                  onChange={(dividerColor) => updateBlock(index, { ...block, dividerColor })}
                                />
                              )}
                              {(block.dividerStyle === 'wave' || block.dividerStyle === 'scallop' || block.dividerStyle === 'bold-rule') && (
                                <OptionalColorField
                                  size="sm"
                                  label="Lower band color"
                                  value={block.dividerBottomColor ?? ''}
                                  fallback="#ffffff"
                                  placeholder="Page canvas"
                                  onChange={(dividerBottomColor) => updateBlock(index, { ...block, dividerBottomColor })}
                                />
                              )}
                            </div>
                          )}
                        </>
                      )}

                      {!(block.type === 'embed' && block.module === 'divider') && (
                        <BlockStyleFields
                          block={block}
                          onChange={(patch) => updateBlock(index, { ...block, ...patch } as CustomPageBlock)}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add block picker */}
        <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">Add a block</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {BLOCK_CATALOG.map(({ type, label, description, Icon }) => (
              <button
                key={type}
                type="button"
                onClick={() => addBlock(type)}
                data-testid={`add-block-${type}`}
                className="flex items-start gap-3 rounded-md border border-gray-200 bg-white p-3 text-left transition-colors hover:border-gray-400 hover:bg-gray-50"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-700">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900">{label}</span>
                  <span className="block text-xs text-gray-500">{description}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
  );
}
