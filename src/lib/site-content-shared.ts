import { z } from 'zod';

export const SITE_CONTENT_KEYS = {
  identity: 'SITE_IDENTITY_JSON',
  home: 'PAGE_HOME_JSON',
  bio: 'PAGE_BIO_JSON',
  contact: 'PAGE_CONTACT_JSON',
  portfolio: 'PAGE_PORTFOLIO_JSON',
  shop: 'PAGE_SHOP_JSON',
  blog: 'PAGE_BLOG_JSON',
  customPages: 'SITE_CUSTOM_PAGES_JSON',
} as const;

/** Split plain textarea copy into paragraphs on blank lines while preserving intentional line breaks inside each paragraph. */
export function splitPlainParagraphs(text: string | null | undefined): string[] {
  if (!text) return [];
  const normalized = text.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  const paragraphs: string[] = [];
  let currentLines: string[] = [];

  for (const line of normalized.split('\n')) {
    if (line.trim() === '') {
      if (currentLines.length > 0) {
        paragraphs.push(currentLines.join('\n').trim());
        currentLines = [];
      }
    } else {
      currentLines.push(line);
    }
  }
  if (currentLines.length > 0) {
    paragraphs.push(currentLines.join('\n').trim());
  }
  return paragraphs;
}

export type SiteContentPage = keyof typeof SITE_CONTENT_KEYS;
export const SITE_CONTENT_PAGES = Object.keys(SITE_CONTENT_KEYS) as [SiteContentPage, ...SiteContentPage[]];

const optionalImage = z.string().default('');
export const heroCtaKeySchema = z.enum(['shop', 'portfolio', 'contact']);
export const heroHeightSchema = z.enum(['compact', 'full']);
export const heroImagePlacementSchema = z.enum(['inline', 'badge', 'background']);
export const heroImageFocusSchema = z.enum(['top', 'upper', 'center', 'bottom']);
export type HeroImageFocus = z.infer<typeof heroImageFocusSchema>;
export const FONT_PRESET_VALUES = ['system', 'serif', 'editorial', 'playful', 'modernist', 'expressive'] as const;
/** `modern` was a near-duplicate of `system` and is folded into it for stored themes. */
export const fontPresetSchema = z.preprocess(
  (value) => (value === 'modern' ? 'system' : value),
  z.enum(FONT_PRESET_VALUES),
);
export const cardStyleSchema = z.enum(['gallery', 'studio', 'bold', 'playful']);
export const spacingDensitySchema = z.enum(['comfortable', 'compact']);
export const pageToneSchema = z.enum(['soft', 'white', 'warm', 'blush', 'sage', 'ink', 'custom']);
export const headingColorModeSchema = z.enum(['ink', 'primary', 'accent']);
export const headingStyleSchema = z.enum(['normal', 'editorial', 'uppercase', 'lowercase']);
export const headingScaleSchema = z.enum(['compact', 'standard', 'display']);
export const headingWeightSchema = z.enum(['regular', 'semibold', 'bold']);
export const cardTitleFontSchema = z.enum(['heading', 'body']);
export const navStyleSchema = z.enum(['normal', 'uppercase']);
export const imageShapeSchema = z.enum(['theme', 'square', 'rounded', 'pill', 'arch']);
export const photoFrameSchema = z.enum(['none', 'thin', 'matte']);
export const photoShapeOverrideSchema = z.enum(['inherit', 'square', 'rounded', 'pill', 'arch']);
export const photoFrameOverrideSchema = z.enum(['inherit', 'none', 'thin', 'matte']);
export const photoAspectOverrideSchema = z.enum(['inherit', 'square', 'portrait', 'landscape', 'natural']);
export const photoFitOverrideSchema = z.enum(['inherit', 'cover', 'contain']);
export const customBlockTextScaleSchema = z.enum(['compact', 'standard', 'large']);
export const buttonStyleSchema = z.enum(['solid', 'outline', 'offset']);
export const cardChromeSchema = z.enum(['framed', 'open']);
export const cardAlignSchema = z.enum(['left', 'center']);
export const motionPresetSchema = z.enum(['still', 'subtle', 'playful']);
export const headerLayoutSchema = z.enum(['split', 'balanced', 'centered']);
export const headerToneSchema = z.enum(['surface', 'primary', 'custom']);
export const footerLayoutSchema = z.enum(['columns', 'centered']);
export const footerToneSchema = z.enum(['primary', 'surface', 'custom']);
export const sectionEdgeSchema = z.enum(['clean', 'bold-rule', 'wave', 'scallop']);
export const sectionEdgePlacementSchema = z.enum(['both', 'header', 'footer']);
export const shopFilterStyleSchema = z.enum(['sidebar', 'pills']);
export const addToCartStyleSchema = z.enum(['below', 'hover']);
export const announcementStyleSchema = z.enum(['static', 'marquee']);
export const announcementSizeSchema = z.enum(['compact', 'display']);
export const announcementToneSchema = z.enum(['primary', 'accent', 'surface', 'custom']);
export const announcementPlacementSchema = z.enum(['top', 'below-header', 'above-footer']);
export const productDetailLayoutSchema = z.enum(['standard', 'gallery-focus']);
export const featuredSelectionModeSchema = z.enum(['featured_flag', 'latest', 'manual']);
export const featuredSourceSchema = z.enum(['portfolio', 'shop']);
export const heroSurfaceSchema = z.enum(['tinted', 'canvas', 'brand', 'photo-strip']);
export const portfolioGridColumnsSchema = z.enum(['2', '3', '4']);
export const portfolioImageFitSchema = z.enum(['cover', 'contain']);
export const portfolioThumbAspectSchema = z.enum(['square', 'portrait', 'landscape', 'natural']);
export const homeLayoutTemplateSchema = z.enum(['classic', 'gallery-first', 'story-first']);

export type FontPreset = z.infer<typeof fontPresetSchema>;
export type CardStyle = z.infer<typeof cardStyleSchema>;
export type SpacingDensity = z.infer<typeof spacingDensitySchema>;
export type PageTone = z.infer<typeof pageToneSchema>;
export type HeadingColorMode = z.infer<typeof headingColorModeSchema>;
export type HeadingStyle = z.infer<typeof headingStyleSchema>;
export type HeadingScale = z.infer<typeof headingScaleSchema>;
export type HeadingWeight = z.infer<typeof headingWeightSchema>;
export type CardTitleFont = z.infer<typeof cardTitleFontSchema>;
export type NavStyle = z.infer<typeof navStyleSchema>;
export type ImageShape = z.infer<typeof imageShapeSchema>;
export type PhotoFrame = z.infer<typeof photoFrameSchema>;
export type PhotoShapeOverride = z.infer<typeof photoShapeOverrideSchema>;
export type PhotoFrameOverride = z.infer<typeof photoFrameOverrideSchema>;
export type PhotoAspectOverride = z.infer<typeof photoAspectOverrideSchema>;
export type PhotoFitOverride = z.infer<typeof photoFitOverrideSchema>;
export type CustomBlockTextScale = z.infer<typeof customBlockTextScaleSchema>;

export const PHOTO_SHAPE_OVERRIDE_OPTIONS: Array<{ value: PhotoShapeOverride; label: string }> = [
  { value: 'inherit', label: 'Match site' },
  { value: 'square', label: 'Square 90°' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'pill', label: 'Soft capsule' },
  { value: 'arch', label: 'Arch top' },
];

export const PHOTO_FRAME_OVERRIDE_OPTIONS: Array<{ value: PhotoFrameOverride; label: string }> = [
  { value: 'inherit', label: 'Match site' },
  { value: 'none', label: 'Borderless' },
  { value: 'thin', label: 'Hairline border' },
  { value: 'matte', label: 'Museum matte' },
];

export const PHOTO_ASPECT_OVERRIDE_OPTIONS: Array<{ value: PhotoAspectOverride; label: string }> = [
  { value: 'inherit', label: 'Match gallery / page' },
  { value: 'square', label: 'Square' },
  { value: 'portrait', label: 'Portrait (4:5)' },
  { value: 'landscape', label: 'Landscape (3:2)' },
  { value: 'natural', label: 'Natural height' },
];

export const PHOTO_FIT_OVERRIDE_OPTIONS: Array<{ value: PhotoFitOverride; label: string }> = [
  { value: 'inherit', label: 'Match page' },
  { value: 'cover', label: 'Fill frame (may crop)' },
  { value: 'contain', label: 'Show full artwork' },
];

/**
 * Resolves effective photo shape & frame across up to three layers:
 * individual item override -> section/page override -> site theme default.
 */
export function resolvePhotoPresentation(
  theme: Pick<SiteTheme, 'imageShape' | 'photoFrame'> | null | undefined,
  section?: { imageShape?: PhotoShapeOverride | null; photoFrame?: PhotoFrameOverride | null } | null,
  item?: { shape?: PhotoShapeOverride | null; frame?: PhotoFrameOverride | null; imageShape?: PhotoShapeOverride | null; photoFrame?: PhotoFrameOverride | null } | null,
): { shape: ImageShape; frame: PhotoFrame } {
  const itemShape = item?.shape ?? item?.imageShape;
  const itemFrame = item?.frame ?? item?.photoFrame;

  const shape: ImageShape =
    itemShape && itemShape !== 'inherit'
      ? itemShape
      : section?.imageShape && section.imageShape !== 'inherit'
        ? section.imageShape
        : theme?.imageShape ?? 'theme';

  const frame: PhotoFrame =
    itemFrame && itemFrame !== 'inherit'
      ? itemFrame
      : section?.photoFrame && section.photoFrame !== 'inherit'
        ? section.photoFrame
        : theme?.photoFrame ?? 'none';

  return { shape, frame };
}

/** Data attributes placed directly on `.brand-photo` / `.brand-card-media` containers for deterministic styling. */
export function photoPresentationAttrs(
  shape?: ImageShape | PhotoShapeOverride | null,
  frame?: PhotoFrame | PhotoFrameOverride | null,
): { 'data-photo-shape'?: ImageShape; 'data-photo-frame'?: PhotoFrame } {
  const attrs: { 'data-photo-shape'?: ImageShape; 'data-photo-frame'?: PhotoFrame } = {};
  if (shape && shape !== 'inherit') {
    attrs['data-photo-shape'] = shape;
  }
  if (frame && frame !== 'inherit') {
    attrs['data-photo-frame'] = frame;
  }
  return attrs;
}
export type ButtonStyle = z.infer<typeof buttonStyleSchema>;
export type CardChrome = z.infer<typeof cardChromeSchema>;
export type CardAlign = z.infer<typeof cardAlignSchema>;
export type MotionPreset = z.infer<typeof motionPresetSchema>;
export type HeaderLayout = z.infer<typeof headerLayoutSchema>;
export type HeaderTone = z.infer<typeof headerToneSchema>;
export type FooterLayout = z.infer<typeof footerLayoutSchema>;
export type FooterTone = z.infer<typeof footerToneSchema>;
export type SectionEdge = z.infer<typeof sectionEdgeSchema>;
export type SectionEdgePlacement = z.infer<typeof sectionEdgePlacementSchema>;
export type ShopFilterStyle = z.infer<typeof shopFilterStyleSchema>;
export type AddToCartStyle = z.infer<typeof addToCartStyleSchema>;
export type AnnouncementStyle = z.infer<typeof announcementStyleSchema>;
export type AnnouncementSize = z.infer<typeof announcementSizeSchema>;
export type AnnouncementTone = z.infer<typeof announcementToneSchema>;
export type AnnouncementPlacement = z.infer<typeof announcementPlacementSchema>;
export type ProductDetailLayout = z.infer<typeof productDetailLayoutSchema>;
export type FeaturedSelectionMode = z.infer<typeof featuredSelectionModeSchema>;
export type FeaturedSource = z.infer<typeof featuredSourceSchema>;
export type HeroSurface = z.infer<typeof heroSurfaceSchema>;
export type PortfolioGridColumns = z.infer<typeof portfolioGridColumnsSchema>;
export type PortfolioImageFit = z.infer<typeof portfolioImageFitSchema>;
export type PortfolioThumbAspect = z.infer<typeof portfolioThumbAspectSchema>;
export type HomeLayoutTemplate = z.infer<typeof homeLayoutTemplateSchema>;

export const HOME_SECTION_KEYS = ['hero', 'featured', 'about', 'blog', 'newsletter'] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];
export const HOME_BLOCK_PREFIX = 'block:' as const;
export type HomeBlockOrderKey = `${typeof HOME_BLOCK_PREFIX}${string}`;
export type HomeOrderItem = HomeSectionKey | HomeBlockOrderKey;

export function isHomeBlockOrderKey(value: unknown): value is HomeBlockOrderKey {
  return typeof value === 'string' && value.startsWith(HOME_BLOCK_PREFIX) && value.length > HOME_BLOCK_PREFIX.length;
}

export function homeBlockOrderKey(blockId: string): HomeBlockOrderKey {
  return `${HOME_BLOCK_PREFIX}${blockId}`;
}

export function homeBlockIdFromOrderKey(key: HomeOrderItem): string | null {
  return isHomeBlockOrderKey(key) ? key.slice(HOME_BLOCK_PREFIX.length) : null;
}

export const BIO_SECTION_KEYS = ['statement', 'background', 'achievements', 'studio', 'collections', 'cta'] as const;
export type BioSectionKey = (typeof BIO_SECTION_KEYS)[number];

const SANS_STACK = 'var(--font-inter), ui-sans-serif, system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
const GEOMETRIC_SANS_STACK = 'var(--font-dm-sans), var(--font-inter), ui-sans-serif, system-ui, sans-serif';
const GROTESK_STACK = 'var(--font-space-grotesk), var(--font-inter), ui-sans-serif, system-ui, sans-serif';
const SERIF_STACK = 'var(--font-source-serif), Georgia, "Times New Roman", serif';
const DISPLAY_SERIF_STACK = 'var(--font-fraunces), Georgia, "Times New Roman", serif';
const PLAYFAIR_STACK = 'var(--font-playfair), Georgia, "Times New Roman", serif';

/** Curated heading/body pairings; families are self-hosted via next/font in the root layout. */
export const FONT_PRESETS: Record<FontPreset, { label: string; description: string; body: string; heading: string }> = {
  system: {
    label: 'Clean',
    description: 'Modern sans-serif throughout',
    body: SANS_STACK,
    heading: SANS_STACK,
  },
  serif: {
    label: 'Classic',
    description: 'Book serif for headings and text',
    body: SERIF_STACK,
    heading: SERIF_STACK,
  },
  editorial: {
    label: 'Editorial',
    description: 'Soft display serif headings, clean text',
    body: SANS_STACK,
    heading: DISPLAY_SERIF_STACK,
  },
  playful: {
    label: 'Boutique',
    description: 'High-contrast serif headings, friendly geometric sans',
    body: GEOMETRIC_SANS_STACK,
    heading: PLAYFAIR_STACK,
  },
  modernist: {
    label: 'Modernist',
    description: 'Architectural gallery display with crisp body',
    body: SANS_STACK,
    heading: GROTESK_STACK,
  },
  expressive: {
    label: 'Studio Pop',
    description: 'Playful sculptural serif paired with geometric sans',
    body: GEOMETRIC_SANS_STACK,
    heading: DISPLAY_SERIF_STACK,
  },
};

export const SITE_FONT_VALUES = [
  'inter',
  'dm-sans',
  'space-grotesk',
  'source-serif',
  'playfair',
  'fraunces',
] as const;

export const siteFontIdSchema = z.enum(SITE_FONT_VALUES);
export type SiteFontId = z.infer<typeof siteFontIdSchema>;

export const siteFontChoiceSchema = z.union([z.literal('preset'), siteFontIdSchema]);
export type SiteFontChoice = z.infer<typeof siteFontChoiceSchema>;

export const SITE_FONTS: Record<SiteFontId, { label: string; description: string; stack: string }> = {
  inter: {
    label: 'Inter',
    description: 'Clean contemporary sans',
    stack: SANS_STACK,
  },
  'dm-sans': {
    label: 'DM Sans',
    description: 'Friendly geometric sans',
    stack: GEOMETRIC_SANS_STACK,
  },
  'space-grotesk': {
    label: 'Space Grotesk',
    description: 'Modernist gallery sans',
    stack: GROTESK_STACK,
  },
  'source-serif': {
    label: 'Source Serif',
    description: 'Classic book serif',
    stack: SERIF_STACK,
  },
  playfair: {
    label: 'Playfair Display',
    description: 'High-contrast editorial serif',
    stack: PLAYFAIR_STACK,
  },
  fraunces: {
    label: 'Fraunces',
    description: 'Warm sculptural display serif',
    stack: DISPLAY_SERIF_STACK,
  },
};

export const FONT_PRESET_FONT_IDS: Record<FontPreset, { heading: SiteFontId; body: SiteFontId }> = {
  system: { heading: 'inter', body: 'inter' },
  serif: { heading: 'source-serif', body: 'source-serif' },
  editorial: { heading: 'fraunces', body: 'inter' },
  playful: { heading: 'playfair', body: 'dm-sans' },
  modernist: { heading: 'space-grotesk', body: 'inter' },
  expressive: { heading: 'fraunces', body: 'dm-sans' },
};

