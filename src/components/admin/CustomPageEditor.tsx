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
  ReorderButtons,
  SelectField,
  TextAreaField,
  TextField,
  reorder,
} from '@/components/admin/EditorFields';
import { IntegerField } from '@/components/admin/StudioFormFields';
import MediaImageField from '@/components/admin/MediaImageField';
import GalleryField from '@/components/admin/GalleryField';
import {
  createCustomPageBlock,
  isReservedCustomPageSlug,
  isValidCustomPageSlug,
  slugifyCustomPageSlug,
  type CustomBlockAlign,
  type CustomBlockSurface,
  type CustomBlockWidth,
  type CustomPageBlock,
  type CustomPageBlockType,
  type CustomPageContent,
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
  divider: 'Section divider',
};

const EMBED_DEFAULT_HEADINGS: Record<Extract<CustomPageBlock, { type: 'embed' }>['module'], string> = {
  'shop-grid': 'Selected works',
  'portfolio-grid': 'From the portfolio',
  newsletter: 'Stay in the loop',
  'contact-form': 'Send a message',
  divider: '',
};

function blockSummary(block: CustomPageBlock): string {
  switch (block.type) {
    case 'hero':
      return block.heading.trim() || 'Untitled hero';
    case 'text':
      return block.heading.trim() || 'Formatted text';
    case 'split':
      return block.heading.trim() || 'Image + text';
    case 'gallery': {
      const count = block.images.length;
      const base = block.heading.trim() || 'Gallery';
      return `${base} (${count} photo${count === 1 ? '' : 's'})`;
    }
    case 'columns':
      return block.heading.trim() || `${block.items.length} cards`;
    case 'quote':
      return block.attribution.trim() || block.quote.trim().slice(0, 40) || 'Quote';
    case 'cta':
      return block.heading.trim() || 'Call to action';
    case 'embed':
      return `${EMBED_LABELS[block.module]}${block.heading.trim() ? ` · ${block.heading.trim()}` : ''}`;
  }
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
  onChange: (patch: Partial<Pick<CustomPageBlock, 'surface' | 'customBgColor' | 'width' | 'align'>>) => void;
}) {
  return (
    <div className="rounded-md border border-gray-200 bg-gray-50/70 p-3 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Section layout &amp; surface</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
      </div>
      {block.surface === 'custom' && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-gray-700">
            Custom color
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(block.customBgColor) ? block.customBgColor : '#f5f0e8'}
              onChange={(event) => onChange({ customBgColor: event.target.value })}
              className="ml-2 h-8 w-10 cursor-pointer rounded border border-gray-300 align-middle"
            />
          </label>
          <input
            type="text"
            value={block.customBgColor}
            onChange={(event) => onChange({ customBgColor: event.target.value })}
            placeholder="#f5f0e8"
            className="w-28 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-mono"
            aria-label="Custom background hex color"
          />
        </div>
      )}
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
  const [expandedBlockIds, setExpandedBlockIds] = useState<Record<string, boolean>>(() => (
    page.blocks[0] ? { [page.blocks[0].id]: true } : {}
  ));
  const [slugDraft, setSlugDraft] = useState(page.slug);
  const [slugTouched, setSlugTouched] = useState(false);

  // Sync draft when switching to a different custom page
  const [trackedPageId, setTrackedPageId] = useState(page.id);
  if (trackedPageId !== page.id) {
    setTrackedPageId(page.id);
    setSlugDraft(page.slug);
    setSlugTouched(false);
    setExpandedBlockIds(page.blocks[0] ? { [page.blocks[0].id]: true } : {});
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

  function updateBlock(index: number, nextBlock: CustomPageBlock) {
    patchPage((current) => ({
      blocks: current.blocks.map((block, currentIndex) => (currentIndex === index ? nextBlock : block)),
    }));
  }

  function addBlock(type: CustomPageBlockType) {
    const created = createCustomPageBlock(type);
    patchPage((current) => ({ blocks: [...current.blocks, created] }));
    setExpandedBlockIds((prev) => ({ ...prev, [created.id]: true }));
  }

  function duplicateBlock(index: number) {
    let createdId = '';
    patchPage((current) => {
      const source = current.blocks[index];
      if (!source) return {};
      const copy = cloneBlockWithNewId(source);
      createdId = copy.id;
      const next = [...current.blocks];
      next.splice(index + 1, 0, copy);
      return { blocks: next };
    });
    if (createdId) {
      setExpandedBlockIds((prev) => ({ ...prev, [createdId]: true }));
    }
  }

  function removeBlock(index: number) {
    patchPage((current) => ({
      blocks: current.blocks.filter((_, currentIndex) => currentIndex !== index),
    }));
  }

  function toggleBlock(id: string) {
    setExpandedBlockIds((prev) => ({ ...prev, [id]: !prev[id] }));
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
          <div>
            <label className="block text-sm font-medium text-gray-700">Page canvas override (optional)</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(page.canvasColor) ? page.canvasColor : '#ffffff'}
                onChange={(event) => patchPage({ canvasColor: event.target.value })}
                className="h-9 w-11 cursor-pointer rounded border border-gray-300"
                aria-label="Pick page background color"
              />
              <input
                type="text"
                value={page.canvasColor}
                onChange={(event) => patchPage({ canvasColor: event.target.value })}
                placeholder="Inherit site canvas"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono"
              />
              {page.canvasColor && (
                <button
                  type="button"
                  onClick={() => patchPage({ canvasColor: '' })}
                  className="shrink-0 rounded-md border border-gray-300 px-2.5 py-2 text-xs text-gray-700 hover:bg-gray-50"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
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
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Page blocks</h3>
            <p className="text-xs text-gray-500">
              Stack, reorder, and format blocks to build any layout you imagine.
            </p>
          </div>
          <span className="text-xs text-gray-500">
            {page.blocks.length} block{page.blocks.length === 1 ? '' : 's'}
          </span>
        </div>

        {page.blocks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50/50 p-6 text-center text-sm text-gray-600">
            Your canvas is blank — pick a block below to start building.
          </div>
        ) : (
          <div className="space-y-3">
            {page.blocks.map((block, index) => {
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
                        {blockSummary(block)}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <ReorderButtons
                        name={blockSummary(block)}
                        index={index}
                        count={page.blocks.length}
                        onMove={(direction) => patchPage((current) => ({ blocks: reorder(current.blocks, index, direction) }))}
                      />
                      <button
                        type="button"
                        onClick={() => duplicateBlock(index)}
                        title="Duplicate block"
                        aria-label={`Duplicate ${blockSummary(block)}`}
                        className="inline-flex min-h-9 items-center rounded border border-gray-300 bg-white px-2 text-xs text-gray-700 hover:bg-gray-50"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBlock(index)}
                        title="Remove block"
                        aria-label={`Remove ${blockSummary(block)}`}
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
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                            <SelectField
                              label="Photo corners"
                              value={block.imageShape}
                              onChange={(imageShape) => updateBlock(index, { ...block, imageShape: imageShape as typeof block.imageShape })}
                              options={[
                                { value: 'inherit', label: 'Match site theme' },
                                { value: 'square', label: 'Sharp square' },
                                { value: 'rounded', label: 'Soft rounded' },
                                { value: 'pill', label: 'Extra rounded' },
                                { value: 'arch', label: 'Arch top' },
                              ]}
                            />
                          </div>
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
                          <GalleryField
                            label="Photos"
                            value={block.images.map((img) => img.url)}
                            onChange={(urls) => {
                              const existingByUrl = new Map(block.images.map((img) => [img.url, img]));
                              updateBlock(index, {
                                ...block,
                                images: urls.map((url) => existingByUrl.get(url) ?? { url, alt: '', caption: '' }),
                              });
                            }}
                            help="Upload multiple images or pick from your media library. Reorder freely."
                          />
                          {block.images.length > 0 && (
                            <details className="rounded-md border border-gray-200 p-3">
                              <summary className="cursor-pointer text-xs font-medium text-gray-700">
                                Edit photo captions &amp; alt text ({block.images.length})
                              </summary>
                              <div className="mt-3 space-y-3">
                                {block.images.map((img, imgIdx) => (
                                  <div key={`${img.url}-${imgIdx}`} className="grid grid-cols-1 gap-2 sm:grid-cols-2 border-t border-gray-100 pt-2.5 first:border-t-0 first:pt-0">
                                    <TextField
                                      label={`Photo ${imgIdx + 1} caption`}
                                      value={img.caption}
                                      onChange={(caption) => updateBlock(index, {
                                        ...block,
                                        images: block.images.map((cur, idx) => (idx === imgIdx ? { ...cur, caption } : cur)),
                                      })}
                                      placeholder="Optional caption"
                                    />
                                    <TextField
                                      label={`Photo ${imgIdx + 1} alt text`}
                                      value={img.alt}
                                      onChange={(alt) => updateBlock(index, {
                                        ...block,
                                        images: block.images.map((cur, idx) => (idx === imgIdx ? { ...cur, alt } : cur)),
                                      })}
                                      placeholder="Accessible description"
                                    />
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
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
                                    title: `Item ${block.items.length + 1}`,
                                    bodyHtml: '<p>Describe this item.</p>',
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
                        </>
                      )}

                      {block.type === 'embed' && (
                        <>
                          <SelectField
                            label="Module type"
                            value={block.module}
                            onChange={(nextModule) => {
                              const moduleType = nextModule as typeof block.module;
                              const isDefaultHeading = !block.heading.trim()
                                || Object.values(EMBED_DEFAULT_HEADINGS).includes(block.heading.trim());
                              updateBlock(index, {
                                ...block,
                                module: moduleType,
                                heading: isDefaultHeading ? EMBED_DEFAULT_HEADINGS[moduleType] : block.heading,
                              });
                            }}
                            options={[
                              { value: 'shop-grid', label: 'Live shop products grid' },
                              { value: 'portfolio-grid', label: 'Live portfolio artworks grid' },
                              { value: 'newsletter', label: 'Newsletter signup form' },
                              { value: 'contact-form', label: 'Inline contact / inquiry form' },
                              { value: 'divider', label: 'Visual divider / spacer' },
                            ]}
                          />

                          {block.module !== 'divider' && (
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
                                  placeholder={`e.g. ${page.title} inquiry`}
                                />
                              )}
                            </div>
                          )}

                          {block.module === 'divider' && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                                <TextField
                                  label="Divider color (optional hex)"
                                  value={block.dividerColor}
                                  onChange={(dividerColor) => updateBlock(index, { ...block, dividerColor })}
                                  placeholder="Inherit theme accent"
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
    </div>
  );
}
