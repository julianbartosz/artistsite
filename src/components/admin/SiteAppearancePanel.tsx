'use client';

import React, { useEffect, useState } from 'react';
import { EditorSection, HtmlField } from '@/components/admin/EditorFields';
import { cmsSectionElementId } from '@/lib/cms-edit-map';
import MediaImageField from '@/components/admin/MediaImageField';
import MediaPickerModal from '@/components/admin/MediaPickerModal';
import { extractSwatchesFromImageUrl } from '@/lib/color-extract';
import {
  DEFAULT_SITE_THEME,
  SHAPE_VARIABLES,
  SITE_FONTS,
  SITE_FONT_VALUES,
  ensureContrast,
  normalizeHexColor,
  resolveThemeCanvas,
  resolveThemeFontIds,
  suggestBrandColorsFromSwatches,
  themeContrastIssues,
  type AnnouncementPlacement,
  type AnnouncementSize,
  type AnnouncementStyle,
  type AnnouncementTone,
  type ButtonStyle,
  type CardAlign,
  type CardChrome,
  type CardStyle,
  type CardTitleFont,
  type FooterLayout,
  type FooterTone,
  type HeaderLayout,
  type HeaderTone,
  type HeadingColorMode,
  type HeadingScale,
  type HeadingStyle,
  type HeadingWeight,
  type ImageShape,
  type MotionPreset,
  type NavStyle,
  type PhotoFrame,
  type SectionEdge,
  type SectionEdgePlacement,
  type SiteAnnouncementContent,
  type SiteFooterContent,
  type SiteFontId,
  type SiteTheme,
  type SpacingDensity,
  type ThemeContrastIssue,
} from '@/lib/site-content-shared';

export type AppearanceTab = 'colors' | 'type' | 'chrome' | 'cards' | 'identity';
type SwatchTarget = 'primary' | 'accent' | 'canvas' | 'text' | 'header' | 'footer';

const SHAPE_OPTIONS: Array<{ value: CardStyle; label: string; description: string }> = [
  { value: 'gallery', label: 'Square', description: 'Crisp 90° edges, minimal framing' },
  { value: 'studio', label: 'Soft', description: 'Subtle rounded corners, light shadow' },
  { value: 'bold', label: 'Bold', description: 'Pill buttons, pronounced borders' },
  { value: 'playful', label: 'Rounded', description: 'Generous 24px corners, pill buttons' },
];

const HEADING_STYLE_OPTIONS: Array<{ value: HeadingStyle; label: string; sampleClass: string }> = [
  { value: 'normal', label: 'Standard', sampleClass: 'tracking-tight' },
  { value: 'editorial', label: 'Tight', sampleClass: 'tracking-[-0.03em]' },
  { value: 'uppercase', label: 'Uppercase', sampleClass: 'uppercase tracking-[0.08em] text-xs' },
  { value: 'lowercase', label: 'Lowercase', sampleClass: 'lowercase tracking-[-0.02em]' },
];

const HEADING_SCALE_OPTIONS: Array<{ value: HeadingScale; label: string; description: string }> = [
  { value: 'compact', label: 'Quiet', description: 'Understated gallery titles' },
  { value: 'standard', label: 'Standard', description: 'Balanced editorial scale' },
  { value: 'display', label: 'Display', description: 'Oversized statement titles' },
];

const HEADING_WEIGHT_OPTIONS: Array<{ value: HeadingWeight; label: string; weight: number }> = [
  { value: 'regular', label: 'Regular', weight: 400 },
  { value: 'semibold', label: 'Semibold', weight: 600 },
  { value: 'bold', label: 'Bold', weight: 700 },
];

const IMAGE_SHAPE_OPTIONS: Array<{ value: ImageShape; label: string; radius: string }> = [
  { value: 'theme', label: 'Match site', radius: 'var(--radius-card)' },
  { value: 'square', label: 'Square 90°', radius: '0px' },
  { value: 'rounded', label: 'Rounded', radius: '12px' },
  { value: 'pill', label: 'Soft capsule', radius: '18px' },
  { value: 'arch', label: 'Arch top', radius: '999px 999px 4px 4px' },
];

const PHOTO_FRAME_OPTIONS: Array<{ value: PhotoFrame; label: string; description: string }> = [
  { value: 'none', label: 'Borderless', description: 'Full-bleed artwork photos' },
  { value: 'thin', label: 'Hairline', description: 'Subtle gallery edge line' },
  { value: 'matte', label: 'Museum matte', description: 'Elevated border surround' },
];

const BUTTON_STYLE_OPTIONS: Array<{ value: ButtonStyle; label: string; description: string }> = [
  { value: 'solid', label: 'Solid fill', description: 'Classic filled buttons' },
  { value: 'outline', label: 'Outline', description: 'Crisp hairline buttons' },
  { value: 'offset', label: 'Offset pop', description: 'Playful hard drop shadow' },
];

const MOTION_OPTIONS: Array<{ value: MotionPreset; label: string; description: string }> = [
  { value: 'still', label: 'Still', description: 'No hover lifts or zooms' },
  { value: 'subtle', label: 'Subtle', description: 'Gentle hover lift & photo zoom' },
  { value: 'playful', label: 'Playful', description: 'Springy hover & lively buttons' },
];

const SPACING_OPTIONS: Array<{ value: SpacingDensity; label: string; description: string }> = [
  { value: 'comfortable', label: 'Comfortable', description: 'Generous breathing room' },
  { value: 'compact', label: 'Compact', description: 'Tighter rhythm, more above fold' },
];

const EDGE_OPTIONS: Array<{ value: SectionEdge; label: string; description: string }> = [
  { value: 'clean', label: 'Clean line', description: 'Simple flat seam' },
  { value: 'bold-rule', label: 'Bold stripe', description: 'Thick color band' },
  { value: 'wave', label: 'Wave', description: 'Soft undulating edge' },
  { value: 'scallop', label: 'Scallop awning', description: 'Playful scalloped trim' },
];