export function resolveThemeFontIds(theme: {
  fontPreset: FontPreset;
  headingFont?: SiteFontChoice;
  bodyFont?: SiteFontChoice;
}): { headingId: SiteFontId; bodyId: SiteFontId; heading: string; body: string } {
  const preset = FONT_PRESET_FONT_IDS[theme.fontPreset] ?? FONT_PRESET_FONT_IDS.system;
  const headingId: SiteFontId = theme.headingFont && theme.headingFont !== 'preset' ? theme.headingFont : preset.heading;
  const bodyId: SiteFontId = theme.bodyFont && theme.bodyFont !== 'preset' ? theme.bodyFont : preset.body;
  return {
    headingId,
    bodyId,
    heading: SITE_FONTS[headingId].stack,
    body: SITE_FONTS[bodyId].stack,
  };
}

export const PAGE_TONES: Record<Exclude<PageTone, 'custom'>, {
  label: string;
  description: string;
  page: string;
  muted: string;
  sunken: string;
}> = {
  soft: {
    label: 'Soft gray',
    description: 'White pages with quiet gray bands',
    page: '#ffffff',
    muted: '#f9fafb',
    sunken: '#f3f4f6',
  },
  white: {
    label: 'Gallery white',
    description: 'All white — the art carries the color',
    page: '#ffffff',
    muted: '#ffffff',
    sunken: '#f5f5f5',
  },
  warm: {
    label: 'Warm paper',
    description: 'Cream paper tones, like a print studio',
    page: '#fbf8f3',
    muted: '#f4eee4',
    sunken: '#ebe2d3',
  },
  blush: {
    label: 'Studio pink',
    description: 'Playful pastel blush canvas',
    page: '#ffb6de',
    muted: '#f6a2d0',
    sunken: '#eb8ec2',
  },
  sage: {
    label: 'Botanical sage',
    description: 'Soft studio green with warm depth',
    page: '#eef3eb',
    muted: '#e3ebdf',
    sunken: '#d5e1cf',
  },
  ink: {
    label: 'Dark gallery',
    description: 'Deep charcoal walls for luminous work',
    page: '#141312',
    muted: '#1d1b19',
    sunken: '#262320',
  },
};

function isHomeSectionKey(value: unknown): value is HomeSectionKey {
  return typeof value === 'string' && (HOME_SECTION_KEYS as readonly string[]).includes(value);
}

function isValidHexColor(value: string): boolean {
  if (value.length !== 7 || value[0] !== '#') return false;
  for (let index = 1; index < value.length; index += 1) {
    const char = value[index].toLowerCase();
    if (!((char >= '0' && char <= '9') || (char >= 'a' && char <= 'f'))) return false;
  }
  return true;
}

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return isValidHexColor(trimmed) ? trimmed : fallback;
}

function hexChannel(hex: string, start: number): number {
  const normalized = normalizeHexColor(hex, '#000000');
  return parseInt(normalized.slice(start, start + 2), 16);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  return {
    r: hexChannel(hex, 1),
    g: hexChannel(hex, 3),
    b: hexChannel(hex, 5),
  };
}

function sRgbChannelToLinear(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * sRgbChannelToLinear(r)
    + 0.7152 * sRgbChannelToLinear(g)
    + 0.0722 * sRgbChannelToLinear(b)
  );
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const foreground = relativeLuminance(foregroundHex);
  const background = relativeLuminance(backgroundHex);
  const lighter = Math.max(foreground, background);
  const darker = Math.min(foreground, background);
  return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG AA for normal-size text. */
export const MIN_TEXT_CONTRAST = 4.5;

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (channel: number) => Math.min(255, Math.max(0, Math.round(channel)));
  return `#${((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b)).toString(16).slice(1)}`;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h / 6, s, l };
}

function hslToHex(h: number, s: number, l: number): string {
  if (s === 0) return rgbToHex(l * 255, l * 255, l * 255);
  const hueToChannel = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return rgbToHex(
    hueToChannel(p, q, h + 1 / 3) * 255,
    hueToChannel(p, q, h) * 255,
    hueToChannel(p, q, h - 1 / 3) * 255,
  );
}

/** Picks whichever high-contrast neutral ink reads best on `backgroundHex`. */
export function bestInkForBackground(backgroundHex: string): '#ffffff' | '#111827' {
  const normalized = normalizeHexColor(backgroundHex, '#ffffff');
  const whiteRatio = contrastRatio('#ffffff', normalized);
  const darkRatio = contrastRatio('#111827', normalized);
  // Saturated crimson/magenta/cobalt hues read much more cleanly with crisp white
  // ink once white meets large/UI contrast (>= 3.5:1), even when WCAG luminance puts
  // near-black marginally ahead.
  if (relativeLuminance(normalized) < 0.25 && whiteRatio >= 3.5) {
    return '#ffffff';
  }
  return whiteRatio >= darkRatio ? '#ffffff' : '#111827';
}

export type ResolvedCanvasSurface = {
  page: string;
  muted: string;
  sunken: string;
  elevated: string;
  isDark: boolean;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  border: string;
};

function mixHex(foregroundHex: string, backgroundHex: string, weight: number): string {
  const fg = hexToRgb(foregroundHex);
  const bg = hexToRgb(backgroundHex);
  const clamped = Math.min(1, Math.max(0, weight));
  return rgbToHex(
    fg.r * (1 - clamped) + bg.r * clamped,
    fg.g * (1 - clamped) + bg.g * clamped,
    fg.b * (1 - clamped) + bg.b * clamped,
  );
}

/**
 * Resolves the full harmonized surface + ink + border palette for any pageTone (including custom hex
 * and optional custom body text ink).
 */
export function resolveThemeCanvas(
  theme: Pick<SiteTheme, 'pageTone'> & { canvasColor?: string; textColor?: string },
): ResolvedCanvasSurface {
  const toneKey = theme.pageTone ?? 'soft';
  const preset = toneKey !== 'custom' ? PAGE_TONES[toneKey] : null;
  const page = preset
    ? preset.page
    : normalizeHexColor(theme.canvasColor, '#ffffff').toLowerCase();
  const lum = relativeLuminance(page);
  const isDark = lum < 0.18;
  const { h, s, l } = hexToHsl(page);

  let muted: string;
  let sunken: string;
  if (preset) {
    muted = preset.muted;
    sunken = preset.sunken;
  } else if (isDark) {
    muted = hslToHex(h, Math.min(s, 0.35), Math.min(0.95, l + 0.04));
    sunken = hslToHex(h, Math.min(s, 0.35), Math.min(0.95, l + 0.08));
  } else if (l >= 0.94) {
    muted = hslToHex(h, Math.min(s, 0.25), Math.max(0.05, l - 0.025));
    sunken = hslToHex(h, Math.min(s, 0.25), Math.max(0.05, l - 0.05));
  } else {
    muted = hslToHex(h, s, Math.max(0.08, l - 0.055));
    sunken = hslToHex(h, s, Math.max(0.06, l - 0.105));
  }

  let elevated: string;
  let ink: string;
  let inkMuted: string;
  let inkSubtle: string;
  let border: string;

  if (isDark) {
    elevated = hslToHex(h, Math.min(s, 0.3), Math.min(0.95, l + 0.06));
    ink = '#f7f5f2';
    inkMuted = '#d1cdc7';
    inkSubtle = '#a6a09a';
    border = hslToHex(h, Math.min(s, 0.25), Math.min(0.9, l + 0.14));
  } else if (toneKey === 'white' || toneKey === 'soft' || toneKey === 'warm' || l >= 0.93) {
    elevated = '#ffffff';
    ink = '#111827';
    inkMuted = '#4b5563';
    inkSubtle = '#6b7280';
    border = toneKey === 'warm' ? '#e5dccd' : '#e5e7eb';
  } else {
    const prefersWhiteInk = contrastRatio('#ffffff', page) > contrastRatio('#171717', page);
    elevated = prefersWhiteInk
      ? hslToHex(h, Math.min(s, 0.45), Math.max(0.06, l - 0.08))
      : hslToHex(h, Math.min(s, 0.38), Math.min(0.985, l + 0.16));
    ink = prefersWhiteInk ? '#ffffff' : '#171717';
    inkMuted = prefersWhiteInk
      ? '#f3f4f6'
      : ensureContrast(hslToHex(h, Math.min(s * 0.45, 0.28), 0.24), page, MIN_TEXT_CONTRAST);
    inkSubtle = prefersWhiteInk
      ? '#e5e7eb'
      : ensureContrast(hslToHex(h, Math.min(s * 0.4, 0.25), 0.3), page, MIN_TEXT_CONTRAST);
    border = prefersWhiteInk
      ? hslToHex(h, Math.min(s * 0.5, 0.35), Math.min(0.92, l + 0.18))
      : hslToHex(h, Math.min(s * 0.65, 0.45), Math.max(0.18, l - 0.16));
  }

  const customInk = normalizeHexColor(theme.textColor, '').toLowerCase();
  if (customInk) {
    ink = customInk;
    if (contrastRatio(customInk, elevated) < contrastRatio(customInk, page)) {
      const inkIsLight = relativeLuminance(customInk) > 0.5;
      elevated = inkIsLight
        ? mixHex(page, '#000000', 0.08)
        : mixHex(page, '#ffffff', 0.85);
    }
    if (contrastRatio(customInk, page) >= MIN_TEXT_CONTRAST) {
      inkMuted = ensureContrast(mixHex(customInk, page, 0.18), page, MIN_TEXT_CONTRAST);
      inkSubtle = ensureContrast(mixHex(customInk, page, 0.3), page, MIN_TEXT_CONTRAST);
    } else {
      inkMuted = mixHex(customInk, page, 0.12);
      inkSubtle = mixHex(customInk, page, 0.24);
    }
  }

  return { page, muted, sunken, elevated, isDark, ink, inkMuted, inkSubtle, border };
}

/**
 * Adjusts a color's lightness (keeping hue and saturation) just until it reaches the target
 * contrast against `background`. Darkens against light surfaces and lightens against dark surfaces.
 */
export function ensureContrast(hex: string, background: string, minRatio = MIN_TEXT_CONTRAST): string {
  const normalized = normalizeHexColor(hex, '#000000').toLowerCase();
  if (contrastRatio(normalized, background) >= minRatio) return normalized;
  const { h, s, l } = hexToHsl(normalized);
  const darkBackground = relativeLuminance(background) < 0.2;
  if (darkBackground) {
    for (let lightness = l; lightness <= 1; lightness += 0.01) {
      const candidate = hslToHex(h, s, Math.min(1, lightness));
      if (contrastRatio(candidate, background) >= minRatio) return candidate;
    }
    return '#ffffff';
  }
  for (let lightness = l; lightness > 0; lightness -= 0.01) {
    const candidate = hslToHex(h, s, lightness);
    if (contrastRatio(candidate, background) >= minRatio) return candidate;
  }
  return '#000000';
}

export type ThemeContrastIssue = {
  role: 'primary' | 'accent' | 'text' | 'headerText' | 'footerText';
  reason?: 'button' | 'canvas' | 'text';
  ratio: number;
  suggestion: string;
};

/**
 * Checks readable contrast for brand, highlight, and any custom text inks against their actual surfaces.
 * Buttons automatically pick white or dark ink (`bestInkForBackground`), so primary is verified for both
 * button legibility and UI/link visibility on light canvases.
 */
export function themeContrastIssues(
  theme: Pick<SiteTheme, 'primaryColor' | 'accentColor' | 'pageTone'> & {
    canvasColor?: string;
    textColor?: string;
    headerTone?: HeaderTone;
    headerColor?: string;
    headerTextColor?: string;
    footerTone?: FooterTone;
    footerColor?: string;
    footerTextColor?: string;
  },
): ThemeContrastIssue[] {
  const canvas = resolveThemeCanvas(theme);
  const page = canvas.page;
  const primary = normalizeHexColor(theme.primaryColor, DEFAULT_THEME_PRIMARY);
  const issues: ThemeContrastIssue[] = [];

  const buttonInk = bestInkForBackground(primary);
  const primaryButtonRatio = contrastRatio(buttonInk, primary);
  const primaryPageRatio = contrastRatio(primary, page);
  if (primaryButtonRatio < 3.5) {
    issues.push({
      role: 'primary',
      reason: 'button',
      ratio: primaryButtonRatio,
      suggestion: ensureContrast(primary, buttonInk),
    });
  } else if (!canvas.isDark && primaryPageRatio < 3) {
    issues.push({
      role: 'primary',
      reason: 'canvas',
      ratio: primaryPageRatio,
      suggestion: ensureContrast(primary, page),
    });
  }

  const accentRatio = contrastRatio(theme.accentColor, page);
  if (accentRatio < MIN_TEXT_CONTRAST) {
    issues.push({ role: 'accent', reason: 'text', ratio: accentRatio, suggestion: ensureContrast(theme.accentColor, page) });
  }

  const customText = normalizeHexColor(theme.textColor, '');
  if (customText) {
    const ratio = contrastRatio(customText, page);
    if (ratio < MIN_TEXT_CONTRAST) {
      issues.push({ role: 'text', reason: 'text', ratio, suggestion: ensureContrast(customText, page) });
    }
  }

  const customHeaderText = normalizeHexColor(theme.headerTextColor, '');
  if (customHeaderText) {
    const headerBg =
      theme.headerTone === 'primary'
        ? primary
        : theme.headerTone === 'custom'
          ? normalizeHexColor(theme.headerColor, page)
          : page;
    const ratio = contrastRatio(customHeaderText, headerBg);
    if (ratio < MIN_TEXT_CONTRAST) {
      issues.push({ role: 'headerText', reason: 'text', ratio, suggestion: ensureContrast(customHeaderText, headerBg) });
    }
  }

  const customFooterText = normalizeHexColor(theme.footerTextColor, '');
  if (customFooterText) {
    const footerBg =
      theme.footerTone === 'surface'
        ? canvas.muted
        : theme.footerTone === 'custom'
          ? normalizeHexColor(theme.footerColor, primary)
          : primary;
    const ratio = contrastRatio(customFooterText, footerBg);
    if (ratio < MIN_TEXT_CONTRAST) {
      issues.push({ role: 'footerText', reason: 'text', ratio, suggestion: ensureContrast(customFooterText, footerBg) });
    }
  }

  return issues;
}

/** Returns the theme with any low-contrast brand or custom ink colors adjusted to pass AA. */
export function withReadableBrandColors<
  T extends Pick<SiteTheme, 'primaryColor' | 'accentColor' | 'pageTone'> & {
    canvasColor?: string;
    textColor?: string;
    headerTone?: HeaderTone;
    headerColor?: string;
    headerTextColor?: string;
    footerTone?: FooterTone;
    footerColor?: string;
    footerTextColor?: string;
  },
>(theme: T): T {
  const issues = themeContrastIssues(theme);
  if (issues.length === 0) return theme;
  const next: T = { ...theme };
  for (const issue of issues) {
    if (issue.role === 'primary') next.primaryColor = issue.suggestion;
    if (issue.role === 'accent') next.accentColor = issue.suggestion;
    if (issue.role === 'text') next.textColor = issue.suggestion;
    if (issue.role === 'headerText') next.headerTextColor = issue.suggestion;
    if (issue.role === 'footerText') next.footerTextColor = issue.suggestion;
  }
  return next;
}

/**
 * Suggests brand colors from artwork swatches: the deepest color carries buttons and the
 * footer; the most vivid of the rest that is already near-readable becomes the highlight
 * (pale colors darken into mud). Both are then adjusted just enough to pass contrast.
 */
export function suggestBrandColorsFromSwatches(
  swatches: string[],
  pageTone: PageTone = 'soft',
  canvasColor = '#ffffff',
): { primaryColor: string; accentColor: string } | null {
  const colors = normalizeSwatches(swatches);
  if (colors.length === 0) return null;
  const primary = [...colors].sort((left, right) => relativeLuminance(left) - relativeLuminance(right))[0];
  const page = resolveThemeCanvas({ pageTone, canvasColor }).page;
  const rest = colors.filter((color) => color !== primary);
  const nearReadable = rest.filter((color) => contrastRatio(color, page) >= 3);
  const pool = nearReadable.length > 0 ? nearReadable : rest;
  const accent = pool.length > 0
    ? pool.reduce((best, color) => (hexToHsl(color).s > hexToHsl(best).s ? color : best))
    : primary;
  const readable = withReadableBrandColors({ primaryColor: primary, accentColor: accent, pageTone, canvasColor });
  return { primaryColor: readable.primaryColor, accentColor: readable.accentColor };
}

/** One radius vocabulary for cards, buttons, and fields so the site reads as one shape. */
export const SHAPE_VARIABLES: Record<CardStyle, Record<string, string>> = {
  gallery: {
    '--radius-card': '0px',
    '--radius-button': '0px',
    '--radius-input': '0px',
    '--shadow-card': 'none',
    '--card-border-width': '0px',
    '--card-border-color': 'transparent',
  },
  studio: {
    '--radius-card': '0.5rem',
    '--radius-button': '0.5rem',
    '--radius-input': '0.375rem',
    '--shadow-card': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    '--card-border-width': '1px',
    '--card-border-color': 'var(--color-border)',
  },
  bold: {
    '--radius-card': '0.75rem',
    '--radius-button': '9999px',
    '--radius-input': '0.75rem',
    '--shadow-card': '0 4px 6px -1px rgb(0 0 0 / 0.1)',
    '--card-border-width': '2px',
    '--card-border-color': 'var(--color-border)',
  },
  playful: {
    '--radius-card': '1.5rem',
    '--radius-button': '9999px',
    '--radius-input': '1rem',
    '--shadow-card': '0 8px 20px -6px rgb(0 0 0 / 0.1)',
    '--card-border-width': '1px',
    '--card-border-color': 'var(--color-border)',
  },
};

