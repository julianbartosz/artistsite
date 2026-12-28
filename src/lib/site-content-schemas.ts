import { z } from 'zod';
import {
  BIO_SECTION_KEYS,
  CONTACT_INQUIRY_KEYS,
  CUSTOM_BLOCK_ALIGN_VALUES,
  CUSTOM_BLOCK_SURFACE_VALUES,
  CUSTOM_BLOCK_WIDTH_VALUES,
  DEFAULT_CONTACT_INQUIRY_TYPES,
  DEFAULT_FOOTER_BANNER,
  DEFAULT_NAVIGATION,
  DEFAULT_PORTFOLIO_LAYOUT,
  DEFAULT_PORTFOLIO_SKETCHBOOKS,
  DEFAULT_SHOP_LAYOUT,
  DEFAULT_SITE_ANNOUNCEMENT,
  DEFAULT_SITE_THEME,
  DEFAULT_THEME_ACCENT,
  DEFAULT_THEME_PRIMARY,
  EMPTY_ARTWORK_PALETTE,
  FONT_PRESET_VALUES,
  HOME_SECTION_KEYS,
  SITE_FONT_VALUES,
  isCustomNavKey,
  isHomeBlockOrderKey,
  isHomeSectionKey,
  isNavPageKey,
  normalizeBioSectionOrder,
  normalizeHexColor,
  normalizeHomeSectionOrder,
  normalizeInquiryTypes,
  normalizeNavigation,
  normalizePortfolioCategories,
  normalizeSwatches,
  uniqueCustomPageSlug,
  type HomeOrderItem,
  type NavItemKey,
} from './site-content-shared';

const optionalImage = z.string().default('');
export const heroCtaKeySchema = z.enum(['shop', 'portfolio', 'contact']);
export const heroHeightSchema = z.enum(['compact', 'full']);
export type HeroHeight = z.infer<typeof heroHeightSchema>;
export type HeroCtaKey = z.infer<typeof heroCtaKeySchema>;
export const heroImagePlacementSchema = z.enum(['inline', 'badge', 'background']);
export const heroImageFocusSchema = z.enum(['top', 'upper', 'center', 'bottom']);
export type HeroImageFocus = z.infer<typeof heroImageFocusSchema>;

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

export const siteFontIdSchema = z.enum(SITE_FONT_VALUES);
export type SiteFontId = z.infer<typeof siteFontIdSchema>;

export const siteFontChoiceSchema = z.union([z.literal('preset'), siteFontIdSchema]);
export type SiteFontChoice = z.infer<typeof siteFontChoiceSchema>;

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

/** Colors sampled from one of the artist's images, kept so they can return to them. */
export const artworkPaletteSchema = z.object({
  image: z.string().default(''),
  swatches: z.preprocess(normalizeSwatches, z.array(z.string())).default([]),
});

export type ArtworkPalette = z.infer<typeof artworkPaletteSchema>;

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