function sameColor(left: string, right: string): boolean {
  return normalizeHexColor(left, '').toLowerCase() === normalizeHexColor(right, '').toLowerCase();
}

function choiceClass(selected: boolean): string {
  return `rounded-lg border bg-white text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 ${
    selected ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-200 hover:border-gray-400'
  }`;
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-medium text-gray-900">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-gray-600">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function ColorPicker({
  label,
  help,
  value,
  issue,
  issueLabel,
  onChange,
  showReadability = true,
}: {
  label: string;
  help: string;
  value: string;
  issue?: ThemeContrastIssue;
  issueLabel?: string;
  onChange: (value: string) => void;
  showReadability?: boolean;
}) {
  const normalized = normalizeHexColor(value, '#000000');
  const [hexDraft, setHexDraft] = useState(normalized);

  useEffect(() => setHexDraft(normalized), [normalized]);

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex items-start gap-3">
        <input
          type="color"
          value={normalized}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-10 shrink-0 cursor-pointer rounded-md border border-gray-300 bg-white p-0.5"
          aria-label={`${label} picker`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900">{label}</p>
          <p className="text-xs text-gray-600">{help}</p>
        </div>
        <input
          value={hexDraft}
          onChange={(event) => {
            const next = event.target.value.trim();
            setHexDraft(next);
            const candidate = next.startsWith('#') ? next : `#${next}`;
            if (normalizeHexColor(candidate, '')) onChange(candidate.toLowerCase());
          }}
          onBlur={() => setHexDraft(normalized)}
          aria-label={`${label} hex value`}
          spellCheck={false}
          className="w-[5.5rem] shrink-0 rounded-md border border-gray-300 px-2 py-1 font-mono text-xs uppercase text-gray-700"
        />
      </div>
      {showReadability && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs" role="status">
          {issue ? (
            <>
              <span className="text-amber-800">
                {issueLabel ?? 'Low contrast'} ({issue.ratio.toFixed(1)}:1)
              </span>
              <button
                type="button"
                onClick={() => onChange(issue.suggestion)}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-2 py-1 font-medium text-gray-800 hover:bg-gray-50"
              >
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: issue.suggestion }} aria-hidden />
                Use readable version
              </button>
            </>
          ) : (
            <span className="text-green-700">✓ Easy to read</span>
          )}
        </div>
      )}
    </div>
  );
}