/** Neutral product defaults — artists brand via looks, palettes, or Match an artwork. */
export const DEFAULT_THEME_PRIMARY = '#111827';
export const DEFAULT_THEME_ACCENT = '#374151';

/** Darken a #RRGGBB color by a 0–255 RGB delta (negative values lighten). */
export function adjustHexRgb(hex: string, delta: number): string {
  const normalized = normalizeHexColor(hex, DEFAULT_THEME_PRIMARY);
  const parsed = parseInt(normalized.slice(1), 16);
  const clamp = (channel: number) => Math.min(255, Math.max(0, channel));
  const r = clamp(((parsed >> 16) & 0xff) + delta);
  const g = clamp(((parsed >> 8) & 0xff) + delta);
  const b = clamp((parsed & 0xff) + delta);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export const DEFAULT_THEME_PRIMARY_HOVER = adjustHexRgb(DEFAULT_THEME_PRIMARY, -20);

function isBioSectionKey(value: unknown): value is BioSectionKey {
  return typeof value === 'string' && (BIO_SECTION_KEYS as readonly string[]).includes(value);
}

export function normalizeBioSectionOrder(value: unknown): BioSectionKey[] {
  const incoming = Array.isArray(value) ? value : [];
  const order: BioSectionKey[] = [];

  for (const item of incoming) {
    if (isBioSectionKey(item) && !order.includes(item)) {
      order.push(item);
    }
  }

  for (const key of BIO_SECTION_KEYS) {
    if (!order.includes(key)) {
      order.push(key);
    }
  }

  return order;
}

export function normalizeHomeSectionOrder(
  value: unknown,
  validBlockIds?: readonly string[],
): HomeOrderItem[] {
  const incoming = Array.isArray(value) ? value : [];
  const validSet = validBlockIds ? new Set(validBlockIds) : null;
  const order: HomeOrderItem[] = [];

  for (const item of incoming) {
    if (isHomeSectionKey(item) && !order.includes(item)) {
      order.push(item);
    } else if (isHomeBlockOrderKey(item) && !order.includes(item)) {
      if (!validSet || validSet.has(item.slice(HOME_BLOCK_PREFIX.length))) {
        order.push(item);
      }
    }
  }

  // Legacy records stored order without `'hero'` because the hero was fixed at top.
  if (!order.includes('hero')) {
    order.unshift('hero');
  }

  for (const key of HOME_SECTION_KEYS) {
    if (!order.includes(key)) {
      order.push(key);
    }
  }

  if (validBlockIds) {
    for (const blockId of validBlockIds) {
      const key = homeBlockOrderKey(blockId);
      if (!order.includes(key)) {
        order.push(key);
      }
    }
  }

  return order;
}

/** Space-separated channels so Tailwind opacity modifiers (`bg-primary/10`) can compose them. */
function rgbChannels(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r} ${g} ${b}`;
}

/**
 * Compute CSS variable overrides for a custom-colored page canvas or section band.
 * Returns `undefined` when no valid background color is supplied.
 */
export function buildSurfaceStyleVars(
  bgHex: string | null | undefined,
  options?: { textColor?: string | null; headingColor?: string | null; includePageSurface?: boolean },
): Record<string, string> | undefined {
  const bg = normalizeHexColor(bgHex, '');
  if (!bg) return undefined;
  const ink = normalizeHexColor(options?.textColor, '') || bestInkForBackground(bg);
  const heading = normalizeHexColor(options?.headingColor, '') || ink;
  const inkRgb = rgbChannels(ink);
  const headingRgb = rgbChannels(heading);
  const bgRgb = rgbChannels(bg);
  const vars: Record<string, string> = {
    backgroundColor: bg,
    color: ink,
    '--color-heading': heading,
    '--color-heading-rgb': headingRgb,
    '--color-ink': ink,
    '--color-ink-rgb': inkRgb,
    '--color-ink-muted': ink,
    '--color-ink-muted-rgb': inkRgb,
    '--color-ink-subtle': ink,
    '--color-ink-subtle-rgb': inkRgb,
    '--color-border': ink,
    '--color-border-rgb': inkRgb,
  };
  if (options?.includePageSurface) {
    const surface = resolveThemeCanvas({ pageTone: 'custom', canvasColor: bg, textColor: options?.textColor ?? '' });
    vars['--surface-page'] = surface.page;
    vars['--surface-page-rgb'] = rgbChannels(surface.page);
    vars['--surface-muted'] = surface.muted;
    vars['--surface-muted-rgb'] = rgbChannels(surface.muted);
    vars['--surface-sunken'] = surface.sunken;
    vars['--surface-sunken-rgb'] = rgbChannels(surface.sunken);
    vars['--surface-elevated'] = surface.elevated;
    vars['--surface-elevated-rgb'] = rgbChannels(surface.elevated);
    vars['--color-border'] = surface.border;
    vars['--color-border-rgb'] = rgbChannels(surface.border);
  }
  return vars;
}

const HEADING_STYLE_VARIABLES: Record<HeadingStyle, Record<string, string>> = {
  normal: {
    '--heading-tracking': '-0.01em',
    '--heading-transform': 'none',
  },
  editorial: {
    '--heading-tracking': '-0.03em',
    '--heading-transform': 'none',
  },
  uppercase: {
    '--heading-tracking': '0.08em',
    '--heading-transform': 'uppercase',
  },
  lowercase: {
    '--heading-tracking': '-0.02em',
    '--heading-transform': 'lowercase',
  },
};

const HEADING_SCALE_VARIABLES: Record<HeadingScale, string> = {
  compact: '0.88',
  standard: '1',
  display: '1.18',
};

const HEADING_WEIGHT_VARIABLES: Record<HeadingWeight, string> = {
  regular: '400',
  semibold: '600',
  bold: '700',
};

export function themeCssVariables(theme: {
  primaryColor: string;
  accentColor: string;
  fontPreset: FontPreset;
  headingFont?: SiteFontChoice;
  bodyFont?: SiteFontChoice;
  cardStyle?: CardStyle;
  spacingDensity?: SpacingDensity;
  pageTone?: PageTone;
  canvasColor?: string;
  textColor?: string;
  headingColorMode?: HeadingColorMode;
  headingStyle?: HeadingStyle;
  headingScale?: HeadingScale;
  headingWeight?: HeadingWeight;
  cardTitleFont?: CardTitleFont;
  headerTone?: HeaderTone;
  headerColor?: string;
  headerTextColor?: string;
  footerTone?: FooterTone;
  footerColor?: string;
  footerTextColor?: string;
}): Record<string, string> {
  const primary = normalizeHexColor(theme.primaryColor, DEFAULT_THEME_PRIMARY);
  const accent = normalizeHexColor(theme.accentColor, DEFAULT_THEME_ACCENT);
  const primaryHover = adjustHexRgb(primary, -20);
  const primaryInk = bestInkForBackground(primary);
  const fonts = resolveThemeFontIds(theme);
  const canvas = resolveThemeCanvas({
    pageTone: theme.pageTone ?? 'soft',
    canvasColor: theme.canvasColor,
    textColor: theme.textColor,
  });

  const headingColor =
    theme.headingColorMode === 'accent'
      ? accent
      : theme.headingColorMode === 'primary'
        ? primary
        : canvas.ink;

  const headerBg =
    theme.headerTone === 'primary'
      ? primary
      : theme.headerTone === 'custom'
        ? normalizeHexColor(theme.headerColor, canvas.page)
        : canvas.page;
  const customHeaderInk = normalizeHexColor(theme.headerTextColor, '');
  const headerInk =
    customHeaderInk
      || (theme.headerTone === 'surface' || !theme.headerTone
        ? canvas.ink
        : bestInkForBackground(headerBg));

  const footerBg =
    theme.footerTone === 'surface'
      ? canvas.muted
      : theme.footerTone === 'custom'
        ? normalizeHexColor(theme.footerColor, primary)
        : primary;
  const customFooterInk = normalizeHexColor(theme.footerTextColor, '');
  const footerInk =
    customFooterInk
      || (theme.footerTone === 'surface'
        ? canvas.ink
        : bestInkForBackground(footerBg));

  const inputBg = canvas.isDark ? canvas.elevated : '#ffffff';

  return {
    '--color-primary': primary,
    '--color-primary-rgb': rgbChannels(primary),
    '--color-primary-hover': primaryHover,
    '--color-primary-hover-rgb': rgbChannels(primaryHover),
    '--color-primary-ink': primaryInk,
    '--color-primary-ink-rgb': rgbChannels(primaryInk),
    '--color-accent': accent,
    '--color-accent-rgb': rgbChannels(accent),
    '--color-ink': canvas.ink,
    '--color-ink-rgb': rgbChannels(canvas.ink),
    '--color-ink-muted': canvas.inkMuted,
    '--color-ink-muted-rgb': rgbChannels(canvas.inkMuted),
    '--color-ink-subtle': canvas.inkSubtle,
    '--color-ink-subtle-rgb': rgbChannels(canvas.inkSubtle),
    '--color-heading': headingColor,
    '--color-heading-rgb': rgbChannels(headingColor),
    '--color-border': canvas.border,
    '--color-border-rgb': rgbChannels(canvas.border),
    '--foreground': canvas.ink,
    '--font-site': fonts.body,
    '--font-heading': fonts.heading,
    '--font-card-title': theme.cardTitleFont === 'body' ? fonts.body : fonts.heading,
    '--heading-scale': HEADING_SCALE_VARIABLES[theme.headingScale ?? 'standard'],
    '--heading-weight': HEADING_WEIGHT_VARIABLES[theme.headingWeight ?? 'bold'],
    '--surface-page': canvas.page,
    '--surface-page-rgb': rgbChannels(canvas.page),
    '--surface-muted': canvas.muted,
    '--surface-muted-rgb': rgbChannels(canvas.muted),
    '--surface-sunken': canvas.sunken,
    '--surface-sunken-rgb': rgbChannels(canvas.sunken),
    '--surface-elevated': canvas.elevated,
    '--surface-elevated-rgb': rgbChannels(canvas.elevated),
    '--input-bg': inputBg,
    '--input-ink': bestInkForBackground(inputBg),
    '--header-bg': headerBg,
    '--header-bg-rgb': rgbChannels(headerBg),
    '--header-ink': headerInk,
    '--header-ink-rgb': rgbChannels(headerInk),
    '--footer-bg': footerBg,
    '--footer-bg-rgb': rgbChannels(footerBg),
    '--footer-ink': footerInk,
    '--footer-ink-rgb': rgbChannels(footerInk),
    ...SHAPE_VARIABLES[theme.cardStyle ?? 'studio'],
    ...SPACING_DENSITY_VARIABLES[theme.spacingDensity ?? 'comfortable'],
    ...HEADING_STYLE_VARIABLES[theme.headingStyle ?? 'normal'],
  };
}

export function gridColumnsClass(columns: PortfolioGridColumns): string {
  switch (columns) {
    case '2':
      return 'grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8';
    case '4':
      return 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 md:gap-8';
    default:
      return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8';
  }
}

export function resolveHomeSectionRenderPlan(home: HomePageContent): {
  beforeHero: Exclude<HomeOrderItem, 'hero'>[];
  afterHero: Exclude<HomeOrderItem, 'hero'>[];
} {
  const blockIds = (home.blocks ?? []).map((block) => block.id);
  const order = normalizeHomeSectionOrder(home.sectionOrder, blockIds);
  const heroIndex = order.indexOf('hero');
  const bodyKeys = order.filter((key): key is Exclude<HomeOrderItem, 'hero'> => key !== 'hero');

  if (heroIndex > 0) {
    return {
      beforeHero: order.slice(0, heroIndex) as Exclude<HomeOrderItem, 'hero'>[],
      afterHero: order.slice(heroIndex + 1) as Exclude<HomeOrderItem, 'hero'>[],
    };
  }
  if (home.layoutTemplate === 'gallery-first' && home.featured.showSection) {
    return {
      beforeHero: ['featured'],
      afterHero: bodyKeys.filter((key) => key !== 'featured'),
    };
  }
  if (home.layoutTemplate === 'story-first' && home.about.showSection) {
    return {
      beforeHero: ['about'],
      afterHero: bodyKeys.filter((key) => key !== 'about'),
    };
  }
  return { beforeHero: [], afterHero: bodyKeys };
}

export function listingHeroPaddingClass(height: z.infer<typeof heroHeightSchema>): string {
  return height === 'full' ? 'py-12 md:py-16' : 'py-6 md:py-8';
}

export function homeHeroHeightClass(
  height: z.infer<typeof heroHeightSchema>,
  options?: { isBackground?: boolean },
): string {
  if (height === 'full') return 'min-h-[70vh] md:min-h-[85vh] max-h-[85vh]';
  return options?.isBackground
    ? 'min-h-[24rem] md:min-h-[30rem] py-16 md:py-24'
    : 'section-space';
}

export function homeHeroImagePositionClass(focus?: HeroImageFocus): string {
  switch (focus) {
    case 'top':
      return 'object-top';
    case 'center':
      return 'object-center';
    case 'bottom':
      return 'object-bottom';
    case 'upper':
    default:
      return 'object-[center_25%]';
  }
}

export type HeroCtaKey = z.infer<typeof heroCtaKeySchema>;

export const HERO_CTA_HREFS: Record<HeroCtaKey, string> = {
  shop: '/shop',
  portfolio: '/portfolio',
  contact: '/contact',
};

export const NAV_PAGE_KEYS = ['home', 'portfolio', 'blog', 'shop', 'bio', 'contact'] as const;
export type NavPageKey = (typeof NAV_PAGE_KEYS)[number];

export const UPDATES_PATH = '/updates';
export const UPDATES_LEGACY_PATH = '/blog';

export function updatesPostPath(slug: string): string {
  return `${UPDATES_PATH}/${encodeURIComponent(slug)}`;
}

export function updatesTagPath(tag: string): string {
  return `${UPDATES_PATH}/tag/${encodeURIComponent(tag.toLowerCase())}`;
}

export function isUpdatesPath(pathname: string): boolean {
  return (
    pathname === UPDATES_PATH
    || pathname.startsWith(`${UPDATES_PATH}/`)
    || pathname === UPDATES_LEGACY_PATH
    || pathname.startsWith(`${UPDATES_LEGACY_PATH}/`)
  );
}

export function navItemIsActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  if (href === UPDATES_PATH || href === UPDATES_LEGACY_PATH) {
    return isUpdatesPath(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const NAV_PAGE_HREFS: Record<NavPageKey, string> = {
  home: '/',
  portfolio: '/portfolio',
  blog: UPDATES_PATH,
  shop: '/shop',
  bio: '/bio',
  contact: '/contact',
};

export const CONTACT_INQUIRY_KEYS = ['general', 'purchase', 'commission', 'press', 'exhibition'] as const;
export type ContactInquiryKey = (typeof CONTACT_INQUIRY_KEYS)[number];

export const SITE_CONTENT_PREVIEW_HREF: Record<SiteContentPage, string> = {
  identity: '/',
  home: '/',
  bio: '/bio',
  contact: '/contact',
  portfolio: '/portfolio',
  shop: '/shop',
  blog: UPDATES_PATH,
  customPages: '/',
};

export const RESERVED_CUSTOM_PAGE_SLUGS = new Set([
  'admin',
  'account',
  'analytics',
  'api',
  'auth',
  'bio',
  'blog',
  'brand',
  'checkout',
  'contact',
  'favicon.ico',
  'images',
  'manifest.webmanifest',
  'marketing',
  'orders',
  'p',
  'portfolio',
  'privacy',
  'proposals',
  'robots.txt',
  'rss-collector.xml',
  'shipping-returns',
  'shop',
  'sitemap.xml',
  'subscribe',
  'terms',
  'unsubscribe',
  'updates',
  'uploads',
  'verify',
  '_next',
]);

export const CUSTOM_NAV_KEY_PREFIX = 'custom:';

export function customNavKey(pageId: string): `custom:${string}` {
  return `${CUSTOM_NAV_KEY_PREFIX}${pageId}`;
}

export function isCustomNavKey(value: unknown): value is `custom:${string}` {
  return typeof value === 'string'
    && value.startsWith(CUSTOM_NAV_KEY_PREFIX)
    && value.length > CUSTOM_NAV_KEY_PREFIX.length;
}

export function customPageIdFromNavKey(key: string): string | null {
  return isCustomNavKey(key) ? key.slice(CUSTOM_NAV_KEY_PREFIX.length) : null;
}

export function slugifyCustomPageSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function isReservedCustomPageSlug(slug: string): boolean {
  return RESERVED_CUSTOM_PAGE_SLUGS.has(slug.trim().toLowerCase());
}

export function isValidCustomPageSlug(slug: string): boolean {
  if (!slug || slug.length > 64) return false;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return false;
  return !isReservedCustomPageSlug(slug);
}

export function uniqueCustomPageSlug(desired: string, existingSlugs: Iterable<string>): string {
  const taken = new Set(Array.from(existingSlugs, (s) => s.toLowerCase()));
  const baseRaw = slugifyCustomPageSlug(desired) || 'page';
  const base = isReservedCustomPageSlug(baseRaw) ? `${baseRaw}-page` : baseRaw;
  if (!taken.has(base) && isValidCustomPageSlug(base)) return base;
  for (let suffix = 2; suffix < 1000; suffix += 1) {
    const candidate = `${base.slice(0, 58)}-${suffix}`;
    if (!taken.has(candidate) && isValidCustomPageSlug(candidate)) return candidate;
  }
  return `page-${Date.now().toString(36)}`;
}

function isNavPageKey(value: unknown): value is NavPageKey {
  return typeof value === 'string' && (NAV_PAGE_KEYS as readonly string[]).includes(value);
}

function isContactInquiryKey(value: unknown): value is ContactInquiryKey {
  return typeof value === 'string' && (CONTACT_INQUIRY_KEYS as readonly string[]).includes(value);
}

export type NavItemKey = NavPageKey | `custom:${string}`;

export type NavItem = {
  key: NavItemKey;
  href: string;
  label: string;
  visible: boolean;
  showInFooter: boolean;
};

export type ContactInquiryType = {
  key: ContactInquiryKey;
  label: string;
  visible: boolean;
};

export const DEFAULT_NAVIGATION: NavItem[] = [
  { key: 'home', href: '/', label: 'Home', visible: true, showInFooter: false },
  { key: 'portfolio', href: '/portfolio', label: 'Portfolio', visible: true, showInFooter: true },
  { key: 'blog', href: UPDATES_PATH, label: 'Updates', visible: true, showInFooter: true },
  { key: 'shop', href: '/shop', label: 'Shop', visible: true, showInFooter: true },
  { key: 'bio', href: '/bio', label: 'Bio', visible: true, showInFooter: true },
  { key: 'contact', href: '/contact', label: 'Contact', visible: true, showInFooter: true },
];

export const DEFAULT_CONTACT_INQUIRY_TYPES: ContactInquiryType[] = [
  { key: 'general', label: 'General Inquiry', visible: true },
  { key: 'purchase', label: 'Purchase Artwork', visible: true },
  { key: 'commission', label: 'Commission Request', visible: true },
  { key: 'press', label: 'Press & Media', visible: true },
  { key: 'exhibition', label: 'Exhibition Opportunity', visible: true },
];

export function normalizeNavigation(value: unknown): NavItem[] {
  const incoming = Array.isArray(value) ? value : [];
  const byKey = new Map<NavItemKey, Record<string, unknown>>();
  const order: NavItemKey[] = [];

  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const rawKey = record.key;
    if ((!isNavPageKey(rawKey) && !isCustomNavKey(rawKey)) || byKey.has(rawKey)) continue;
    order.push(rawKey);
    byKey.set(rawKey, record);
  }

  for (const item of DEFAULT_NAVIGATION) {
    if (!byKey.has(item.key)) {
      order.push(item.key);
      byKey.set(item.key, item);
    }
  }

  return order.map((key) => {
    const override = byKey.get(key) || {};
    if (isNavPageKey(key)) {
      const defaults = DEFAULT_NAVIGATION.find((item) => item.key === key)!;
      let label = typeof override.label === 'string' && override.label.trim()
        ? override.label.trim()
        : defaults.label;
      // Migrate legacy CMS nav label from the old blog route naming.
      if (key === 'blog' && label.toLowerCase() === 'blog') {
        label = defaults.label;
      }
      return {
        key,
        href: NAV_PAGE_HREFS[key],
        label,
        visible: typeof override.visible === 'boolean' ? override.visible : defaults.visible,
        showInFooter: typeof override.showInFooter === 'boolean' ? override.showInFooter : defaults.showInFooter,
      };
    }

    const rawHref = typeof override.href === 'string' ? override.href.trim() : '';
    const safeSlug = slugifyCustomPageSlug(rawHref);
    const label = typeof override.label === 'string' && override.label.trim()
      ? override.label.trim()
      : 'Custom page';
    return {
      key,
      href: safeSlug ? `/${safeSlug}` : '/',
      label,
      visible: typeof override.visible === 'boolean' ? override.visible : true,
      showInFooter: typeof override.showInFooter === 'boolean' ? override.showInFooter : false,
    };
  });
}

export function normalizeInquiryTypes(value: unknown): ContactInquiryType[] {
  const incoming = Array.isArray(value) ? value : [];
  const byKey = new Map<ContactInquiryKey, Record<string, unknown>>();
  const order: ContactInquiryKey[] = [];

  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (!isContactInquiryKey(record.key) || byKey.has(record.key)) continue;
    order.push(record.key);
    byKey.set(record.key, record);
  }

  for (const item of DEFAULT_CONTACT_INQUIRY_TYPES) {
    if (!byKey.has(item.key)) {
      order.push(item.key);
      byKey.set(item.key, item);
    }
  }

  return order.map((key) => {
    const defaults = DEFAULT_CONTACT_INQUIRY_TYPES.find((item) => item.key === key)!;
    const override = byKey.get(key) || {};
    const label = typeof override.label === 'string' && override.label.trim()
      ? override.label.trim()
      : defaults.label;
    return {
      key,
      label,
      visible: typeof override.visible === 'boolean' ? override.visible : defaults.visible,
    };
  });
}

const navItemKeySchema = z.custom<NavItemKey>(
  (value) => isNavPageKey(value) || isCustomNavKey(value),
  'Invalid navigation key',
);

const navItemSchema = z.object({
  key: navItemKeySchema,
  href: z.string(),
  label: z.string().min(1),
  visible: z.boolean().default(true),
  showInFooter: z.boolean().default(true),
});

const inquiryTypeSchema = z.object({
  key: z.enum(CONTACT_INQUIRY_KEYS),
  label: z.string().min(1),
  visible: z.boolean().default(true),
});

const SPACING_DENSITY_VARIABLES: Record<SpacingDensity, Record<string, string>> = {
  comfortable: {
    '--section-space-y': '3rem',
    '--section-space-y-md': '4rem',
    '--section-space-y-lg': '5rem',
  },
  compact: {
    '--section-space-y': '2rem',
    '--section-space-y-md': '2.5rem',
    '--section-space-y-lg': '3rem',
  },
};

export const ARTWORK_PALETTE_MAX_SWATCHES = 6;

function normalizeSwatches(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const swatches: string[] = [];
  for (const entry of value) {
    const hex = normalizeHexColor(entry, '').toLowerCase();
    if (!hex || seen.has(hex)) continue;
    seen.add(hex);
    swatches.push(hex);
    if (swatches.length === ARTWORK_PALETTE_MAX_SWATCHES) break;
  }
  return swatches;
}

/** Colors sampled from one of the artist's images, kept so they can return to them. */
export const artworkPaletteSchema = z.object({
  image: z.string().default(''),
  swatches: z.preprocess(normalizeSwatches, z.array(z.string())).default([]),
});

export type ArtworkPalette = z.infer<typeof artworkPaletteSchema>;
export const EMPTY_ARTWORK_PALETTE: ArtworkPalette = { image: '', swatches: [] };

const optionalHexColor = z
  .preprocess((value) => (typeof value === 'string' && value.trim() ? normalizeHexColor(value, '') : ''), z.string())
  .default('');

export const siteThemeSchema = z.object({
  primaryColor: z.preprocess((value) => normalizeHexColor(value, DEFAULT_THEME_PRIMARY), z.string()),
  accentColor: z.preprocess((value) => normalizeHexColor(value, DEFAULT_THEME_ACCENT), z.string()),
  fontPreset: fontPresetSchema.default('system'),
  headingFont: siteFontChoiceSchema.default('preset'),
  bodyFont: siteFontChoiceSchema.default('preset'),
  cardStyle: cardStyleSchema.default('studio'),
  spacingDensity: spacingDensitySchema.default('comfortable'),
  pageTone: pageToneSchema.default('soft'),
  canvasColor: z.preprocess((value) => normalizeHexColor(value, '#ffffff'), z.string()).default('#ffffff'),
  textColor: optionalHexColor,
  headingColorMode: headingColorModeSchema.default('ink'),
  headingStyle: headingStyleSchema.default('normal'),
  headingScale: headingScaleSchema.default('standard'),
  headingWeight: headingWeightSchema.default('bold'),
  cardTitleFont: cardTitleFontSchema.default('heading'),
  navStyle: navStyleSchema.default('normal'),
  imageShape: imageShapeSchema.default('theme'),
  photoFrame: photoFrameSchema.default('none'),
  buttonStyle: buttonStyleSchema.default('solid'),
  cardChrome: cardChromeSchema.default('framed'),
  cardAlign: cardAlignSchema.default('left'),
  motion: motionPresetSchema.default('subtle'),
  headerLayout: headerLayoutSchema.default('split'),
  stickyHeader: z.boolean().default(true),
  headerTone: headerToneSchema.default('surface'),
  headerColor: z.preprocess((value) => normalizeHexColor(value, '#ffffff'), z.string()).default('#ffffff'),
  headerTextColor: optionalHexColor,
  headerActiveColor: optionalHexColor,
  showHeaderTagline: z.boolean().default(false),
  footerLayout: footerLayoutSchema.default('columns'),
  footerTone: footerToneSchema.default('primary'),
  footerColor: z.preprocess((value) => normalizeHexColor(value, DEFAULT_THEME_PRIMARY), z.string()).default(DEFAULT_THEME_PRIMARY),
  footerTextColor: optionalHexColor,
  sectionEdge: sectionEdgeSchema.default('clean'),
  sectionEdgeColor: optionalHexColor,
  sectionEdgePlacement: sectionEdgePlacementSchema.default('both'),
  artworkPalette: artworkPaletteSchema.default(EMPTY_ARTWORK_PALETTE),
});

export const siteAnnouncementSchema = z.object({
  enabled: z.boolean().default(false),
  text: z.string().default(''),
  separator: z.string().default('✦'),
  linkHref: z.string().default(''),
  linkLabel: z.string().default(''),
  style: announcementStyleSchema.default('marquee'),
  size: announcementSizeSchema.default('compact'),
  tone: announcementToneSchema.default('primary'),
  customColor: z.preprocess((value) => normalizeHexColor(value, DEFAULT_THEME_PRIMARY), z.string()).default(DEFAULT_THEME_PRIMARY),
  textColor: optionalHexColor,
  placement: announcementPlacementSchema.default('below-header'),
});

export const siteFooterSchema = z.object({
  quickLinksHeading: z.string().default('Quick Links'),
  legalHeading: z.string().default('Legal'),
  showBrandBlock: z.boolean().default(true),
  showQuickLinks: z.boolean().default(true),
  showLegal: z.boolean().default(true),
  showContactDetails: z.boolean().default(false),
  quickContact: z.object({
    show: z.boolean().default(false),
    heading: z.string().default("Let's chat!"),
    buttonLabel: z.string().default('Send'),
    cardColor: optionalHexColor,
  }).default({ show: false, heading: "Let's chat!", buttonLabel: 'Send', cardColor: '' }),
  extraColumn: z.object({
    show: z.boolean().default(false),
    heading: z.string().default(''),
    bodyHtml: z.string().default(''),
    image: optionalImage,
    imageShape: z.enum(['rounded', 'circle', 'square']).default('rounded'),
    ctaLabel: z.string().default(''),
    ctaHref: z.string().default(''),
  }).default({
    show: false,
    heading: '',
    bodyHtml: '',
    image: '',
    imageShape: 'rounded',
    ctaLabel: '',
    ctaHref: '',
  }),
});

export type SiteTheme = z.infer<typeof siteThemeSchema>;
export type SiteAnnouncementContent = z.infer<typeof siteAnnouncementSchema>;
export type SiteFooterContent = z.infer<typeof siteFooterSchema>;

export const DEFAULT_SITE_ANNOUNCEMENT: SiteAnnouncementContent = {
  enabled: false,
  text: '',
  separator: '✦',
  linkHref: '',
  linkLabel: '',
  style: 'marquee',
  size: 'compact',
  tone: 'primary',
  customColor: DEFAULT_THEME_PRIMARY,
  textColor: '',
  placement: 'below-header',
};

export const DEFAULT_FOOTER_BANNER: SiteAnnouncementContent = {
  ...DEFAULT_SITE_ANNOUNCEMENT,
  style: 'marquee',
  size: 'display',
  tone: 'surface',
  placement: 'above-footer',
};

export const DEFAULT_SITE_THEME: SiteTheme = {
  primaryColor: DEFAULT_THEME_PRIMARY,
  accentColor: DEFAULT_THEME_ACCENT,
  fontPreset: 'system',
  headingFont: 'preset',
  bodyFont: 'preset',
  cardStyle: 'studio',
  spacingDensity: 'comfortable',
  pageTone: 'soft',
  canvasColor: '#ffffff',
  textColor: '',
  headingColorMode: 'ink',
  headingStyle: 'normal',
  headingScale: 'standard',
  headingWeight: 'bold',
  cardTitleFont: 'heading',
  navStyle: 'normal',
  imageShape: 'theme',
  photoFrame: 'none',
  buttonStyle: 'solid',
  cardChrome: 'framed',
  cardAlign: 'left',
  motion: 'subtle',
  headerLayout: 'split',
  stickyHeader: true,
  headerTone: 'surface',
  headerColor: '#ffffff',
  headerTextColor: '',
  headerActiveColor: '',
  showHeaderTagline: false,
  footerLayout: 'columns',
  footerTone: 'primary',
  footerColor: DEFAULT_THEME_PRIMARY,
  footerTextColor: '',
  sectionEdge: 'clean',
  sectionEdgeColor: '',
  sectionEdgePlacement: 'both',
  artworkPalette: EMPTY_ARTWORK_PALETTE,
};

export const siteIdentitySchema = z.object({
  siteName: z.string().min(1),
  headerName: z.string().default(''),
  logoImage: optionalImage,
  logoDisplay: z.enum(['logo-only', 'logo-with-name']).default('logo-only'),
  tagline: z.string().default(''),
  footerTagline: z.string().default(''),
  copyrightName: z.string().default(''),
  navigation: z.preprocess(normalizeNavigation, z.array(navItemSchema)).default(DEFAULT_NAVIGATION),
  theme: siteThemeSchema.default(DEFAULT_SITE_THEME),
  announcement: siteAnnouncementSchema.default(DEFAULT_SITE_ANNOUNCEMENT),
  footerBanner: siteAnnouncementSchema.default(DEFAULT_FOOTER_BANNER),
  footer: siteFooterSchema.default({
    quickLinksHeading: 'Quick Links',
    legalHeading: 'Legal',
    showBrandBlock: true,
    showQuickLinks: true,
    showLegal: true,
    showContactDetails: false,
    quickContact: { show: false, heading: "Let's chat!", buttonLabel: 'Send', cardColor: '' },
    extraColumn: { show: false, heading: '', bodyHtml: '', image: '', imageShape: 'rounded', ctaLabel: '', ctaHref: '' },
  }),
});

export const pageListingHeroSchema = z.object({
  height: heroHeightSchema.default('compact'),
});

export const CUSTOM_BLOCK_SURFACE_VALUES = ['canvas', 'tinted', 'elevated', 'brand', 'custom'] as const;
export type CustomBlockSurface = (typeof CUSTOM_BLOCK_SURFACE_VALUES)[number];

export const CUSTOM_BLOCK_WIDTH_VALUES = ['narrow', 'standard', 'wide', 'full'] as const;
export type CustomBlockWidth = (typeof CUSTOM_BLOCK_WIDTH_VALUES)[number];

export const CUSTOM_BLOCK_ALIGN_VALUES = ['left', 'center'] as const;
export type CustomBlockAlign = (typeof CUSTOM_BLOCK_ALIGN_VALUES)[number];

export const CUSTOM_BLOCK_TYPE_VALUES = [
  'hero',
  'text',
  'split',
  'gallery',
  'columns',
  'quote',
  'cta',
  'embed',
] as const;
export type CustomPageBlockType = (typeof CUSTOM_BLOCK_TYPE_VALUES)[number];

const customBlockBaseFields = {
  id: z.string().min(1),
  surface: z.enum(CUSTOM_BLOCK_SURFACE_VALUES).default('canvas'),
  customBgColor: optionalHexColor,
  customTextColor: optionalHexColor,
  customHeadingColor: optionalHexColor,
  width: z.enum(CUSTOM_BLOCK_WIDTH_VALUES).default('standard'),
  align: z.enum(CUSTOM_BLOCK_ALIGN_VALUES).default('left'),
  textScale: customBlockTextScaleSchema.default('standard'),
};

const customPageHeroBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('hero'),
  eyebrow: z.string().default(''),
  heading: z.string().default(''),
  subtitle: z.string().default(''),
  image: optionalImage,
  imageAlt: z.string().default(''),
  imagePlacement: z.enum(['background', 'split-left', 'split-right', 'top']).default('background'),
  imageShape: photoShapeOverrideSchema.default('inherit'),
  photoFrame: photoFrameOverrideSchema.default('inherit'),
  height: z.enum(['compact', 'tall']).default('compact'),
  primaryLabel: z.string().default(''),
  primaryHref: z.string().default(''),
  secondaryLabel: z.string().default(''),
  secondaryHref: z.string().default(''),
  buttonColor: optionalHexColor,
});

const customPageTextBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('text'),
  heading: z.string().default(''),
  bodyHtml: z.string().default(''),
});

const customPageSplitBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('split'),
  mediaSide: z.enum(['left', 'right']).default('left'),
  image: optionalImage,
  imageAlt: z.string().default(''),
  imageAspect: z.enum(['auto', 'square', 'portrait', 'landscape']).default('auto'),
  imageShape: photoShapeOverrideSchema.default('inherit'),
  photoFrame: photoFrameOverrideSchema.default('inherit'),
  eyebrow: z.string().default(''),
  heading: z.string().default(''),
  bodyHtml: z.string().default(''),
  ctaLabel: z.string().default(''),
  ctaHref: z.string().default(''),
  cardBgColor: optionalHexColor,
  buttonColor: optionalHexColor,
});

const customPageGalleryImageSchema = z.object({
  url: z.string().min(1),
  alt: z.string().default(''),
  caption: z.string().default(''),
  shape: photoShapeOverrideSchema.default('inherit'),
  frame: photoFrameOverrideSchema.default('inherit'),
  aspect: photoAspectOverrideSchema.default('inherit'),
});

const customPageGalleryBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('gallery'),
  heading: z.string().default(''),
  intro: z.string().default(''),
  images: z.array(customPageGalleryImageSchema).default([]),
  layout: z.enum(['grid', 'masonry', 'strip']).default('grid'),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(3),
  aspect: z.enum(['square', 'portrait', 'landscape', 'natural']).default('square'),
  imageShape: photoShapeOverrideSchema.default('inherit'),
  photoFrame: photoFrameOverrideSchema.default('inherit'),
  ctaLabel: z.string().default(''),
  ctaHref: z.string().default(''),
  buttonColor: optionalHexColor,
});

const customPageColumnItemSchema = z.object({
  id: z.string().min(1),
  image: optionalImage,
  imageAlt: z.string().default(''),
  imageShape: photoShapeOverrideSchema.default('inherit'),
  photoFrame: photoFrameOverrideSchema.default('inherit'),
  title: z.string().default(''),
  bodyHtml: z.string().default(''),
  linkLabel: z.string().default(''),
  linkHref: z.string().default(''),
});

const customPageColumnsBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('columns'),
  heading: z.string().default(''),
  intro: z.string().default(''),
  columns: z.union([z.literal(2), z.literal(3)]).default(3),
  cardChrome: z.enum(['inherit', 'framed', 'open']).default('inherit'),
  imageShape: photoShapeOverrideSchema.default('inherit'),
  photoFrame: photoFrameOverrideSchema.default('inherit'),
  items: z.array(customPageColumnItemSchema).default([]),
});

const customPageQuoteBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('quote'),
  quote: z.string().default(''),
  attribution: z.string().default(''),
  role: z.string().default(''),
});

const customPageCtaBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('cta'),
  heading: z.string().default(''),
  body: z.string().default(''),
  primaryLabel: z.string().default(''),
  primaryHref: z.string().default(''),
  secondaryLabel: z.string().default(''),
  secondaryHref: z.string().default(''),
  buttonColor: optionalHexColor,
});

const customPageEmbedBlockSchema = z.object({
  ...customBlockBaseFields,
  type: z.literal('embed'),
  module: z.enum(['shop-grid', 'portfolio-grid', 'newsletter', 'contact-form', 'marquee', 'divider']).default('divider'),
  heading: z.string().default(''),
  intro: z.string().default(''),
  category: z.string().default(''),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(3),
  limit: z.number().int().min(1).max(24).default(6),
  buttonLabel: z.string().default(''),
  subject: z.string().default(''),
  marqueeText: z.string().default(''),
  marqueeSeparator: z.string().default('✦'),
  marqueeSize: announcementSizeSchema.default('compact'),
  marqueeStyle: announcementStyleSchema.default('marquee'),
  linkHref: z.string().default(''),
  linkLabel: z.string().default(''),
  dividerStyle: z.enum(['space', 'line', 'bold-rule', 'wave', 'scallop']).default('line'),
  dividerColor: optionalHexColor,
  dividerBottomColor: optionalHexColor,
});

export const customPageBlockSchema = z.discriminatedUnion('type', [
  customPageHeroBlockSchema,
  customPageTextBlockSchema,
  customPageSplitBlockSchema,
  customPageGalleryBlockSchema,
  customPageColumnsBlockSchema,
  customPageQuoteBlockSchema,
  customPageCtaBlockSchema,
  customPageEmbedBlockSchema,
]);

export type CustomPageBlock = z.infer<typeof customPageBlockSchema>;
export type CustomPageHeroBlock = z.infer<typeof customPageHeroBlockSchema>;
export type CustomPageTextBlock = z.infer<typeof customPageTextBlockSchema>;
export type CustomPageSplitBlock = z.infer<typeof customPageSplitBlockSchema>;
export type CustomPageGalleryBlock = z.infer<typeof customPageGalleryBlockSchema>;
export type CustomPageColumnsBlock = z.infer<typeof customPageColumnsBlockSchema>;
export type CustomPageQuoteBlock = z.infer<typeof customPageQuoteBlockSchema>;
export type CustomPageCtaBlock = z.infer<typeof customPageCtaBlockSchema>;
export type CustomPageEmbedBlock = z.infer<typeof customPageEmbedBlockSchema>;

const homeOrderItemSchema = z.custom<HomeOrderItem>(
  (value) => isHomeSectionKey(value) || isHomeBlockOrderKey(value),
  'Invalid home section key',
);

export const homePageSchema = z.object({
  canvasColor: optionalHexColor,
  layoutTemplate: homeLayoutTemplateSchema.default('classic'),
  sectionOrder: z.preprocess((value) => normalizeHomeSectionOrder(value), z.array(homeOrderItemSchema)).default([...HOME_SECTION_KEYS]),
  blocks: z.array(customPageBlockSchema).default([]),
  hero: z.object({
    showSection: z.boolean().default(true),
    surface: heroSurfaceSchema.default('tinted'),
    backgroundColor: optionalHexColor,
    textColor: optionalHexColor,
    align: cardAlignSchema.default('center'),
    titleLine1: z.string().default(''),
    titleLine2: z.string().default(''),
    subtitle: z.string().default(''),
    ctaShop: z.string().default(''),
    ctaPortfolio: z.string().default(''),
    ctaContact: z.string().default(''),
    portraitImage: optionalImage,
    stripImages: z.array(z.string()).max(4).default([]),
    stripGapColor: optionalHexColor,
    imageShape: photoShapeOverrideSchema.default('inherit'),
    photoFrame: photoFrameOverrideSchema.default('inherit'),
    height: heroHeightSchema.default('compact'),
    imagePlacement: heroImagePlacementSchema.default('inline'),
    imageFocus: heroImageFocusSchema.default('upper'),
    primaryCta: heroCtaKeySchema.default('shop'),
    showSecondaryCtas: z.boolean().default(false),
  }),
  featured: z.object({
    title: z.string().default(''),
    description: z.string().default(''),
    cta: z.string().default(''),
    emptyMessage: z.string().default(''),
    showDescriptions: z.boolean().default(false),
    showSection: z.boolean().default(true),
    backgroundColor: optionalHexColor,
    textColor: optionalHexColor,
    source: featuredSourceSchema.default('portfolio'),
    selectionMode: featuredSelectionModeSchema.default('featured_flag'),
    manualSlugs: z.array(z.string()).default([]),
    limit: z.number().int().min(1).max(12).default(3),
    columns: portfolioGridColumnsSchema.default('3'),
    thumbAspect: photoAspectOverrideSchema.default('inherit'),
    imageFit: photoFitOverrideSchema.default('inherit'),
    imageShape: photoShapeOverrideSchema.default('inherit'),
    photoFrame: photoFrameOverrideSchema.default('inherit'),
  }),
  about: z.object({
    title: z.string().default(''),
    paragraph1: z.string().default(''),
    paragraph2: z.string().default(''),
    cta: z.string().default(''),
    studioImage: optionalImage,
    imageShape: photoShapeOverrideSchema.default('inherit'),
    photoFrame: photoFrameOverrideSchema.default('inherit'),
    showSection: z.boolean().default(false),
    backgroundColor: optionalHexColor,
    textColor: optionalHexColor,
  }),
  blog: z.object({
    title: z.string().default(''),
    description: z.string().default(''),
    cta: z.string().default(''),
    emptyMessage: z.string().default(''),
    showSection: z.boolean().default(false),
    backgroundColor: optionalHexColor,
    textColor: optionalHexColor,
  }),
  newsletter: z.object({
    title: z.string().default(''),
    description: z.string().default(''),
    placeholder: z.string().default('Enter your email'),
    buttonLabel: z.string().default('Subscribe'),
    disclaimer: z.string().default(''),
    showSection: z.boolean().default(true),
    backgroundColor: optionalHexColor,
    textColor: optionalHexColor,
  }),
});

/** Exact legacy CMS strings that leaked Studio instructions onto public pages. */
const LEGACY_INSTRUCTIONAL_BIO_SUBTITLES = new Set([
  'A short introduction to you and your work. Add a photo when you are ready.',
]);
const LEGACY_INSTRUCTIONAL_PORTFOLIO_SUBTITLES = new Set([
  'Selected works. Add categories and choose how images display from Site Content → Portfolio.',
]);

function clearLegacyInstructionalCopy(value: unknown, legacy: Set<string>): unknown {
  if (typeof value !== 'string') return value;
  return legacy.has(value.trim()) ? '' : value;
}

export const bioPageSchema = z.object({
  canvasColor: optionalHexColor,
  sectionOrder: z.preprocess(normalizeBioSectionOrder, z.array(z.enum(BIO_SECTION_KEYS))).default([...BIO_SECTION_KEYS]),
  hero: z.object({
    title: z.string().default(''),
    subtitle: z.preprocess(
      (value) => clearLegacyInstructionalCopy(value, LEGACY_INSTRUCTIONAL_BIO_SUBTITLES),
      z.string().default(''),
    ),
    headerAlign: cardAlignSchema.default('center'),
    height: heroHeightSchema.default('compact'),
    portraitImage: optionalImage,
    portraitImageAlt: z.string().default(''),
    imageShape: photoShapeOverrideSchema.default('inherit'),
    photoFrame: photoFrameOverrideSchema.default('inherit'),
    ctaPortfolio: z.string().default(''),
    ctaContact: z.string().default(''),
  }),
  statementTitle: z.string().default(''),
  backgroundTitle: z.string().default(''),
  achievementsTitle: z.string().default(''),
  studioTitle: z.string().default(''),
  collectionsTitle: z.string().default(''),
  artistStatementHtml: z.string().default(''),
  backgroundHtml: z.string().default(''),
  achievementsHtml: z.string().default(''),
  studioPracticeHtml: z.string().default(''),
  collectionsHtml: z.string().default(''),
  studioImage: optionalImage,
  studioImageAlt: z.string().default(''),
  cta: z.object({
    title: z.string().default(''),
    subtitle: z.string().default(''),
    portfolioLabel: z.string().default(''),
    shopLabel: z.string().default(''),
    contactLabel: z.string().default(''),
  }),
  showStatement: z.boolean().default(true),
  showBackground: z.boolean().default(false),
  showAchievements: z.boolean().default(false),
  showStudio: z.boolean().default(false),
  showCollections: z.boolean().default(false),
  showCta: z.boolean().default(true),
});

export const contactPageSchema = z.object({
  canvasColor: optionalHexColor,
  header: z.object({
    title: z.string().default(''),
    subtitle: z.string().default(''),
    align: cardAlignSchema.default('center'),
    height: heroHeightSchema.default('compact'),
  }),
  form: z.object({
    title: z.string().default(''),
    successMessage: z.string().default(''),
    inquiryLabel: z.string().default('Type of Inquiry'),
    nameLabel: z.string().default('Name'),
    emailLabel: z.string().default('Email'),
    subjectLabel: z.string().default('Subject'),
    messageLabel: z.string().default('Message'),
    submitLabel: z.string().default('Send Message'),
    namePlaceholder: z.string().default('Your full name'),
    emailPlaceholder: z.string().default('your@email.com'),
    subjectPlaceholder: z.string().default("What's this about?"),
    messagePlaceholder: z.string().default('Tell me more about your inquiry...'),
    inquiryTypes: z.preprocess(normalizeInquiryTypes, z.array(inquiryTypeSchema)).default(DEFAULT_CONTACT_INQUIRY_TYPES),
  }),
  sidebar: z.object({
    connectTitle: z.string().default(''),
    connectText: z.string().default(''),
    location: z.string().default(''),
    instagramHandle: z.string().default(''),
    contactInfoTitle: z.string().default('Contact Information'),
    responseTimeTitle: z.string().default('Response Time'),
    commissionTitle: z.string().default('Commission Work'),
    responseTimeHtml: z.string().default(''),
    commissionHtml: z.string().default(''),
  }),
  portraitImage: optionalImage,
});

export const listingPageSchema = z.object({
  title: z.string().default(''),
  subtitle: z.string().default(''),
  canvasColor: optionalHexColor,
  hero: pageListingHeroSchema.default({ height: 'compact' }),
});

const portfolioCategorySchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  visible: z.boolean().default(true),
});

export type PortfolioCategory = z.infer<typeof portfolioCategorySchema>;

/** Lowercase kebab key for portfolio taxonomy — no regex, stable for freeform labels. */
export function normalizePortfolioCategoryKey(value: string): string {
  const lower = value.trim().toLowerCase();
  const chars: string[] = [];
  let pendingHyphen = false;
  for (const char of lower) {
    const isAlphaNum = (char >= 'a' && char <= 'z') || (char >= '0' && char <= '9');
    if (isAlphaNum) {
      if (pendingHyphen && chars.length > 0) chars.push('-');
      chars.push(char);
      pendingHyphen = false;
    } else if (chars.length > 0) {
      pendingHyphen = true;
    }
  }
  return chars.join('') || 'category';
}

function singularizeCategoryWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) {
    return `${word.slice(0, -3)}y`;
  }
  if (
    word.length > 4
    && (
      word.endsWith('ches')
      || word.endsWith('shes')
      || word.endsWith('xes')
      || word.endsWith('zes')
      || word.endsWith('ses')
    )
  ) {
    return word.slice(0, -2);
  }
  if (
    word.endsWith('s')
    && !word.endsWith('ss')
    && !word.endsWith('us')
    && !word.endsWith('is')
    && !word.endsWith('as')
  ) {
    return word.slice(0, -1);
  }
  return word;
}

/**
 * Normalizes a category/medium/tag label into a punctuation-, case-, and plural-insensitive stem
 * so near-duplicates like "print" vs "Prints" or "mixed-media" vs "Mixed Media" can be flagged.
 */
export function canonicalCategoryStem(value: string): string {
  const folded = value
    .normalize('NFKD')
    .toLowerCase();
  const words: string[] = [];
  let current = '';
  for (const char of folded) {
    const isAlphaNum = (char >= 'a' && char <= 'z') || (char >= '0' && char <= '9');
    if (isAlphaNum) {
      current += char;
    } else if (current) {
      words.push(singularizeCategoryWord(current));
      current = '';
    }
  }
  if (current) {
    words.push(singularizeCategoryWord(current));
  }
  return words.join('');
}

export interface SimilarCategoryMatch {
  match: string;
  exact: boolean;
}

/**
 * Finds an existing category/medium/tag that matches `draft` either exactly (ignoring case/spacing)
 * or as a near-duplicate (pluralization, hyphens, punctuation).
 */
export function findSimilarCategoryMatch(
  draft: string,
  existing: readonly string[],
): SimilarCategoryMatch | null {
  const cleanDraft = draft.trim();
  if (!cleanDraft) return null;
  const draftLower = cleanDraft.toLowerCase();
  const draftStem = canonicalCategoryStem(cleanDraft);

  for (const rawOption of existing) {
    const option = rawOption.trim();
    if (!option) continue;
    if (option.toLowerCase() === draftLower) {
      return { match: option, exact: true };
    }
  }

  if (!draftStem) return null;

  for (const rawOption of existing) {
    const option = rawOption.trim();
    if (!option) continue;
    if (canonicalCategoryStem(option) === draftStem) {
      return { match: option, exact: false };
    }
  }

  return null;
}

export function normalizePortfolioCategories(value: unknown): PortfolioCategory[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: PortfolioCategory[] = [];

  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const rawKey = typeof record.key === 'string' ? record.key : '';
    const rawLabel = typeof record.label === 'string' ? record.label : '';
    const key = normalizePortfolioCategoryKey(rawKey || rawLabel);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const label = rawLabel.trim() || key;
    result.push({
      key,
      label,
      visible: typeof record.visible === 'boolean' ? record.visible : true,
    });
  }

  return result;
}

/**
 * Ordered filter chips: configured visible categories first (even before artworks exist).
 * When an artist has not configured any curated categories yet, automatically derive humanized
 * filter chips from their artworks (unless includeUnlisted is explicitly false) so day-one
 * portfolios still have working category filters.
 * When curated categories ARE configured, unlisted artwork tags append only when includeUnlisted is true.
 */
export function resolvePortfolioFilterCategories(
  artworkCategoryKeys: string[],
  configured: PortfolioCategory[],
  options?: { includeUnlisted?: boolean },
): Array<{ key: string; label: string }> {
  const artworkByKey = new Map<string, string>();
  for (const category of artworkCategoryKeys) {
    const trimmed = category.trim();
    if (!trimmed) continue;
    const key = normalizePortfolioCategoryKey(trimmed);
    if (key === 'uncategorized') continue;
    if (!artworkByKey.has(key)) artworkByKey.set(key, trimmed);
  }

  const result: Array<{ key: string; label: string }> = [];
  const used = new Set<string>();

  for (const item of configured) {
    if (!item.visible) continue;
    const key = normalizePortfolioCategoryKey(item.key);
    used.add(key);
    result.push({
      key: artworkByKey.get(key) ?? item.key,
      label: item.label,
    });
  }

  const shouldAppendUnlisted = configured.length === 0 || options?.includeUnlisted === true;

  if (!shouldAppendUnlisted) return result;

  const leftovers = [...artworkByKey.entries()]
    .filter(([key]) => !used.has(key))
    .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: 'base' }))
    .map(([, original]) => ({
      key: original,
      label: humanizeCategoryLabel(original),
    }));

  return [...result, ...leftovers];
}

/** Merge artwork tags into the configured category list without duplicating keys. */
export function mergePortfolioCategoriesFromTags(
  configured: PortfolioCategory[],
  artworkCategoryKeys: string[],
): PortfolioCategory[] {
  const next = [...configured];
  const seen = new Set(configured.map((item) => normalizePortfolioCategoryKey(item.key)));

  const sorted = [...artworkCategoryKeys]
    .map((value) => value.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  for (const tag of sorted) {
    const key = normalizePortfolioCategoryKey(tag);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push({
      key,
      label: humanizeCategoryLabel(tag),
      visible: true,
    });
  }

  return next;
}

function humanizeCategoryLabel(value: string): string {
  const parts: string[] = [];
  let current = '';
  for (const char of value) {
    if (char === '-' || char === '_' || char === ' ') {
      if (current) {
        parts.push(current);
        current = '';
      }
      continue;
    }
    current += char;
  }
  if (current) parts.push(current);
  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || value;
}

const DEFAULT_PORTFOLIO_LAYOUT = {
  gridColumns: '3' as const,
  showFilters: true,
  headerAlign: 'center' as const,
  masonry: false,
  imageFit: 'cover' as const,
  thumbAspect: 'square' as const,
  imageShape: 'inherit' as const,
  photoFrame: 'inherit' as const,
  showFeaturedBadge: true,
  showSoldBadge: false,
  showMeta: true,
  showPrice: false,
  includeUnlistedCategories: false,
};

export const sketchbookBindingSchema = z.enum(['hardcover', 'spiral', 'softcover']);
export const sketchbookPageFormatSchema = z.enum(['single', 'spread']);
export const sketchbookViewModeSchema = z.enum(['flipbook', 'strip', 'grid']);
export const sketchbookPlacementSchema = z.enum(['top', 'bottom', 'tab']);
export const sketchbookDisplaySchema = z.enum(['shelf', 'inline']);

export const sketchbookPageItemSchema = z.object({
  image: z.string().default(''),
  caption: z.string().default(''),
});

export const sketchbookSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().default('Untitled Sketchbook'),
  subtitle: z.string().default(''),
  description: z.string().default(''),
  coverImage: z.string().default(''),
  backCoverImage: z.string().default(''),
  spineColor: z.string().default(''),
  binding: sketchbookBindingSchema.default('hardcover'),
  pageFormat: sketchbookPageFormatSchema.default('single'),
  defaultView: sketchbookViewModeSchema.default('flipbook'),
  pages: z.array(sketchbookPageItemSchema).default([]),
});

export const DEFAULT_PORTFOLIO_SKETCHBOOKS = {
  heading: 'Sketchbooks',
  subtitle: '',
  placement: 'top' as const,
  display: 'shelf' as const,
  items: [] as Array<z.infer<typeof sketchbookSchema>>,
};

export const portfolioSketchbooksConfigSchema = z.object({
  heading: z.string().default('Sketchbooks'),
  subtitle: z.string().default(''),
  placement: sketchbookPlacementSchema.default('top'),
  display: sketchbookDisplaySchema.default('shelf'),
  items: z.array(sketchbookSchema).default([]),
});

export type SketchbookBinding = z.infer<typeof sketchbookBindingSchema>;
export type SketchbookPageFormat = z.infer<typeof sketchbookPageFormatSchema>;
export type SketchbookViewMode = z.infer<typeof sketchbookViewModeSchema>;
export type SketchbookPlacement = z.infer<typeof sketchbookPlacementSchema>;
export type SketchbookDisplay = z.infer<typeof sketchbookDisplaySchema>;
export type SketchbookPageItem = z.infer<typeof sketchbookPageItemSchema>;
export type SketchbookItem = z.infer<typeof sketchbookSchema>;
export type PortfolioSketchbooksConfig = z.infer<typeof portfolioSketchbooksConfigSchema>;

export function slugifySketchbookTitle(title: string, existingSlugs: Iterable<string> = []): string {
  const taken = new Set(Array.from(existingSlugs, (s) => s.trim().toLowerCase()).filter(Boolean));
  const cleaned = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const base = cleaned || 'sketchbook';
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

export type SketchbookSpread =
  | {
      kind: 'cover';
      label: string;
      image: string;
      caption: string;
    }
  | {
      kind: 'back-cover';
      label: string;
      image: string;
      caption: string;
    }
  | {
      kind: 'single-page';
      label: string;
      pageNumber: number;
      image: string;
      caption: string;
    }
  | {
      kind: 'double-spread';
      label: string;
      left: { pageNumber: number; image: string; caption: string };
      right: { pageNumber: number; image: string; caption: string } | null;
    }
  | {
      kind: 'full-spread';
      label: string;
      spreadNumber: number;
      image: string;
      caption: string;
    };

export function buildSketchbookSpreads(
  book: Pick<SketchbookItem, 'coverImage' | 'backCoverImage' | 'pageFormat' | 'pages' | 'title'>,
  options?: { singlePageViewport?: boolean },
): SketchbookSpread[] {
  const singlePageViewport = options?.singlePageViewport ?? false;
  const spreads: SketchbookSpread[] = [];
  const cover = book.coverImage.trim();
  const backCover = book.backCoverImage.trim();
  const validPages = book.pages
    .map((page) => ({ image: page.image.trim(), caption: page.caption.trim() }))
    .filter((page) => page.image.length > 0);
  const totalPages = validPages.length;

  if (cover) {
    spreads.push({
      kind: 'cover',
      label: 'Cover',
      image: cover,
      caption: '',
    });
  }

  if (book.pageFormat === 'spread') {
    validPages.forEach((page, index) => {
      const spreadNumber = index + 1;
      spreads.push({
        kind: 'full-spread',
        label: `Spread ${spreadNumber} / ${totalPages}`,
        spreadNumber,
        image: page.image,
        caption: page.caption,
      });
    });
  } else if (singlePageViewport) {
    validPages.forEach((page, index) => {
      const pageNumber = index + 1;
      spreads.push({
        kind: 'single-page',
        label: `${pageNumber} / ${totalPages}`,
        pageNumber,
        image: page.image,
        caption: page.caption,
      });
    });
  } else {
    for (let index = 0; index < totalPages; index += 2) {
      const leftPage = validPages[index];
      const rightPage = validPages[index + 1] ?? null;
      const leftNum = index + 1;
      const rightNum = rightPage ? index + 2 : null;
      spreads.push({
        kind: 'double-spread',
        label: rightNum ? `${leftNum}–${rightNum} / ${totalPages}` : `${leftNum} / ${totalPages}`,
        left: { pageNumber: leftNum, image: leftPage.image, caption: leftPage.caption },
        right: rightPage && rightNum
          ? { pageNumber: rightNum, image: rightPage.image, caption: rightPage.caption }
          : null,
      });
    }
  }

  if (backCover) {
    spreads.push({
      kind: 'back-cover',
      label: 'Back Cover',
      image: backCover,
      caption: '',
    });
  }

  return spreads;
}

export function publishableSketchbooks(items: readonly SketchbookItem[]): SketchbookItem[] {
  return items.filter(
    (item) => item.coverImage.trim().length > 0 || item.pages.some((p) => p.image.trim().length > 0),
  );
}

export const portfolioPageSchema = listingPageSchema.extend({
  subtitle: z.preprocess(
    (value) => clearLegacyInstructionalCopy(value, LEGACY_INSTRUCTIONAL_PORTFOLIO_SUBTITLES),
    z.string().default(''),
  ),
  layout: z.object({
    gridColumns: portfolioGridColumnsSchema.default('3'),
    showFilters: z.boolean().default(true),
    headerAlign: cardAlignSchema.default('center'),
    masonry: z.boolean().default(false),
    imageFit: portfolioImageFitSchema.default('cover'),
    thumbAspect: portfolioThumbAspectSchema.default('square'),
    imageShape: photoShapeOverrideSchema.default('inherit'),
    photoFrame: photoFrameOverrideSchema.default('inherit'),
    showFeaturedBadge: z.boolean().default(true),
    showSoldBadge: z.boolean().default(false),
    showMeta: z.boolean().default(true),
    showPrice: z.boolean().default(false),
    includeUnlistedCategories: z.boolean().default(false),
  }).default(DEFAULT_PORTFOLIO_LAYOUT),
  categories: z.preprocess(normalizePortfolioCategories, z.array(portfolioCategorySchema)).default([]),
  artworkDetailLayout: productDetailLayoutSchema.default('standard'),
  sketchbooks: portfolioSketchbooksConfigSchema.default(DEFAULT_PORTFOLIO_SKETCHBOOKS),
});

const DEFAULT_SHOP_LAYOUT = {
  gridColumns: '3' as const,
  showFilters: true,
  filterStyle: 'sidebar' as const,
  headerAlign: 'center' as const,
  showSearch: true,
  showCount: true,
  showSort: true,
  thumbAspect: 'square' as const,
  imageFit: 'cover' as const,
  imageShape: 'inherit' as const,
  photoFrame: 'inherit' as const,
  showCardMeta: true,
  showCardDescription: true,
  showCardQuickActions: true,
  showAddToCart: false,
  addToCartStyle: 'below' as const,
  showStockBadge: true,
  showSoldBadge: true,
  featuredBadgeLabel: 'Featured',
};

export const shopPageSchema = listingPageSchema.extend({
  layout: z.object({
    gridColumns: portfolioGridColumnsSchema.default('3'),
    showFilters: z.boolean().default(true),
    filterStyle: shopFilterStyleSchema.default('sidebar'),
    headerAlign: cardAlignSchema.default('center'),
    showSearch: z.boolean().default(true),
    showCount: z.boolean().default(true),
    showSort: z.boolean().default(true),
    thumbAspect: portfolioThumbAspectSchema.default('square'),
    imageFit: portfolioImageFitSchema.default('cover'),
    imageShape: photoShapeOverrideSchema.default('inherit'),
    photoFrame: photoFrameOverrideSchema.default('inherit'),
    showCardMeta: z.boolean().default(true),
    showCardDescription: z.boolean().default(true),
    showCardQuickActions: z.boolean().default(true),
    showAddToCart: z.boolean().default(false),
    addToCartStyle: addToCartStyleSchema.default('below'),
    showStockBadge: z.boolean().default(true),
    showSoldBadge: z.boolean().default(true),
    featuredBadgeLabel: z.string().default('Featured'),
  }).default(DEFAULT_SHOP_LAYOUT),
  searchPlaceholder: z.preprocess(
    (value) => (
      value === 'Search artworks, categories, or artists...'
        ? 'Search artworks by title, medium, or category…'
        : value
    ),
    z.string().default('Search artworks by title, medium, or category…'),
  ),
  showRecentlyViewed: z.boolean().default(false),
  showRecommendations: z.boolean().default(false),
  showPurchaseInfo: z.boolean().default(false),
  checkoutTrustCopy: z.string().default('Your payment information is processed securely by Stripe. We never store your payment details.'),
  checkoutPageTitle: z.string().default('Checkout'),
  checkoutPageSubtitle: z.string().default('Complete your purchase securely'),
  checkoutStepContact: z.string().default('Contact'),
  checkoutStepShipping: z.string().default('Shipping'),
  checkoutStepReview: z.string().default('Review & pay'),
  successTitle: z.string().default('Order Confirmed!'),
  successSubtitle: z.string().default('Thank you for your purchase'),
  successNextStepsHtml: z.string().default(`
    <ul>
      <li>You'll receive an order confirmation email shortly</li>
      <li>We'll prepare your artwork for shipping within 2-3 business days</li>
      <li>You'll receive tracking information once your order ships</li>
      <li>All artwork is carefully packaged and fully insured</li>
    </ul>
  `.trim()),
  productDetailLayout: productDetailLayoutSchema.default('standard'),
  purchaseInfo: z.object({
    title: z.string().default('Purchase Information'),
    authenticityTitle: z.string().default('Authenticity'),
    authenticityText: z.string().default('Original works ship with a signed note of authenticity from the studio.'),
    shippingTitle: z.string().default('Shipping'),
    shippingText: z.string().default('Carefully packaged and insured shipping worldwide. Domestic shipping starts at $15.'),
    commissionsTitle: z.string().default('Commissions'),
    commissionsText: z.string().default('Interested in a custom piece? Contact me to discuss commission opportunities.'),
    ctaLabel: z.string().default('Contact for Inquiries'),
  }).default({
    title: 'Purchase Information',
    authenticityTitle: 'Authenticity',
    authenticityText: 'Original works ship with a signed note of authenticity from the studio.',
    shippingTitle: 'Shipping',
    shippingText: 'Carefully packaged and insured shipping worldwide. Domestic shipping starts at $15.',
    commissionsTitle: 'Commissions',
    commissionsText: 'Interested in a custom piece? Contact me to discuss commission opportunities.',
    ctaLabel: 'Contact for Inquiries',
  }),
});

export const updatesFeedLayoutSchema = z.enum(['timeline', 'grid']);
export const orderProgressPostModeSchema = z.enum(['off', 'draft', 'publish']);

export const blogPageSchema = listingPageSchema.extend({
  headerAlign: cardAlignSchema.default('center'),
  subscribeLabel: z.string().default('Subscribe for Updates'),
  showSubscribe: z.boolean().default(true),
  showRss: z.boolean().default(false),
  feedLayout: updatesFeedLayoutSchema.default('timeline'),
  showFormatFilters: z.boolean().default(false),
  journalLabel: z.string().default('Journal'),
  studioLabel: z.string().default('Studio'),
  showPrivateSection: z.boolean().default(true),
  privateSectionTitle: z.string().default('For collectors'),
  privateSectionSubtitle: z.string().default('Private studio notes and process videos shared with selected collectors.'),
  privateSignInLabel: z.string().default('Sign in to see collector updates'),
  quickLookLabel: z.string().default('Quick look'),
  saveUpdateLabel: z.string().default('Save'),
  askArtistLabel: z.string().default('Ask the artist'),
  featuredLabel: z.string().default('Featured'),
  publicTabLabel: z.string().default('Public'),
  allFilterLabel: z.string().default('All'),
  showFeedDate: z.boolean().default(true),
  showFeedAuthor: z.boolean().default(true),
  showFeedTags: z.boolean().default(true),
  showComments: z.boolean().default(true),
  showLikes: z.boolean().default(true),
  commentsLabel: z.string().default('Comments'),
  likeLabel: z.string().default('Like'),
  autoOrderProgressPost: orderProgressPostModeSchema.default('draft'),
  autoOrderProgressExcerpt: z.string().default('Work has started in the studio on {{summary}}. This private update is linked to your order. More photos and notes will appear here as the piece progresses.'),
  digestEnabled: z.boolean().default(true),
  digestIntervalDays: z.coerce.number().int().min(1).max(30).default(7),
  digestSubject: z.string().default('Recent studio updates'),
  digestIntro: z.string().default('Here is what has been happening in the studio:'),
  collectorDigestEnabled: z.boolean().default(true),
  collectorDigestSubject: z.string().default('New collector studio updates'),
  collectorDigestIntro: z.string().default('New private studio notes shared with you:'),
});

export type SiteIdentityContent = z.infer<typeof siteIdentitySchema>;
export type HomePageContent = z.infer<typeof homePageSchema>;
export type BioPageContent = z.infer<typeof bioPageSchema>;
export type ContactPageContent = z.infer<typeof contactPageSchema>;
export type ListingPageContent = z.infer<typeof listingPageSchema>;
export type PortfolioPageContent = z.infer<typeof portfolioPageSchema>;
export type ShopPageContent = z.infer<typeof shopPageSchema>;
export type BlogPageContent = z.infer<typeof blogPageSchema>;

export type PostEngagementState = {
  likeCount: number;
  commentCount: number;
  liked: boolean;
  saved: boolean;
};

export type EngagementComment = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
  canRemove: boolean;
};

const UPDATES_FEED_COPY_KEYS = [
  'journalLabel',
  'studioLabel',
  'privateSectionTitle',
  'quickLookLabel',
  'saveUpdateLabel',
  'askArtistLabel',
  'featuredLabel',
  'showFeedDate',
  'showFeedAuthor',
  'showFeedTags',
  'showComments',
  'showLikes',
  'commentsLabel',
  'likeLabel',
] as const satisfies ReadonlyArray<keyof BlogPageContent>;

/** Updates page settings the feed, quick look, and post engagement read on the client. */
export type UpdatesFeedCopy = Pick<BlogPageContent, (typeof UPDATES_FEED_COPY_KEYS)[number]>;

export function updatesFeedCopy(blog: BlogPageContent): UpdatesFeedCopy {
  return Object.fromEntries(UPDATES_FEED_COPY_KEYS.map((key) => [key, blog[key]])) as UpdatesFeedCopy;
}

export const customPageSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).default('Untitled page'),
  slug: z.string().min(1),
  status: z.enum(['draft', 'published']).default('draft'),
  seoDescription: z.string().default(''),
  showHeader: z.boolean().default(true),
  headerAlign: z.enum(['left', 'center']).default('center'),
  headerSurface: z.enum(['canvas', 'tinted', 'brand']).default('canvas'),
  subtitle: z.string().default(''),
  canvasColor: optionalHexColor,
  contentWidth: z.enum(['narrow', 'standard', 'wide']).default('standard'),
  blocks: z.array(customPageBlockSchema).default([]),
  updatedAt: z.string().default(''),
});

export type CustomPageContent = z.infer<typeof customPageSchema>;

function normalizeCustomPagesPayload(value: unknown): { pages: CustomPageContent[] } {
  const rawList = Array.isArray(value)
    ? value
    : value && typeof value === 'object' && Array.isArray((value as { pages?: unknown }).pages)
      ? (value as { pages: unknown[] }).pages
      : [];

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const pages: CustomPageContent[] = [];

  for (let index = 0; index < rawList.length; index += 1) {
    const entry = rawList[index];
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const rawId = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : `page-${index + 1}`;
    const id = seenIds.has(rawId) ? `${rawId}-${index + 1}` : rawId;
    seenIds.add(id);

    const rawTitle = typeof record.title === 'string' && record.title.trim() ? record.title.trim() : 'Untitled page';
    const rawSlug = typeof record.slug === 'string' && record.slug.trim() ? record.slug.trim() : rawTitle;
    const slug = uniqueCustomPageSlug(rawSlug, seenSlugs);
    seenSlugs.add(slug);

    const parsed = customPageSchema.safeParse({
      ...record,
      id,
      title: rawTitle,
      slug,
    });
    if (parsed.success) {
      pages.push(parsed.data);
    }
  }

  return { pages };
}

export const customPagesSchema = z.preprocess(
  normalizeCustomPagesPayload,
  z.object({
    pages: z.array(customPageSchema).default([]),
  }),
);

export type CustomPagesContent = z.infer<typeof customPagesSchema>;

export const DEFAULT_CUSTOM_PAGES: CustomPagesContent = {
  pages: [],
};

function makeShortId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createCustomPageBlock(type: CustomPageBlockType): CustomPageBlock {
  const id = makeShortId(type);
  switch (type) {
    case 'hero':
      return {
        id,
        type: 'hero',
        surface: 'tinted',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'full',
        align: 'center',
        textScale: 'standard',
        eyebrow: '',
        heading: '',
        subtitle: '',
        image: '',
        imageAlt: '',
        imagePlacement: 'background',
        imageShape: 'inherit',
        photoFrame: 'inherit',
        height: 'compact',
        primaryLabel: '',
        primaryHref: '',
        secondaryLabel: '',
        secondaryHref: '',
        buttonColor: '',
      };
    case 'text':
      return {
        id,
        type: 'text',
        surface: 'canvas',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'narrow',
        align: 'left',
        textScale: 'standard',
        heading: '',
        bodyHtml: '',
      };
    case 'split':
      return {
        id,
        type: 'split',
        surface: 'canvas',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'standard',
        align: 'left',
        textScale: 'standard',
        mediaSide: 'left',
        image: '',
        imageAlt: '',
        imageAspect: 'auto',
        imageShape: 'inherit',
        photoFrame: 'inherit',
        eyebrow: '',
        heading: '',
        bodyHtml: '',
        ctaLabel: '',
        ctaHref: '',
        cardBgColor: '',
        buttonColor: '',
      };
    case 'gallery':
      return {
        id,
        type: 'gallery',
        surface: 'canvas',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'wide',
        align: 'left',
        textScale: 'standard',
        heading: '',
        intro: '',
        images: [],
        layout: 'grid',
        columns: 3,
        aspect: 'square',
        imageShape: 'inherit',
        photoFrame: 'inherit',
        ctaLabel: '',
        ctaHref: '',
        buttonColor: '',
      };
    case 'columns':
      return {
        id,
        type: 'columns',
        surface: 'tinted',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'standard',
        align: 'left',
        textScale: 'standard',
        heading: '',
        intro: '',
        columns: 3,
        cardChrome: 'inherit',
        imageShape: 'inherit',
        photoFrame: 'inherit',
        items: [
          { id: makeShortId('col'), image: '', imageAlt: '', imageShape: 'inherit', photoFrame: 'inherit', title: '', bodyHtml: '', linkLabel: '', linkHref: '' },
          { id: makeShortId('col'), image: '', imageAlt: '', imageShape: 'inherit', photoFrame: 'inherit', title: '', bodyHtml: '', linkLabel: '', linkHref: '' },
        ],
      };
    case 'quote':
      return {
        id,
        type: 'quote',
        surface: 'tinted',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'narrow',
        align: 'center',
        textScale: 'standard',
        quote: '',
        attribution: '',
        role: '',
      };
    case 'cta':
      return {
        id,
        type: 'cta',
        surface: 'brand',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'standard',
        align: 'center',
        textScale: 'standard',
        heading: '',
        body: '',
        primaryLabel: '',
        primaryHref: '',
        secondaryLabel: '',
        secondaryHref: '',
        buttonColor: '',
      };
    case 'embed':
      return {
        id,
        type: 'embed',
        surface: 'canvas',
        customBgColor: '',
        customTextColor: '',
        customHeadingColor: '',
        width: 'standard',
        align: 'left',
        textScale: 'standard',
        module: 'shop-grid',
        heading: '',
        intro: '',
        category: '',
        columns: 3,
        limit: 6,
        buttonLabel: '',
        subject: '',
        marqueeText: '',
        marqueeSeparator: '✦',
        marqueeSize: 'compact',
        marqueeStyle: 'marquee',
        linkHref: '',
        linkLabel: '',
        dividerStyle: 'line',
        dividerColor: '',
        dividerBottomColor: '',
      };
  }
}

export function createBlankCustomPage(
  existingPages: CustomPageContent[],
  options?: { title?: string; slug?: string },
): CustomPageContent {
  const title = options?.title?.trim() || 'New page';
  const slug = uniqueCustomPageSlug(options?.slug?.trim() || title, existingPages.map((p) => p.slug));
  return {
    id: makeShortId('pg'),
    title,
    slug,
    status: 'draft',
    seoDescription: '',
    showHeader: true,
    headerAlign: 'center',
    headerSurface: 'canvas',
    subtitle: '',
    canvasColor: '',
    contentWidth: 'standard',
    blocks: [createCustomPageBlock('text')],
    updatedAt: new Date().toISOString(),
  };
}

export type SiteContentByPage = {
  identity: SiteIdentityContent;
  home: HomePageContent;
  bio: BioPageContent;
  contact: ContactPageContent;
  portfolio: PortfolioPageContent;
  shop: ShopPageContent;
  blog: BlogPageContent;
  customPages: CustomPagesContent;
};

export const PAGE_SCHEMAS = {
  identity: siteIdentitySchema,
  home: homePageSchema,
  bio: bioPageSchema,
  contact: contactPageSchema,
  portfolio: portfolioPageSchema,
  shop: shopPageSchema,
  blog: blogPageSchema,
  customPages: customPagesSchema,
} as const;

export function visibleHtmlText(html: string): string {
  let output = '';
  let inTag = false;
  for (let index = 0; index < html.length; index += 1) {
    const char = html[index];
    if (char === '<') {
      inTag = true;
      continue;
    }
    if (char === '>') {
      inTag = false;
      output += ' ';
      continue;
    }
    if (!inTag) {
      output += char;
    }
  }
  return output.split(' ').filter(Boolean).join(' ').trim();
}

export function htmlHasVisibleText(html: string): boolean {
  return visibleHtmlText(html).length > 0;
}

export function headerDisplayName(identity: SiteIdentityContent): string {
  const shortName = identity.headerName.trim();
  return shortName || identity.siteName;
}

/** Reject placeholder CMS strings so stored drafts do not override seeded defaults on public pages. */
export function isMeaningfulSiteText(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const normalized = trimmed.toLowerCase();
  return normalized !== 'untitled' && normalized !== 'filler' && normalized !== 'placeholder' && normalized !== 'tbd';
}

export function safeExternalHref(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/** Allows safe internal site paths (e.g. /shop) or http(s) URLs for announcements/banners. */
export function safeSiteHref(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return safeExternalHref(trimmed);
}

export function instagramProfileHref(handleOrUrl: string | null | undefined): string | null {
  const trimmed = handleOrUrl?.trim();
  if (!trimmed) return null;
  const direct = safeExternalHref(trimmed);
  if (direct) return direct;
  const username = trimmed.replace(/^@+/, '').trim();
  if (!username || !/^[a-zA-Z0-9._]{1,30}$/.test(username)) return null;
  return `https://www.instagram.com/${encodeURIComponent(username)}/`;
}

export const DEFAULT_PRIVACY_HTML = [
  '<p>We collect the information needed to operate this site, respond to inquiries, process orders, deliver artwork, and send updates when a visitor subscribes or creates an account.</p>',
  '<p>Order and payment details are handled through secure service providers. Payment card details are processed by Stripe and are not stored by this site.</p>',
  '<p>Marketing emails are sent only when a visitor subscribes, creates an account, or begins a purchase flow that supports customer service follow-up. Each email may include unsubscribe or contact options where applicable.</p>',
  '<p>Contact the studio to request access, correction, or deletion of personal information associated with your account or order history.</p>',
].join('\n');

export const DEFAULT_TERMS_HTML = [
  "<p>By using this site, you agree to use it for lawful purchases, inquiries, and account activity related to the artist's work.</p>",
  '<p>Artwork availability, pricing, shipping costs, and estimated delivery dates may change before checkout is completed. A purchase is confirmed only after payment is successfully processed.</p>',
  '<p>Original artwork and digital content remain protected by copyright. Purchasing an artwork does not transfer reproduction, licensing, or commercial-use rights unless separately agreed in writing.</p>',
  '<p>Questions about an order, commission, shipment, return, or damaged delivery should be sent through the contact page so the studio can review the request.</p>',
].join('\n');