function OptionalInkPicker({
  label,
  help,
  value,
  autoColor,
  issue,
  showReadability = true,
  onChange,
}: {
  label: string;
  help: string;
  value: string;
  autoColor: string;
  issue?: ThemeContrastIssue;
  showReadability?: boolean;
  onChange: (value: string) => void;
}) {
  const isCustom = Boolean(normalizeHexColor(value, ''));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-gray-700">{label}</p>
          <p className="text-[11px] text-gray-500">{help}</p>
        </div>
        <div className="inline-flex rounded-md border border-gray-200 bg-gray-100 p-0.5 text-xs shrink-0">
          <button
            type="button"
            aria-pressed={!isCustom}
            onClick={() => onChange('')}
            className={`rounded px-2 py-1 font-medium transition-colors ${!isCustom ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            Auto
          </button>
          <button
            type="button"
            aria-pressed={isCustom}
            onClick={() => onChange(isCustom ? value : autoColor)}
            className={`rounded px-2 py-1 font-medium transition-colors ${isCustom ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            Custom
          </button>
        </div>
      </div>
      {isCustom && (
        <ColorPicker
          label={label}
          help={showReadability ? 'Checked automatically against its background.' : 'Pick any exact hex color for this bar.'}
          value={value}
          issue={issue}
          issueLabel="Low text contrast"
          showReadability={showReadability}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function BannerEditor({
  toggleLabel,
  placeholder,
  banner,
  allowPlacement,
  onChange,
}: {
  toggleLabel: string;
  placeholder: string;
  banner: SiteAnnouncementContent;
  allowPlacement: boolean;
  onChange: (next: SiteAnnouncementContent) => void;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-3">
      <label className="flex items-center gap-2 text-sm font-medium text-gray-800">
        <input
          type="checkbox"
          checked={banner.enabled}
          onChange={(event) => onChange({ ...banner, enabled: event.target.checked })}
          className="h-4 w-4 rounded border-gray-300"
        />
        <span>{toggleLabel}</span>
      </label>

      {banner.enabled && (
        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Banner text</label>
            <input
              type="text"
              value={banner.text}
              onChange={(event) => onChange({ ...banner, text: event.target.value })}
              placeholder={placeholder}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          <div className={`grid grid-cols-1 gap-2 ${allowPlacement ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Motion</label>
              <select
                value={banner.style}
                onChange={(event) => onChange({ ...banner, style: event.target.value as AnnouncementStyle })}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
              >
                <option value="static">Static bar</option>
                <option value="marquee">Scrolling marquee</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Size</label>
              <select
                value={banner.size}
                onChange={(event) => onChange({ ...banner, size: event.target.value as AnnouncementSize })}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
              >
                <option value="compact">Compact ribbon</option>
                <option value="display">Large display</option>
              </select>
            </div>
            {allowPlacement && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Placement</label>
                <select
                  value={banner.placement === 'above-footer' ? 'below-header' : banner.placement}
                  onChange={(event) => onChange({ ...banner, placement: event.target.value as AnnouncementPlacement })}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="below-header">Below header</option>
                  <option value="top">Very top of page</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Background</label>
              <select
                value={banner.tone}
                onChange={(event) => onChange({ ...banner, tone: event.target.value as AnnouncementTone })}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
              >
                <option value="primary">Brand color</option>
                <option value="accent">Highlight color</option>
                <option value="surface">Muted canvas</option>
                <option value="custom">Custom color</option>
              </select>
            </div>
            {banner.style === 'marquee' && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Separator glyph</label>
                <input
                  type="text"
                  value={banner.separator}
                  onChange={(event) => onChange({ ...banner, separator: event.target.value })}
                  placeholder="✦"
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          {banner.tone === 'custom' && (
            <ColorPicker
              label="Banner background"
              help="Pick any exact banner background color."
              value={banner.customColor}
              showReadability={false}
              onChange={(customColor) => onChange({ ...banner, customColor })}
            />
          )}

          <OptionalInkPicker
            label="Banner text color"
            help="Auto picks high-contrast white or black, or choose any custom text color."
            value={banner.textColor}
            autoColor="#ffffff"
            showReadability={false}
            onChange={(textColor) => onChange({ ...banner, textColor })}
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Link URL (optional)</label>
              <input
                type="text"
                value={banner.linkHref}
                onChange={(event) => onChange({ ...banner, linkHref: event.target.value })}
                placeholder="/shop"
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Link label (optional)</label>
              <input
                type="text"
                value={banner.linkLabel}
                onChange={(event) => onChange({ ...banner, linkLabel: event.target.value })}
                placeholder="Shop now"
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type SiteAppearancePanelProps = {
  theme: SiteTheme;
  savedTheme: SiteTheme;
  onChange: (theme: SiteTheme) => void;
  announcement?: SiteAnnouncementContent;
  onAnnouncementChange?: (announcement: SiteAnnouncementContent) => void;
  footerBanner?: SiteAnnouncementContent;
  onFooterBannerChange?: (footerBanner: SiteAnnouncementContent) => void;
  footerContent?: SiteFooterContent;
  onFooterContentChange?: (footer: SiteFooterContent) => void;
  /** Optional 5th tab content (Studio identity, navigation, legal) to keep Design navigation flat. */
  identitySlot?: React.ReactNode;
  activeTab?: AppearanceTab;
  onTabChange?: (tab: AppearanceTab) => void;
  /** Portfolio images offered first when pulling colors from an artwork. */
  artworkChoices: Array<{ url: string; label: string }>;
};

export default function SiteAppearancePanel({
  theme,
  savedTheme,
  onChange,
  announcement,
  onAnnouncementChange,
  footerBanner,
  onFooterBannerChange,
  footerContent,
  onFooterContentChange,
  identitySlot,
  activeTab: controlledTab,
  onTabChange,
  artworkChoices,
}: SiteAppearancePanelProps) {
  const [internalTab, setInternalTab] = useState<AppearanceTab>('colors');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: AppearanceTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const [pickerOpen, setPickerOpen] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [swatchTarget, setSwatchTarget] = useState<SwatchTarget>('primary');
  const [paletteNote, setPaletteNote] = useState<string | null>(null);

  const tabs: Array<{ id: AppearanceTab; label: string }> = [
    { id: 'colors', label: 'Colors' },
    { id: 'type', label: 'Type' },
    { id: 'chrome', label: 'Header & Footer' },
    { id: 'cards', label: 'Photos & Motion' },
    ...(identitySlot ? [{ id: 'identity' as const, label: 'Identity & Nav' }] : []),
  ];

  const canvas = resolveThemeCanvas(theme);
  const fonts = resolveThemeFontIds(theme);
  const issues = themeContrastIssues(theme);
  const issueFor = (role: ThemeContrastIssue['role']) => issues.find((issue) => issue.role === role);
  const primaryIssue = issueFor('primary');
  const swatches = theme.artworkPalette.swatches;
  const changed = JSON.stringify(theme) !== JSON.stringify(savedTheme);
  const isDefault = JSON.stringify({ ...theme, artworkPalette: DEFAULT_SITE_THEME.artworkPalette })
    === JSON.stringify(DEFAULT_SITE_THEME);

  const resolvedHeaderBg = theme.headerTone === 'primary'
    ? theme.primaryColor
    : theme.headerTone === 'custom'
      ? theme.headerColor
      : canvas.page;
  const resolvedFooterBg = theme.footerTone === 'surface'
    ? canvas.muted
    : theme.footerTone === 'custom'
      ? theme.footerColor
      : theme.primaryColor;

  function update(patch: Partial<SiteTheme>) {
    onChange({ ...theme, ...patch });
  }

  async function matchArtwork(url: string) {
    setExtracting(true);
    setPaletteNote(null);
    try {
      const extracted = await extractSwatchesFromImageUrl(url);
      const suggestion = extracted
        ? suggestBrandColorsFromSwatches(extracted, theme.pageTone, theme.canvasColor)
        : null;
      if (!extracted || !suggestion) {
        setPaletteNote('Could not read colors from that image. Try one with richer color.');
        return;
      }
      update({ ...suggestion, artworkPalette: { image: url, swatches: extracted } });
      setPaletteNote('Sampled colors from your artwork. Choose a target below and tap any swatch.');
    } finally {
      setExtracting(false);
    }
  }

  function assignSwatch(swatch: string) {
    if (swatchTarget === 'canvas') {
      update({ pageTone: 'custom', canvasColor: swatch });
      setPaletteNote(null);
      return;
    }
    if (swatchTarget === 'text') {
      const readable = ensureContrast(swatch, canvas.page);
      update({ textColor: readable });
      setPaletteNote(sameColor(readable, swatch) ? null : 'Adjusted ink slightly so text stays readable on your canvas.');
      return;
    }
    if (swatchTarget === 'header') {
      update({ headerTone: 'custom', headerColor: swatch });
      setPaletteNote(null);
      return;
    }
    if (swatchTarget === 'footer') {
      update({ footerTone: 'custom', footerColor: swatch });
      setPaletteNote(null);
      return;
    }
    const readable = swatchTarget === 'accent'
      ? ensureContrast(swatch, canvas.page)
      : swatch;
    update(swatchTarget === 'primary' ? { primaryColor: readable } : { accentColor: readable });
    setPaletteNote(sameColor(readable, swatch) ? null : 'Adjusted slightly so text stays easy to read on your canvas.');
  }

  return (
    <div className="space-y-5">
      {/* Compact palette summary & quick reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex -space-x-1" aria-hidden="true">
            {[canvas.page, resolvedHeaderBg, theme.primaryColor, theme.accentColor, resolvedFooterBg].map((hex, index) => (
              <span
                key={`${hex}-${index}`}
                className="h-5 w-5 rounded-full border border-white shadow-sm ring-1 ring-black/10"
                style={{ backgroundColor: hex }}
              />
            ))}
          </span>
          <span className="text-xs text-gray-600 truncate">
            {SITE_FONTS[fonts.headingId].label}
            {fonts.bodyId !== fonts.headingId ? ` + ${SITE_FONTS[fonts.bodyId].label}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {changed && (
            <button
              type="button"
              onClick={() => {
                onChange(savedTheme);
                setPaletteNote(null);
              }}
              className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
            >
              Undo edits
            </button>
          )}
          {!isDefault && (
            <button
              type="button"
              onClick={() => {
                onChange({ ...DEFAULT_SITE_THEME, artworkPalette: theme.artworkPalette });
                setPaletteNote(null);
              }}
              className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Single flat tab strip for every site-wide design & identity control */}
      <div
        role="tablist"
        aria-label="Site design controls"
        className={`grid grid-cols-2 gap-1 rounded-lg border border-gray-200 bg-gray-100 p-1 ${
          tabs.length === 5 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
        }`}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'colors' && (
        <div className="space-y-6">
          <Group
            title="Page canvas"
            hint="Pick any background color for your site. Individual pages can also override this in their page editor."
          >
            <ColorPicker
              label="Canvas background"
              help="Text, borders, and form surfaces adapt automatically unless overridden below."
              value={canvas.page}
              showReadability={false}
              onChange={(canvasColor) => update({ pageTone: 'custom', canvasColor })}
            />
          </Group>

          <Group title="Brand & highlight colors">
            <div className="space-y-3">
              <ColorPicker
                label="Brand color"
                help="Buttons, active filters, badges, and key actions. Button text picks light or dark automatically."
                value={theme.primaryColor}
                issue={primaryIssue}
                issueLabel={primaryIssue?.reason === 'canvas' ? 'Low contrast on canvas' : 'Low button contrast'}
                onChange={(primaryColor) => update({ primaryColor })}
              />
              <ColorPicker
                label="Highlight color"
                help="Expressive headings, secondary headline lines, and accents."
                value={theme.accentColor}
                issue={issueFor('accent')}
                issueLabel="Low contrast on canvas"
                onChange={(accentColor) => update({ accentColor })}
              />
            </div>

            <div className="pt-2 space-y-4">
              <OptionalInkPicker
                label="Body text ink"
                help="Use automatic high-contrast text, or pick any custom ink color."
                value={theme.textColor}
                autoColor={canvas.ink}
                issue={issueFor('text')}
                onChange={(textColor) => update({ textColor })}
              />

              <div>
                <p className="text-xs font-medium text-gray-700 mb-2">Heading &amp; card price color</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'ink', label: 'Match body ink' },
                      { value: 'primary', label: 'Brand color' },
                      { value: 'accent', label: 'Highlight color' },
                    ] as Array<{ value: HeadingColorMode; label: string }>
                  ).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={theme.headingColorMode === option.value}
                      onClick={() => update({ headingColorMode: option.value })}
                      className={`${choiceClass(theme.headingColorMode === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Group>

          <Group
            title="Pull colors from an artwork"
            hint="Sample your own work and tap any swatch to color any area of your site."
          >
            <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-gray-600">
                  {swatches.length > 0 ? 'Select a target below and tap a swatch.' : 'Choose an image from your portfolio or uploads.'}
                </span>
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => setPickerOpen(true)}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                >
                  {extracting ? 'Sampling…' : swatches.length > 0 ? 'Pick another image' : 'Choose artwork'}
                </button>
              </div>

              {swatches.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Apply sampled swatch to">
                    {(
                      [
                        { id: 'primary', label: 'Brand' },
                        { id: 'accent', label: 'Highlight' },
                        { id: 'canvas', label: 'Canvas' },
                        { id: 'text', label: 'Body ink' },
                        { id: 'header', label: 'Header' },
                        { id: 'footer', label: 'Footer' },
                      ] as Array<{ id: SwatchTarget; label: string }>
                    ).map((target) => (
                      <button
                        key={target.id}
                        type="button"
                        aria-pressed={swatchTarget === target.id}
                        onClick={() => setSwatchTarget(target.id)}
                        className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                          swatchTarget === target.id
                            ? 'bg-gray-900 text-white'
                            : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {target.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {swatches.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => assignSwatch(swatch)}
                        aria-label={`Apply ${swatch} to ${swatchTarget}`}
                        title={`Apply ${swatch} to ${swatchTarget}`}
                        className="h-9 w-9 rounded-full border border-black/15 shadow-sm transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900"
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {paletteNote && (
                <p className="text-xs text-gray-700" role="status">{paletteNote}</p>
              )}
            </div>
          </Group>
        </div>
      )}

      {activeTab === 'type' && (
        <div className="space-y-6">
          <Group
            title="Heading typeface"
            hint="Used for your studio name, banners, and main page headings."
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SITE_FONT_VALUES.map((fontId: SiteFontId) => {
                const font = SITE_FONTS[fontId];
                const selected = fonts.headingId === fontId;
                return (
                  <button
                    key={fontId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => update({ headingFont: fontId })}
                    className={`${choiceClass(selected)} p-2.5`}
                  >
                    <p
                      className="text-lg font-medium text-gray-900 leading-tight"
                      style={{ fontFamily: font.stack }}
                    >
                      {font.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-500 line-clamp-1">{font.description}</p>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group
            title="Body typeface"
            hint="Used for subtitles, descriptions, navigation links, prices, and buttons."
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SITE_FONT_VALUES.map((fontId: SiteFontId) => {
                const font = SITE_FONTS[fontId];
                const selected = fonts.bodyId === fontId;
                return (
                  <button
                    key={fontId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => update({ bodyFont: fontId })}
                    className={`${choiceClass(selected)} p-2.5`}
                  >
                    <p
                      className="text-sm font-medium text-gray-900"
                      style={{ fontFamily: font.stack }}
                    >
                      {font.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-500 line-clamp-1">{font.description}</p>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group
            title="Heading weight & scale"
            hint="Choose light editorial serifs or bold poster weight, plus overall title size."
          >
            <div className="grid grid-cols-3 gap-2">
              {HEADING_WEIGHT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.headingWeight === option.value}
                  onClick={() => update({ headingWeight: option.value })}
                  className={`${choiceClass(theme.headingWeight === option.value)} p-2.5 text-center`}
                >
                  <span
                    className="block text-base text-gray-900"
                    style={{ fontFamily: fonts.heading, fontWeight: option.weight }}
                  >
                    Originals
                  </span>
                  <span className="mt-0.5 block text-[11px] text-gray-600">{option.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {HEADING_SCALE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.headingScale === option.value}
                  onClick={() => update({ headingScale: option.value })}
                  className={`${choiceClass(theme.headingScale === option.value)} p-2.5`}
                >
                  <p className="text-xs font-medium text-gray-900">{option.label}</p>
                  <p className="mt-0.5 text-[11px] text-gray-600">{option.description}</p>
                </button>
              ))}
            </div>
          </Group>

          <Group
            title="Heading case, card titles & nav"
            hint="Mix serif page headings with clean sans artwork titles, or keep everything matching."
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {HEADING_STYLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.headingStyle === option.value}
                  onClick={() => update({ headingStyle: option.value })}
                  className={`${choiceClass(theme.headingStyle === option.value)} p-2.5 text-center`}
                >
                  <span
                    className={`block text-sm font-medium text-gray-900 ${option.sampleClass}`}
                    style={{ fontFamily: fonts.heading }}
                  >
                    Originals
                  </span>
                  <span className="mt-0.5 block text-[11px] text-gray-600">{option.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'heading', label: 'Card titles: Heading font' },
                  { value: 'body', label: 'Card titles: Body font' },
                ] as Array<{ value: CardTitleFont; label: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.cardTitleFont === option.value}
                  onClick={() => update({ cardTitleFont: option.value })}
                  className={`${choiceClass(theme.cardTitleFont === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'normal', label: 'Normal navigation links' },
                  { value: 'uppercase', label: 'UPPERCASE navigation' },
                ] as Array<{ value: NavStyle; label: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.navStyle === option.value}
                  onClick={() => update({ navStyle: option.value })}
                  className={`${choiceClass(theme.navStyle === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </Group>
        </div>
      )}

      {activeTab === 'chrome' && (
        <div className="space-y-4">
          <EditorSection
            title="Header"
            description="Layout, colors, and navigation link states across the top bar."
            defaultOpen
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { value: 'split', label: 'Split bar', desc: 'Brand left, links right' },
                    { value: 'balanced', label: 'Balanced 3-col', desc: 'Links left, brand center' },
                    { value: 'centered', label: 'Centered stack', desc: 'Brand above links' },
                  ] as Array<{ value: HeaderLayout; label: string; desc: string }>
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme.headerLayout === option.value}
                    onClick={() => update({ headerLayout: option.value })}
                    className={`${choiceClass(theme.headerLayout === option.value)} p-3`}
                  >
                    <p className="text-sm font-medium text-gray-900">{option.label}</p>
                    <p className="mt-0.5 text-xs text-gray-600">{option.desc}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white p-2.5 text-xs font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={theme.showHeaderTagline}
                    onChange={(event) => update({ showHeaderTagline: event.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300"
                  />
                  <span>
                    Show tagline in header
                    <span className="block text-[11px] font-normal text-gray-500">
                      Under your studio name or logo.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white p-2.5 text-xs font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={theme.stickyHeader}
                    onChange={(event) => update({ stickyHeader: event.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300"
                  />
                  <span>
                    Keep header sticky
                    <span className="block text-[11px] font-normal text-gray-500">
                      Uncheck for tall mastheads.
                    </span>
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: 'surface', label: 'Match canvas' },
                    { value: 'primary', label: 'Brand color' },
                    { value: 'custom', label: 'Custom color' },
                  ] as Array<{ value: HeaderTone; label: string }>
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme.headerTone === option.value}
                    onClick={() => update({ headerTone: option.value })}
                    className={`${choiceClass(theme.headerTone === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {theme.headerTone === 'custom' && (
                <ColorPicker
                  label="Header background"
                  help="Links automatically switch to high-contrast ink unless customized below."
                  value={theme.headerColor}
                  showReadability={false}
                  onChange={(headerColor) => update({ headerColor })}
                />
              )}

              <OptionalInkPicker
                label="Header text ink"
                help="Override nav and brand text color."
                value={theme.headerTextColor}
                autoColor={canvas.ink}
                issue={issueFor('headerText')}
                onChange={(headerTextColor) => update({ headerTextColor })}
              />

              <OptionalInkPicker
                label="Active nav link color"
                help="Highlight the current page link in a custom color instead of an underline."
                value={theme.headerActiveColor}
                autoColor={theme.accentColor}
                showReadability={false}
                onChange={(headerActiveColor) => update({ headerActiveColor })}
              />
            </div>
          </EditorSection>

          <EditorSection
            title="Banners & decorative edges"
            description="Optional announcement ribbons, scrolling marquees, and scalloped or wave trims."
            defaultOpen={Boolean(announcement?.enabled || footerBanner?.enabled || theme.sectionEdge !== 'clean')}
          >
            <div className="space-y-5">
              {announcement && onAnnouncementChange && (
                <Group
                  title="Header banner / announcement ribbon"
                  hint="Optional display banner or scrolling ribbon at the top of every page."
                >
                  <BannerEditor
                    toggleLabel="Show top / below-header banner"
                    placeholder="New release live now"
                    banner={announcement}
                    allowPlacement
                    onChange={onAnnouncementChange}
                  />
                </Group>
              )}

              {footerBanner && onFooterBannerChange && (
                <Group
                  title="Above-footer marquee / ribbon"
                  hint="Optional scrolling ticker or statement strip right above your footer."
                >
                  <BannerEditor
                    toggleLabel="Show above-footer marquee / ribbon"
                    placeholder="Visit the shop or send a studio note"
                    banner={footerBanner}
                    allowPlacement={false}
                    onChange={(next) => onFooterBannerChange({ ...next, placement: 'above-footer' })}
                  />
                </Group>
              )}

              <Group
                title="Decorative divider edge"
                hint="Optional scalloped, wave, or bold stripe trim under your header and/or above your footer."
              >
                <div className="grid grid-cols-2 gap-2">
                  {EDGE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={theme.sectionEdge === option.value}
                      onClick={() => update({ sectionEdge: option.value })}
                      className={`${choiceClass(theme.sectionEdge === option.value)} p-3`}
                    >
                      <p className="text-sm font-medium text-gray-900">{option.label}</p>
                      <p className="mt-0.5 text-xs text-gray-600">{option.description}</p>
                    </button>
                  ))}
                </div>

                {theme.sectionEdge !== 'clean' && (
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-medium text-gray-700 mb-1.5">Where to show edge</p>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { value: 'header', label: 'Header only' },
                            { value: 'footer', label: 'Footer only' },
                            { value: 'both', label: 'Both' },
                          ] as Array<{ value: SectionEdgePlacement; label: string }>
                        ).map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={theme.sectionEdgePlacement === option.value}
                            onClick={() => update({ sectionEdgePlacement: option.value })}
                            className={`${choiceClass(theme.sectionEdgePlacement === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-700">Trim color</span>
                        {theme.sectionEdgeColor && (
                          <button
                            type="button"
                            onClick={() => update({ sectionEdgeColor: '' })}
                            className="text-xs font-medium text-gray-600 hover:text-gray-900 underline"
                          >
                            Match header/footer automatically
                          </button>
                        )}
                      </div>
                      <ColorPicker
                        label="Custom trim color (optional)"
                        help="Pick any contrasting color for the divider trim."
                        value={theme.sectionEdgeColor || resolvedHeaderBg}
                        showReadability={false}
                        onChange={(sectionEdgeColor) => update({ sectionEdgeColor })}
                      />
                    </div>
                  </div>
                )}
              </Group>
            </div>
          </EditorSection>

          <EditorSection
            id={cmsSectionElementId('identity', 'footer')}
            title="Footer"
            description="Layout, colors, visible sections, link headings, inline contact card, and optional feature callout."
            defaultOpen
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'columns', label: 'Multi-column', desc: 'Bio left, link columns right' },
                    { value: 'centered', label: 'Centered boutique', desc: 'Stacked name, links & icons' },
                  ] as Array<{ value: FooterLayout; label: string; desc: string }>
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme.footerLayout === option.value}
                    onClick={() => update({ footerLayout: option.value })}
                    className={`${choiceClass(theme.footerLayout === option.value)} p-3`}
                  >
                    <p className="text-sm font-medium text-gray-900">{option.label}</p>
                    <p className="mt-0.5 text-xs text-gray-600">{option.desc}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: 'primary', label: 'Brand color' },
                    { value: 'surface', label: 'Match canvas' },
                    { value: 'custom', label: 'Custom color' },
                  ] as Array<{ value: FooterTone; label: string }>
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme.footerTone === option.value}
                    onClick={() => update({ footerTone: option.value })}
                    className={`${choiceClass(theme.footerTone === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {theme.footerTone === 'custom' && (
                <ColorPicker
                  label="Footer background"
                  help="Footer links adapt for contrast automatically unless customized below."
                  value={theme.footerColor}
                  showReadability={false}
                  onChange={(footerColor) => update({ footerColor })}
                />
              )}

              <OptionalInkPicker
                label="Footer text ink"
                help="Override footer links and text color."
                value={theme.footerTextColor}
                autoColor={canvas.ink}
                issue={issueFor('footerText')}
                onChange={(footerTextColor) => update({ footerTextColor })}
              />

              {footerContent && onFooterContentChange && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-2.5">
                    <p className="text-xs font-semibold text-gray-800">Visible footer sections</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-start gap-2 text-xs font-medium text-gray-800">
                        <input
                          type="checkbox"
                          checked={footerContent.showBrandBlock ?? true}
                          onChange={(event) => onFooterContentChange({
                            ...footerContent,
                            showBrandBlock: event.target.checked,
                          })}
                          className="mt-0.5 h-4 w-4 rounded border-gray-300"
                        />
                        <span>Show brand &amp; socials column</span>
                      </label>

                      <label className="flex items-start gap-2 text-xs font-medium text-gray-800">
                        <input
                          type="checkbox"
                          checked={footerContent.showQuickLinks ?? true}
                          onChange={(event) => onFooterContentChange({
                            ...footerContent,
                            showQuickLinks: event.target.checked,
                          })}
                          className="mt-0.5 h-4 w-4 rounded border-gray-300"
                        />
                        <span>Show quick links column</span>
                      </label>

                      <label className="flex items-start gap-2 text-xs font-medium text-gray-800">
                        <input
                          type="checkbox"
                          checked={footerContent.showLegal ?? true}
                          onChange={(event) => onFooterContentChange({
                            ...footerContent,
                            showLegal: event.target.checked,
                          })}
                          className="mt-0.5 h-4 w-4 rounded border-gray-300"
                        />
                        <span>Show legal links column</span>
                      </label>

                      <label className="flex items-start gap-2 text-xs font-medium text-gray-800">
                        <input
                          type="checkbox"
                          checked={Boolean(footerContent.showContactDetails)}
                          onChange={(event) => onFooterContentChange({
                            ...footerContent,
                            showContactDetails: event.target.checked,
                          })}
                          className="mt-0.5 h-4 w-4 rounded border-gray-300"
                        />
                        <span>
                          Show direct contact details
                          <span className="block text-[11px] font-normal text-gray-500">
                            Email, Instagram handle, and location.
                          </span>
                        </span>
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-3 border-t border-gray-200 pt-2.5 sm:grid-cols-2">
                      {(footerContent.showQuickLinks ?? true) && (
                        <label className="block text-xs font-medium text-gray-700">
                          Quick links heading
                          <input
                            type="text"
                            value={footerContent.quickLinksHeading ?? ''}
                            onChange={(event) => onFooterContentChange({
                              ...footerContent,
                              quickLinksHeading: event.target.value,
                            })}
                            className="mt-1 block h-9 w-full rounded-md border border-gray-300 bg-white px-2.5 text-sm text-gray-900"
                          />
                        </label>
                      )}
                      {(footerContent.showLegal ?? true) && (
                        <label className="block text-xs font-medium text-gray-700">
                          Legal heading
                          <input
                            type="text"
                            value={footerContent.legalHeading ?? ''}
                            onChange={(event) => onFooterContentChange({
                              ...footerContent,
                              legalHeading: event.target.value,
                            })}
                            className="mt-1 block h-9 w-full rounded-md border border-gray-300 bg-white px-2.5 text-sm text-gray-900"
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-3">
                    <label className="flex items-start gap-2 text-xs font-medium text-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(footerContent.quickContact?.show)}
                        onChange={(event) => onFooterContentChange({
                          ...footerContent,
                          quickContact: {
                            heading: footerContent.quickContact?.heading ?? '',
                            buttonLabel: footerContent.quickContact?.buttonLabel || 'Send',
                            cardColor: footerContent.quickContact?.cardColor ?? '',
                            show: event.target.checked,
                          },
                        })}
                        className="mt-0.5 h-4 w-4 rounded border-gray-300"
                      />
                      <span>
                        Show inline quick contact form in footer
                        <span className="block text-[11px] font-normal text-gray-500">
                          Adds a compact message form directly inside your footer.
                        </span>
                      </span>
                    </label>

                    {footerContent.quickContact?.show && (
                      <div className="space-y-3 pl-6">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Form heading</label>
                            <input
                              type="text"
                              value={footerContent.quickContact.heading}
                              onChange={(event) => onFooterContentChange({
                                ...footerContent,
                                quickContact: { ...footerContent.quickContact, heading: event.target.value },
                              })}
                              placeholder="Send a note"
                              className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Button label</label>
                            <input
                              type="text"
                              value={footerContent.quickContact.buttonLabel}
                              onChange={(event) => onFooterContentChange({
                                ...footerContent,
                                quickContact: { ...footerContent.quickContact, buttonLabel: event.target.value },
                              })}
                              placeholder="Send"
                              className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>

                        <OptionalInkPicker
                          label="Form card background"
                          help="Use subtle tinted footer surface, or pick a bold contrasting card color."
                          value={footerContent.quickContact.cardColor || ''}
                          autoColor={theme.primaryColor}
                          showReadability={false}
                          onChange={(cardColor) => onFooterContentChange({
                            ...footerContent,
                            quickContact: { ...footerContent.quickContact, cardColor },
                          })}
                        />
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-3">
                    <label className="flex items-start gap-2 text-xs font-medium text-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(footerContent.extraColumn.show)}
                        onChange={(event) => onFooterContentChange({
                          ...footerContent,
                          extraColumn: { ...footerContent.extraColumn, show: event.target.checked },
                        })}
                        className="mt-0.5 h-4 w-4 rounded border-gray-300"
                      />
                      <span>
                        Show footer feature callout block
                        <span className="block text-[11px] font-normal text-gray-500">
                          Add an image badge, club promo, or studio hours beside your contact details.
                        </span>
                      </span>
                    </label>

                    {footerContent.extraColumn.show && (
                      <div className="space-y-3 pl-6">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Callout heading</label>
                            <input
                              type="text"
                              value={footerContent.extraColumn.heading}
                              onChange={(event) => onFooterContentChange({
                                ...footerContent,
                                extraColumn: { ...footerContent.extraColumn, heading: event.target.value },
                              })}
                              placeholder="Optional heading"
                              className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Image crop</label>
                            <select
                              value={footerContent.extraColumn.imageShape || 'rounded'}
                              onChange={(event) => onFooterContentChange({
                                ...footerContent,
                                extraColumn: {
                                  ...footerContent.extraColumn,
                                  imageShape: event.target.value as 'rounded' | 'circle' | 'square',
                                },
                              })}
                              className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              <option value="rounded">Rounded rectangle</option>
                              <option value="circle">Circle badge</option>
                              <option value="square">Square</option>
                            </select>
                          </div>
                        </div>
                        <HtmlField
                          label="Callout text"
                          value={footerContent.extraColumn.bodyHtml}
                          onChange={(bodyHtml) => onFooterContentChange({
                            ...footerContent,
                            extraColumn: { ...footerContent.extraColumn, bodyHtml },
                          })}
                        />
                        <MediaImageField
                          label="Callout image (optional)"
                          value={footerContent.extraColumn.image || ''}
                          onChange={(image) => onFooterContentChange({
                            ...footerContent,
                            extraColumn: { ...footerContent.extraColumn, image },
                          })}
                          help="Displays beside or above your callout text and button."
                        />
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Button label (optional)</label>
                            <input
                              type="text"
                              value={footerContent.extraColumn.ctaLabel || ''}
                              onChange={(event) => onFooterContentChange({
                                ...footerContent,
                                extraColumn: { ...footerContent.extraColumn, ctaLabel: event.target.value },
                              })}
                              placeholder="Join now"
                              className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Button link</label>
                            <input
                              type="text"
                              value={footerContent.extraColumn.ctaHref || ''}
                              onChange={(event) => onFooterContentChange({
                                ...footerContent,
                                extraColumn: { ...footerContent.extraColumn, ctaHref: event.target.value },
                              })}
                              placeholder="/shop or https://..."
                              className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </EditorSection>
        </div>
      )}

      {activeTab === 'cards' && (
        <div className="space-y-6">
          <Group
            title="Corners & button shape"
            hint="Sets the overall shape language across cards, buttons, and inputs."
          >
            <div className="grid grid-cols-2 gap-2">
              {SHAPE_OPTIONS.map((option) => {
                const selected = theme.cardStyle === option.value;
                const vars = SHAPE_VARIABLES[option.value];
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => update({ cardStyle: option.value })}
                    className={`${choiceClass(selected)} p-3`}
                  >
                    <div className="mb-2 flex items-center gap-2" aria-hidden="true">
                      <span
                        className="h-7 w-7 border border-gray-300 bg-gray-100"
                        style={{ borderRadius: vars['--radius-card'] }}
                      />
                      <span
                        className="h-5 w-12 bg-gray-900"
                        style={{ borderRadius: vars['--radius-button'] }}
                      />
                    </div>
                    <p className="text-sm font-medium text-gray-900">{option.label}</p>
                    <p className="mt-0.5 text-xs text-gray-600">{option.description}</p>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group
            title="Photo framing"
            hint="Shape artwork & product photos independently — crisp square, soft rounded, or sculptural arch tops."
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {IMAGE_SHAPE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.imageShape === option.value}
                  onClick={() => update({ imageShape: option.value })}
                  className={`${choiceClass(theme.imageShape === option.value)} p-2.5 text-center`}
                >
                  <span
                    className="mx-auto mb-1.5 block h-8 w-7 border border-gray-300 bg-gray-100"
                    style={{ borderRadius: option.radius }}
                    aria-hidden="true"
                  />
                  <span className="block text-xs font-medium text-gray-900">{option.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {PHOTO_FRAME_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.photoFrame === option.value}
                  onClick={() => update({ photoFrame: option.value })}
                  className={`${choiceClass(theme.photoFrame === option.value)} p-2.5`}
                >
                  <p className="text-xs font-medium text-gray-900">{option.label}</p>
                  <p className="mt-0.5 text-[11px] text-gray-600">{option.description}</p>
                </button>
              ))}
            </div>
          </Group>

          <Group
            title="Artwork & product cards"
            hint="Choose boxed gallery cards or open photos floating directly on your canvas."
          >
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'framed', label: 'Framed cards', desc: 'Elevated box with border' },
                  { value: 'open', label: 'Open / frameless', desc: 'Photos sit directly on canvas' },
                ] as Array<{ value: CardChrome; label: string; desc: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.cardChrome === option.value}
                  onClick={() => update({ cardChrome: option.value })}
                  className={`${choiceClass(theme.cardChrome === option.value)} p-3`}
                >
                  <p className="text-sm font-medium text-gray-900">{option.label}</p>
                  <p className="mt-0.5 text-xs text-gray-600">{option.desc}</p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'left', label: 'Left-aligned text' },
                  { value: 'center', label: 'Centered text' },
                ] as Array<{ value: CardAlign; label: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.cardAlign === option.value}
                  onClick={() => update({ cardAlign: option.value })}
                  className={`${choiceClass(theme.cardAlign === option.value)} px-3 py-2 text-center text-xs font-medium text-gray-900`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </Group>

          <Group
            title="Button style"
            hint="Change how primary call-to-action buttons feel across your shop and pages."
          >
            <div className="grid grid-cols-3 gap-2">
              {BUTTON_STYLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.buttonStyle === option.value}
                  onClick={() => update({ buttonStyle: option.value })}
                  className={`${choiceClass(theme.buttonStyle === option.value)} p-3`}
                >
                  <p className="text-sm font-medium text-gray-900">{option.label}</p>
                  <p className="mt-0.5 text-xs text-gray-600">{option.description}</p>
                </button>
              ))}
            </div>
          </Group>

          <Group
            title="Motion & hover feel"
            hint="Controls entrance reveals, card lift, photo zoom, and button feedback. Automatically respects reduced-motion."
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {MOTION_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.motion === option.value}
                  onClick={() => update({ motion: option.value })}
                  className={`${choiceClass(theme.motion === option.value)} p-3`}
                >
                  <p className="text-sm font-medium text-gray-900">{option.label}</p>
                  <p className="mt-0.5 text-xs text-gray-600">{option.description}</p>
                </button>
              ))}
            </div>
          </Group>

          <Group title="Page spacing">
            <div className="grid grid-cols-2 gap-2">
              {SPACING_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme.spacingDensity === option.value}
                  onClick={() => update({ spacingDensity: option.value })}
                  className={`${choiceClass(theme.spacingDensity === option.value)} p-3`}
                >
                  <p className="text-sm font-medium text-gray-900">{option.label}</p>
                  <p className="mt-0.5 text-xs text-gray-600">{option.description}</p>
                </button>
              ))}
            </div>
          </Group>
        </div>
      )}

      {activeTab === 'identity' && identitySlot}

      {pickerOpen && (
        <MediaPickerModal
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={(url) => {
            setPickerOpen(false);
            void matchArtwork(url);
          }}
          suggested={artworkChoices.length > 0 ? { heading: 'From your portfolio', items: artworkChoices } : undefined}
          title="Pick an artwork to sample colors from"
        />
      )}
    </div>
  );
}