export const DEFAULT_SHIPPING_RETURNS_HTML = [
  '<h2>Processing &amp; Packaging</h2>',
  '<p>Each original artwork and print is inspected and carefully packaged in the studio using protective, archival materials. Orders typically ship within 3–7 business days unless a longer framing, varnishing, or studio lead time is noted on the listing. You will receive tracking details by email as soon as your package is on its way.</p>',
  '<h2>Shipping &amp; Local Pickup</h2>',
  '<p>Domestic and international shipping rates are calculated at checkout based on size, weight, and destination. When studio pickup or local delivery is available for a piece, pickup details are arranged directly by email after purchase. International buyers are responsible for any customs duties, import taxes, or local handling fees charged upon delivery.</p>',
  '<h2>Damaged or Lost Shipments</h2>',
  '<p>If an artwork arrives damaged or a shipment appears lost in transit, please contact the studio within 7 days of delivery (or expected delivery) with your order number and clear photos of both the packaging and the piece. We will work with the carrier and arrange a replacement, repair, or refund.</p>',
  '<h2>Returns &amp; Exchanges</h2>',
  '<p>If you are not completely happy with an eligible artwork or print, please reach out within 14 days of delivery to request a return or exchange. Returned works must be shipped back in their original condition and protective packaging, insured and with tracking. Return shipping costs are the buyer&rsquo;s responsibility unless the item arrived damaged or incorrect.</p>',
  '<p>Custom commissions, personalized pieces, and digital downloads are final sale once work has begun or files have been delivered, except in cases of transit damage.</p>',
  '<h2>Refunds</h2>',
  '<p>Once a return is received and inspected in the studio—or a damage claim is verified—approved refunds are issued back to your original payment method. Please allow 5–10 business days for your bank or card issuer to post the credit.</p>',
].join('\n');

export type LegalPageKey = 'privacy' | 'terms' | 'shippingReturns';

export type LegalPageDefinition = {
  key: LegalPageKey;
  settingKey: 'LEGAL_PRIVACY_HTML' | 'LEGAL_TERMS_HTML' | 'LEGAL_SHIPPING_RETURNS_HTML';
  href: '/privacy' | '/terms' | '/shipping-returns';
  title: string;
  editorLabel: string;
  defaultButtonLabel: string;
  defaultHtml: string;
};

export const LEGAL_PAGES: readonly LegalPageDefinition[] = [
  {
    key: 'privacy',
    settingKey: 'LEGAL_PRIVACY_HTML',
    href: '/privacy',
    title: 'Privacy Policy',
    editorLabel: 'Privacy policy',
    defaultButtonLabel: 'Load default privacy policy to customize',
    defaultHtml: DEFAULT_PRIVACY_HTML,
  },
  {
    key: 'terms',
    settingKey: 'LEGAL_TERMS_HTML',
    href: '/terms',
    title: 'Terms of Service',
    editorLabel: 'Terms of service',
    defaultButtonLabel: 'Load default terms of service to customize',
    defaultHtml: DEFAULT_TERMS_HTML,
  },
  {
    key: 'shippingReturns',
    settingKey: 'LEGAL_SHIPPING_RETURNS_HTML',
    href: '/shipping-returns',
    title: 'Shipping, Returns & Refunds',
    editorLabel: 'Shipping, returns & refunds',
    defaultButtonLabel: 'Load default shipping, returns & refunds policy to customize',
    defaultHtml: DEFAULT_SHIPPING_RETURNS_HTML,
  },
] as const;

export function syncNavigationWithCustomPages(
  navigation: NavItem[],
  customPages: CustomPageContent[],
): NavItem[] {
  const pagesById = new Map(customPages.map((page) => [page.id, page]));
  return normalizeNavigation(navigation).flatMap((item) => {
    const customId = customPageIdFromNavKey(item.key);
    if (!customId) return [item];
    const page = pagesById.get(customId);
    if (!page) return [];
    return [{
      ...item,
      href: `/${page.slug}`,
      label: item.label.trim() || page.title,
    }];
  });
}

function resolveNavItems(
  identity: SiteIdentityContent,
  customPages?: CustomPageContent[],
  options?: { includeDrafts?: boolean },
): NavItem[] {
  const normalized = normalizeNavigation(identity.navigation);
  if (!customPages) {
    return normalized.filter((item) => !isCustomNavKey(item.key));
  }
  const pagesById = new Map(customPages.map((page) => [page.id, page]));
  return normalized.flatMap((item) => {
    const customId = customPageIdFromNavKey(item.key);
    if (!customId) return [item];
    const page = pagesById.get(customId);
    if (!page) return [];
    if (page.status !== 'published' && !options?.includeDrafts) return [];
    return [{
      ...item,
      href: `/${page.slug}`,
      label: item.label.trim() || page.title,
    }];
  });
}

export function visibleNavItems(
  identity: SiteIdentityContent,
  customPages?: CustomPageContent[],
  options?: { includeDrafts?: boolean },
): NavItem[] {
  return resolveNavItems(identity, customPages, options).filter((item) => item.visible);
}

export function footerNavItems(
  identity: SiteIdentityContent,
  customPages?: CustomPageContent[],
  options?: { includeDrafts?: boolean },
): NavItem[] {
  return resolveNavItems(identity, customPages, options).filter((item) => item.showInFooter);
}

export function visibleInquiryTypes(contact: ContactPageContent): ContactInquiryType[] {
  return normalizeInquiryTypes(contact.form.inquiryTypes).filter((item) => item.visible);
}

export function defaultInquiryType(contact: ContactPageContent): ContactInquiryKey {
  return visibleInquiryTypes(contact)[0]?.key ?? 'general';
}

export function homeHeroCtas(home: HomePageContent): Array<{ key: HeroCtaKey; href: string; label: string; variant: 'primary' | 'secondary' }> {
  const labels: Record<HeroCtaKey, string> = {
    shop: home.hero.ctaShop,
    portfolio: home.hero.ctaPortfolio,
    contact: home.hero.ctaContact,
  };
  const keys: HeroCtaKey[] = ['shop', 'portfolio', 'contact'];
  const primary = home.hero.primaryCta;
  const ordered = [primary, ...keys.filter((key) => key !== primary)];
  const visible = home.hero.showSecondaryCtas ? ordered : [primary];
  return visible
    .filter((key) => labels[key].trim().length > 0)
    .map((key, index) => ({
      key,
      href: HERO_CTA_HREFS[key],
      label: labels[key],
      variant: index === 0 ? 'primary' : 'secondary',
    }));
}

export const DEFAULT_SITE_IDENTITY: SiteIdentityContent = {
  siteName: 'Artist Studio',
  headerName: '',
  logoImage: '',
  logoDisplay: 'logo-only',
  tagline: '',
  footerTagline: '',
  copyrightName: 'Artist Studio',
  navigation: DEFAULT_NAVIGATION,
  theme: DEFAULT_SITE_THEME,
  announcement: DEFAULT_SITE_ANNOUNCEMENT,
  footerBanner: DEFAULT_FOOTER_BANNER,
  footer: {
    quickLinksHeading: 'Quick Links',
    legalHeading: 'Legal',
    showBrandBlock: true,
    showQuickLinks: true,
    showLegal: true,
    showContactDetails: false,
    quickContact: { show: false, heading: "Let's chat!", buttonLabel: 'Send', cardColor: '' },
    extraColumn: { show: false, heading: '', bodyHtml: '', image: '', imageShape: 'rounded', ctaLabel: '', ctaHref: '' },
  },
};

/** Catalog size at/under which shop filter chrome stays quiet (categories + availability only). */
export const QUIET_SHOP_CATALOG_LIMIT = 12;

export const DEFAULT_HOME_PAGE: HomePageContent = {
  canvasColor: '',
  layoutTemplate: 'classic',
  sectionOrder: [...HOME_SECTION_KEYS],
  blocks: [],
  hero: {
    showSection: true,
    surface: 'tinted',
    backgroundColor: '',
    textColor: '',
    align: 'center',
    titleLine1: 'Original Art',
    titleLine2: '',
    subtitle: '',
    ctaShop: 'Shop',
    ctaPortfolio: 'View Portfolio',
    ctaContact: 'Get in Touch',
    portraitImage: '',
    stripImages: [],
    stripGapColor: '',
    imageShape: 'inherit',
    photoFrame: 'inherit',
    height: 'compact',
    imagePlacement: 'inline',
    imageFocus: 'upper',
    primaryCta: 'shop',
    showSecondaryCtas: false,
  },
  featured: {
    title: 'Featured Works',
    description: '',
    cta: 'View Full Portfolio →',
    emptyMessage: 'Featured artworks coming soon...',
    showDescriptions: false,
    showSection: true,
    backgroundColor: '',
    textColor: '',
    source: 'portfolio',
    selectionMode: 'featured_flag',
    manualSlugs: [],
    limit: 3,
    columns: '3',
    thumbAspect: 'inherit',
    imageFit: 'inherit',
    imageShape: 'inherit',
    photoFrame: 'inherit',
  },
  about: {
    title: 'About the Artist',
    paragraph1: '',
    paragraph2: '',
    cta: 'Get in Touch',
    studioImage: '',
    imageShape: 'inherit',
    photoFrame: 'inherit',
    showSection: false,
    backgroundColor: '',
    textColor: '',
  },
  blog: {
    title: 'Latest updates',
    description: '',
    cta: 'See all updates →',
    emptyMessage: 'Updates coming soon...',
    showSection: false,
    backgroundColor: '',
    textColor: '',
  },
  newsletter: {
    title: 'Studio notes',
    description: '',
    placeholder: 'Enter your email',
    buttonLabel: 'Subscribe',
    disclaimer: '',
    showSection: true,
    backgroundColor: '',
    textColor: '',
  },
};

/** Statement-first blank slate — no prestige CV filler for day-one artists. */
export const DEFAULT_BIO_PAGE: BioPageContent = {
  canvasColor: '',
  sectionOrder: ['statement', 'studio', 'background', 'achievements', 'collections', 'cta'],
  hero: {
    title: 'About',
    subtitle: '',
    headerAlign: 'center',
    height: 'compact',
    portraitImage: '',
    portraitImageAlt: '',
    imageShape: 'inherit',
    photoFrame: 'inherit',
    ctaPortfolio: 'View Portfolio',
    ctaContact: 'Get in Touch',
  },
  statementTitle: 'Artist Statement',
  backgroundTitle: 'Background',
  achievementsTitle: 'Shows & Recognition',
  studioTitle: 'Studio Practice',
  collectionsTitle: 'Collections & Press',
  studioImage: '',
  studioImageAlt: '',
  artistStatementHtml: '',
  backgroundHtml: '',
  achievementsHtml: '',
  studioPracticeHtml: '',
  collectionsHtml: '',
  cta: {
    title: 'Get in touch',
    subtitle: '',
    portfolioLabel: 'Explore Portfolio',
    shopLabel: 'Available Works',
    contactLabel: 'Contact',
  },
  showStatement: true,
  showBackground: false,
  showAchievements: false,
  showStudio: false,
  showCollections: false,
  showCta: true,
};

export const DEFAULT_CONTACT_PAGE: ContactPageContent = {
  canvasColor: '',
  header: {
    title: 'Contact',
    subtitle: '',
    align: 'center',
    height: 'compact',
  },
  form: {
    title: 'Send a Message',
    successMessage: "Thank you for your message! I'll get back to you soon.",
    inquiryLabel: 'Type of Inquiry',
    nameLabel: 'Name',
    emailLabel: 'Email',
    subjectLabel: 'Subject',
    messageLabel: 'Message',
    submitLabel: 'Send Message',
    namePlaceholder: 'Your name',
    emailPlaceholder: 'your@email.com',
    subjectPlaceholder: "What's this about?",
    messagePlaceholder: 'Write your message...',
    inquiryTypes: DEFAULT_CONTACT_INQUIRY_TYPES,
  },
  sidebar: {
    connectTitle: "Let's Connect",
    connectText: '',
    location: '',
    instagramHandle: '',
    contactInfoTitle: 'Contact Information',
    responseTimeTitle: 'Response Time',
    commissionTitle: 'Commission Work',
    responseTimeHtml: '',
    commissionHtml: '',
  },
  portraitImage: '',
};

export const DEFAULT_PORTFOLIO_PAGE: PortfolioPageContent = {
  title: 'Portfolio',
  subtitle: '',
  canvasColor: '',
  hero: { height: 'compact' },
  layout: { ...DEFAULT_PORTFOLIO_LAYOUT },
  categories: [],
  artworkDetailLayout: 'standard',
  sketchbooks: { ...DEFAULT_PORTFOLIO_SKETCHBOOKS, items: [] },
};

export const DEFAULT_SHOP_PAGE: ShopPageContent = {
  title: 'Shop',
  subtitle: '',
  canvasColor: '',
  hero: { height: 'compact' },
  layout: { ...DEFAULT_SHOP_LAYOUT },
  searchPlaceholder: 'Search artworks by title, medium, or category…',
  checkoutTrustCopy: 'Your payment information is processed securely by Stripe. We never store your payment details.',
  checkoutPageTitle: 'Checkout',
  checkoutPageSubtitle: 'Complete your purchase securely',
  checkoutStepContact: 'Contact',
  checkoutStepShipping: 'Shipping',
  checkoutStepReview: 'Review & pay',
  successTitle: 'Order Confirmed!',
  successSubtitle: 'Thank you for your purchase',
  successNextStepsHtml: `
    <ul>
      <li>You'll receive an order confirmation email shortly</li>
      <li>We'll prepare your artwork for shipping within 2-3 business days</li>
      <li>You'll receive tracking information once your order ships</li>
      <li>All artwork is carefully packaged and fully insured</li>
    </ul>
  `.trim(),
  productDetailLayout: 'standard',
  showRecentlyViewed: false,
  showRecommendations: false,
  showPurchaseInfo: false,
  purchaseInfo: {
    title: 'Purchase Information',
    authenticityTitle: 'Authenticity',
    authenticityText: '',
    shippingTitle: 'Shipping',
    shippingText: '',
    commissionsTitle: 'Commissions',
    commissionsText: '',
    ctaLabel: 'Contact for Inquiries',
  },
};

export const DEFAULT_BLOG_PAGE: BlogPageContent = {
  title: 'Updates',
  subtitle: '',
  canvasColor: '',
  hero: { height: 'compact' },
  headerAlign: 'center',
  subscribeLabel: 'Subscribe for Updates',
  showSubscribe: true,
  showRss: false,
  feedLayout: 'timeline',
  showFormatFilters: false,
  journalLabel: 'Journal',
  studioLabel: 'Studio',
  showPrivateSection: true,
  privateSectionTitle: 'For collectors',
  privateSectionSubtitle: 'Private studio notes and process videos shared with selected collectors.',
  privateSignInLabel: 'Sign in to see collector updates',
  quickLookLabel: 'Quick look',
  saveUpdateLabel: 'Save',
  askArtistLabel: 'Ask the artist',
  featuredLabel: 'Featured',
  publicTabLabel: 'Public',
  allFilterLabel: 'All',
  showFeedDate: true,
  showFeedAuthor: true,
  showFeedTags: true,
  showComments: true,
  showLikes: true,
  commentsLabel: 'Comments',
  likeLabel: 'Like',
  autoOrderProgressPost: 'draft',
  autoOrderProgressExcerpt: 'Work has started in the studio on {{summary}}. This private update is linked to your order. More photos and notes will appear here as the piece progresses.',
  digestEnabled: true,
  digestIntervalDays: 7,
  digestSubject: 'Recent studio updates',
  digestIntro: 'Here is what has been happening in the studio:',
  collectorDigestEnabled: true,
  collectorDigestSubject: 'New collector studio updates',
  collectorDigestIntro: 'New private studio notes shared with you:',
};

/** The visual theme a look controls; page layouts stay with their own page tabs. */
export type SiteLookTheme = Omit<SiteTheme, 'artworkPalette'>;

export type SiteLookbookId =
  | 'gallery-wall'
  | 'night-opening'
  | 'warm-print'
  | 'compact-studio'
  | 'farmers-market'
  | 'dark-atelier'
  | 'botanical-zine';

export type SiteLookbook = {
  id: SiteLookbookId;
  label: string;
  description: string;
  theme: SiteLookTheme;
};

const { artworkPalette: _unusedPalette, ...BASE_LOOK_THEME }: SiteTheme = DEFAULT_SITE_THEME;
void _unusedPalette;

export const SITE_LOOKBOOKS: readonly SiteLookbook[] = [
  {
    id: 'gallery-wall',
    label: 'Gallery wall',
    description: 'All white, flat frames, quiet type',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#111827',
      accentColor: '#6b7280',
      fontPreset: 'system',
      cardStyle: 'gallery',
      spacingDensity: 'compact',
      pageTone: 'white',
      cardChrome: 'open',
      motion: 'still',
    },
  },
  {
    id: 'night-opening',
    label: 'Night opening',
    description: 'Deep navy, display serif, bold cards',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#0f172a',
      accentColor: '#0369a1',
      fontPreset: 'editorial',
      cardStyle: 'bold',
      spacingDensity: 'comfortable',
      pageTone: 'soft',
    },
  },
  {
    id: 'warm-print',
    label: 'Warm print shop',
    description: 'Umber on cream paper, book serif',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#78350f',
      accentColor: '#b45309',
      fontPreset: 'serif',
      cardStyle: 'studio',
      spacingDensity: 'comfortable',
      pageTone: 'warm',
    },
  },
  {
    id: 'compact-studio',
    label: 'Compact studio',
    description: 'Moss green, tight rhythm, clean type',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#365314',
      accentColor: '#4d7c0f',
      fontPreset: 'system',
      cardStyle: 'studio',
      spacingDensity: 'compact',
      pageTone: 'soft',
    },
  },
  {
    id: 'farmers-market',
    label: 'Painted market',
    description: 'Mustard awning, studio pink canvas, berry serif, playful motion',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#c80054',
      accentColor: '#9e0044',
      fontPreset: 'playful',
      cardStyle: 'playful',
      spacingDensity: 'comfortable',
      pageTone: 'blush',
      canvasColor: '#ffb6de',
      headingColorMode: 'accent',
      headingStyle: 'editorial',
      cardChrome: 'open',
      cardAlign: 'center',
      motion: 'playful',
      headerLayout: 'centered',
      headerTone: 'custom',
      headerColor: '#e2c832',
      showHeaderTagline: true,
      footerTone: 'custom',
      footerColor: '#a4c3e4',
      sectionEdge: 'scallop',
    },
  },
  {
    id: 'dark-atelier',
    label: 'Dark atelier',
    description: 'Charcoal gallery walls, luminous gold highlights, editorial serif',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#9a3412',
      accentColor: '#f5b971',
      fontPreset: 'editorial',
      cardStyle: 'gallery',
      spacingDensity: 'comfortable',
      pageTone: 'ink',
      canvasColor: '#141312',
      headingColorMode: 'ink',
      headingStyle: 'editorial',
      cardChrome: 'open',
      motion: 'subtle',
      headerLayout: 'split',
      headerTone: 'surface',
      footerTone: 'surface',
      sectionEdge: 'clean',
    },
  },
  {
    id: 'botanical-zine',
    label: 'Botanical zine',
    description: 'Sage canvas, wavy edge, sculptural serif and rounded photos',
    theme: {
      ...BASE_LOOK_THEME,
      primaryColor: '#2d4f38',
      accentColor: '#b91c52',
      fontPreset: 'expressive',
      cardStyle: 'playful',
      spacingDensity: 'comfortable',
      pageTone: 'sage',
      canvasColor: '#eef3eb',
      headingColorMode: 'primary',
      headingStyle: 'normal',
      cardChrome: 'open',
      cardAlign: 'left',
      motion: 'playful',
      headerLayout: 'centered',
      headerTone: 'surface',
      footerTone: 'primary',
      sectionEdge: 'wave',
    },
  },
] as const;

/** Color-only starting points; each pair meets AA contrast on every light page tone. */
export const THEME_PALETTES = [
  { name: 'Charcoal', primaryColor: DEFAULT_THEME_PRIMARY, accentColor: DEFAULT_THEME_ACCENT },
  { name: 'Ocean', primaryColor: '#1e3a5f', accentColor: '#1d4ed8' },
  { name: 'Terracotta', primaryColor: '#7c2d12', accentColor: '#c2410c' },
  { name: 'Sage', primaryColor: '#365314', accentColor: '#4d7c0f' },
  { name: 'Plum', primaryColor: '#581c87', accentColor: '#7e22ce' },
  { name: 'Rose', primaryColor: '#881337', accentColor: '#be123c' },
] as const;

/** Applies a look's visual theme; the artist's saved artwork palette is kept. */
export function applySiteLookbook(theme: SiteTheme, lookbookId: SiteLookbookId): SiteTheme {
  const lookbook = SITE_LOOKBOOKS.find((entry) => entry.id === lookbookId);
  if (!lookbook) return theme;
  return { ...lookbook.theme, artworkPalette: theme.artworkPalette };
}

function sameHex(left: string, right: string): boolean {
  return normalizeHexColor(left, '').toLowerCase() === normalizeHexColor(right, '').toLowerCase();
}

function lookThemeMatches(look: SiteLookTheme, theme: SiteTheme): boolean {
  const lookFonts = resolveThemeFontIds(look);
  const themeFonts = resolveThemeFontIds(theme);
  return (
    sameHex(theme.primaryColor, look.primaryColor)
    && sameHex(theme.accentColor, look.accentColor)
    && themeFonts.headingId === lookFonts.headingId
    && themeFonts.bodyId === lookFonts.bodyId
    && theme.cardStyle === look.cardStyle
    && theme.spacingDensity === look.spacingDensity
    && theme.pageTone === look.pageTone
    && (theme.pageTone !== 'custom' || sameHex(theme.canvasColor, look.canvasColor))
    && theme.textColor.toLowerCase() === look.textColor.toLowerCase()
    && theme.headingColorMode === look.headingColorMode
    && theme.headingStyle === look.headingStyle
    && theme.headingScale === look.headingScale
    && theme.navStyle === look.navStyle
    && theme.imageShape === look.imageShape
    && theme.photoFrame === look.photoFrame
    && theme.buttonStyle === look.buttonStyle
    && theme.cardChrome === look.cardChrome
    && theme.cardAlign === look.cardAlign
    && theme.motion === look.motion
    && theme.headerLayout === look.headerLayout
    && theme.stickyHeader === look.stickyHeader
    && theme.headerTone === look.headerTone
    && (theme.headerTone !== 'custom' || sameHex(theme.headerColor, look.headerColor))
    && theme.headerTextColor.toLowerCase() === look.headerTextColor.toLowerCase()
    && theme.showHeaderTagline === look.showHeaderTagline
    && theme.footerLayout === look.footerLayout
    && theme.footerTone === look.footerTone
    && (theme.footerTone !== 'custom' || sameHex(theme.footerColor, look.footerColor))
    && theme.footerTextColor.toLowerCase() === look.footerTextColor.toLowerCase()
    && theme.sectionEdge === look.sectionEdge
    && theme.sectionEdgeColor.toLowerCase() === look.sectionEdgeColor.toLowerCase()
  );
}

/** Returns the look id when the theme still matches that look exactly, else null. */
export function detectSiteLookbook(theme: SiteTheme): SiteLookbookId | null {
  return SITE_LOOKBOOKS.find((lookbook) => lookThemeMatches(lookbook.theme, theme))?.id ?? null;
}

export const SITE_CONTENT_DEFAULTS = {
  identity: DEFAULT_SITE_IDENTITY,
  home: DEFAULT_HOME_PAGE,
  bio: DEFAULT_BIO_PAGE,
  contact: DEFAULT_CONTACT_PAGE,
  portfolio: DEFAULT_PORTFOLIO_PAGE,
  shop: DEFAULT_SHOP_PAGE,
  blog: DEFAULT_BLOG_PAGE,
  customPages: DEFAULT_CUSTOM_PAGES,
} as const;
