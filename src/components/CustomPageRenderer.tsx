import React from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/commerce';
import type { ArtworkPiece } from '@/lib/portfolio';
import type {
  CustomBlockSurface,
  CustomBlockWidth,
  CustomPageBlock,
  CustomPageContent,
  ShopPageContent,
  SiteTheme,
} from '@/lib/site-content-shared';
import {
  bestInkForBackground,
  customNavKey,
  normalizeHexColor,
  resolveThemeCanvas,
  safeSiteHref,
} from '@/lib/site-content-shared';
import { ShopProductCard } from '@/components/ProductCard';
import { NewsletterSignup } from '@/components/NewsletterSignup';
import { QuickContactForm } from '@/components/Footer';
import { SectionEdgeDivider } from '@/components/BrandChrome';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';

type CustomPageRendererProps = {
  page: CustomPageContent;
  theme: SiteTheme;
  products?: Product[];
  artworks?: ArtworkPiece[];
  shopLayout?: Partial<ShopPageContent['layout']>;
};

const WIDTH_CLASS: Record<CustomBlockWidth, string> = {
  narrow: 'max-w-3xl mx-auto px-4 sm:px-6 lg:px-8',
  standard: 'max-w-5xl mx-auto px-4 sm:px-6 lg:px-8',
  wide: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
  full: 'w-full px-4 sm:px-6 lg:px-8',
};

const PAGE_WIDTH_CLASS: Record<CustomPageContent['contentWidth'], string> = {
  narrow: 'max-w-3xl mx-auto px-4 sm:px-6 lg:px-8',
  standard: 'max-w-5xl mx-auto px-4 sm:px-6 lg:px-8',
  wide: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
};

const ASPECT_CLASS: Record<'auto' | 'square' | 'portrait' | 'landscape' | 'natural', string> = {
  auto: '',
  natural: '',
  square: 'aspect-square',
  portrait: 'aspect-[4/5]',
  landscape: 'aspect-[3/2]',
};

const IMAGE_SHAPE_CLASS: Record<'inherit' | 'square' | 'rounded' | 'pill' | 'arch', string> = {
  inherit: 'rounded-card',
  square: 'rounded-none',
  rounded: 'rounded-2xl',
  pill: 'rounded-[2rem]',
  arch: 'rounded-t-[999px] rounded-b-xl',
};

function isHexLight(hex: string): boolean {
  return bestInkForBackground(hex).toLowerCase() !== '#ffffff';
}

function hexToRgbChannels(hex: string): string {
  const clean = normalizeHexColor(hex, '#111827').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

function surfaceInkVars(bgHex: string): React.CSSProperties {
  const ink = bestInkForBackground(bgHex);
  const inkRgb = hexToRgbChannels(ink);
  return {
    backgroundColor: bgHex,
    color: ink,
    '--color-heading': ink,
    '--color-heading-rgb': inkRgb,
    '--color-ink': ink,
    '--color-ink-rgb': inkRgb,
    '--color-ink-muted': ink,
    '--color-ink-muted-rgb': inkRgb,
    '--color-ink-subtle': ink,
    '--color-ink-subtle-rgb': inkRgb,
    '--color-border': ink,
    '--color-border-rgb': inkRgb,
  } as React.CSSProperties;
}

function resolveSurface(
  surface: CustomBlockSurface,
  customBgColor: string,
  theme: SiteTheme,
): {
  className: string;
  style?: React.CSSProperties;
  isDark: boolean;
} {
  const canvas = resolveThemeCanvas(theme);
  if (surface === 'brand') {
    const bg = normalizeHexColor(theme.primaryColor, '#111827');
    return {
      className: '',
      style: surfaceInkVars(bg),
      isDark: !isHexLight(bg),
    };
  }

  if (surface === 'custom') {
    const bg = normalizeHexColor(customBgColor, canvas.muted);
    return {
      className: '',
      style: surfaceInkVars(bg),
      isDark: !isHexLight(bg),
    };
  }

  if (surface === 'tinted') {
    return {
      className: 'bg-surface-muted text-ink border-y border-theme-border/60',
      isDark: !isHexLight(canvas.muted),
    };
  }

  if (surface === 'elevated') {
    return {
      className: 'bg-surface-elevated text-ink border-y border-theme-border/70 shadow-sm',
      isDark: !isHexLight(canvas.elevated),
    };
  }

  return {
    className: 'text-ink',
    isDark: !isHexLight(canvas.page),
  };
}

function SafeActionLink({
  href,
  label,
  variant,
  onDark,
}: {
  href: string;
  label: string;
  variant: 'primary' | 'secondary';
  onDark: boolean;
}) {
  const safe = safeSiteHref(href);
  if (!label.trim() || !safe) return null;
  const external = /^https?:\/\//i.test(safe);
  const className = variant === 'primary'
    ? onDark
      ? 'inline-flex items-center justify-center rounded-button bg-white text-gray-900 px-6 py-3 text-sm sm:text-base font-medium shadow-sm transition-opacity hover:opacity-90'
      : 'btn-primary px-6 py-3 text-sm sm:text-base'
    : onDark
      ? 'inline-flex items-center justify-center rounded-button border border-white/60 text-white px-6 py-3 text-sm sm:text-base font-medium transition-colors hover:bg-white/15'
      : 'btn-secondary px-6 py-3 text-sm sm:text-base';

  if (external || safe.startsWith('mailto:') || safe.startsWith('tel:')) {
    return (
      <a
        href={safe}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        className={className}
      >
        {label}
      </a>
    );
  }

  return (
    <Link href={safe} className={className}>
      {label}
    </Link>
  );
}

function proseClass(isDark: boolean, centered: boolean): string {
  return [
    'prose max-w-none leading-relaxed',
    centered ? 'mx-auto text-center' : '',
    isDark
      ? 'prose-invert text-current/90 [&_a]:text-current [&_a]:underline [&_h2]:font-heading [&_h3]:font-heading [&_strong]:text-current'
      : 'text-ink [&_a]:text-primary [&_h2]:font-heading [&_h2]:text-heading [&_h3]:font-heading [&_h3]:text-heading [&_strong]:text-heading',
  ].join(' ');
}

function gridColsClass(columns: 2 | 3 | 4): string {
  if (columns === 2) return 'grid-cols-1 md:grid-cols-2';
  if (columns === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
}

function renderBlock(
  block: CustomPageBlock,
  theme: SiteTheme,
  products: Product[],
  artworks: ArtworkPiece[],
  shopLayout?: Partial<ShopPageContent['layout']>,
) {
  const surface = resolveSurface(block.surface, block.customBgColor, theme);
  const centered = block.align === 'center';
  const containerClass = WIDTH_CLASS[block.width];

  if (block.type === 'hero') {
    const isTall = block.height === 'tall';
    const hasImage = Boolean(block.image.trim());
    const hasActions = Boolean(
      (block.primaryLabel.trim() && safeSiteHref(block.primaryHref))
      || (block.secondaryLabel.trim() && safeSiteHref(block.secondaryHref)),
    );

    if (block.imagePlacement === 'background') {
      const darkTextOnHero = hasImage ? true : surface.isDark;
      return (
        <section
          key={block.id}
          className={`relative overflow-hidden ${surface.className}`}
          style={surface.style}
        >
          {hasImage && (
            <>
              <img
                src={block.image}
                alt={block.imageAlt || block.heading || 'Page banner'}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/45 to-black/60" aria-hidden="true" />
            </>
          )}
          <div
            className={`relative ${containerClass} ${isTall ? 'py-24 sm:py-32 lg:py-40' : 'py-14 sm:py-20'} ${
              centered ? 'text-center' : 'text-left'
            } ${hasImage ? 'text-white' : ''}`}
          >
            <div className={centered ? 'mx-auto max-w-3xl' : 'max-w-3xl'}>
              {block.eyebrow.trim() && (
                <p className={`text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] mb-3 ${hasImage ? 'text-white/85' : 'opacity-75'}`}>
                  {block.eyebrow}
                </p>
              )}
              {block.heading.trim() && (
                <h2 className={`font-heading text-3xl sm:text-5xl font-bold tracking-tight ${hasImage ? 'text-white' : 'text-heading'}`}>
                  {block.heading}
                </h2>
              )}
              {block.subtitle.trim() && (
                <p className={`mt-4 text-base sm:text-lg leading-relaxed ${hasImage ? 'text-white/90' : 'opacity-85'}`}>
                  {block.subtitle}
                </p>
              )}
              {hasActions && (
                <div className={`mt-7 flex flex-wrap gap-3 ${centered ? 'justify-center' : 'justify-start'}`}>
                  <SafeActionLink href={block.primaryHref} label={block.primaryLabel} variant="primary" onDark={darkTextOnHero} />
                  <SafeActionLink href={block.secondaryHref} label={block.secondaryLabel} variant="secondary" onDark={darkTextOnHero} />
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    if (block.imagePlacement === 'split-left' || block.imagePlacement === 'split-right') {
      const mediaFirst = block.imagePlacement === 'split-left';
      return (
        <section key={block.id} className={surface.className} style={surface.style}>
          <div className={`${containerClass} ${isTall ? 'py-16 sm:py-24' : 'py-10 sm:py-16'}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {hasImage && (
                <div className={`lg:col-span-6 ${mediaFirst ? 'lg:order-1' : 'lg:order-2'}`}>
                  <div className="overflow-hidden rounded-card bg-surface-muted shadow-sm">
                    <img
                      src={block.image}
                      alt={block.imageAlt || block.heading || 'Hero image'}
                      className="w-full h-full object-cover max-h-[34rem]"
                    />
                  </div>
                </div>
              )}
              <div className={`${hasImage ? 'lg:col-span-6' : 'lg:col-span-12'} ${mediaFirst ? 'lg:order-2' : 'lg:order-1'} ${centered ? 'text-center' : 'text-left'}`}>
                {block.eyebrow.trim() && (
                  <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] opacity-75 mb-3">
                    {block.eyebrow}
                  </p>
                )}
                {block.heading.trim() && (
                  <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-heading">
                    {block.heading}
                  </h2>
                )}
                {block.subtitle.trim() && (
                  <p className="mt-4 text-base sm:text-lg opacity-85 leading-relaxed">
                    {block.subtitle}
                  </p>
                )}
                {hasActions && (
                  <div className={`mt-7 flex flex-wrap gap-3 ${centered ? 'justify-center' : 'justify-start'}`}>
                    <SafeActionLink href={block.primaryHref} label={block.primaryLabel} variant="primary" onDark={surface.isDark} />
                    <SafeActionLink href={block.secondaryHref} label={block.secondaryLabel} variant="secondary" onDark={surface.isDark} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} ${isTall ? 'py-16 sm:py-24' : 'py-10 sm:py-14'} space-y-8`}>
          {hasImage && (
            <div className="overflow-hidden rounded-card bg-surface-muted shadow-sm">
              <img
                src={block.image}
                alt={block.imageAlt || block.heading || 'Hero banner'}
                className="w-full max-h-[30rem] object-cover"
              />
            </div>
          )}
          <div className={`${centered ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left'}`}>
            {block.eyebrow.trim() && (
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] opacity-75 mb-3">
                {block.eyebrow}
              </p>
            )}
            {block.heading.trim() && (
              <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-heading">
                {block.heading}
              </h2>
            )}
            {block.subtitle.trim() && (
              <p className="mt-4 text-base sm:text-lg opacity-85 leading-relaxed">
                {block.subtitle}
              </p>
            )}
            {hasActions && (
              <div className={`mt-7 flex flex-wrap gap-3 ${centered ? 'justify-center' : 'justify-start'}`}>
                <SafeActionLink href={block.primaryHref} label={block.primaryLabel} variant="primary" onDark={surface.isDark} />
                <SafeActionLink href={block.secondaryHref} label={block.secondaryLabel} variant="secondary" onDark={surface.isDark} />
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'text') {
    if (!block.heading.trim() && !block.bodyHtml.trim()) return null;
    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-10 sm:py-14 ${centered ? 'text-center' : 'text-left'}`}>
          {block.heading.trim() && (
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heading mb-4">
              {block.heading}
            </h2>
          )}
          {block.bodyHtml.trim() && (
            <div
              className={proseClass(surface.isDark, centered)}
              dangerouslySetInnerHTML={{ __html: block.bodyHtml }}
            />
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'split') {
    const mediaFirst = block.mediaSide === 'left';
    const hasImage = Boolean(block.image.trim());
    const aspectClass = ASPECT_CLASS[block.imageAspect];
    const shapeClass = IMAGE_SHAPE_CLASS[block.imageShape];

    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-10 sm:py-16`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {hasImage && (
              <div className={`lg:col-span-6 ${mediaFirst ? 'lg:order-1' : 'lg:order-2'}`}>
                <div className={`overflow-hidden bg-surface-muted shadow-sm ${shapeClass} ${aspectClass}`}>
                  <img
                    src={block.image}
                    alt={block.imageAlt || block.heading || 'Feature image'}
                    className={`w-full ${aspectClass ? 'h-full object-cover' : 'h-auto object-cover'}`}
                  />
                </div>
              </div>
            )}
            <div className={`${hasImage ? 'lg:col-span-6' : 'lg:col-span-12'} ${mediaFirst ? 'lg:order-2' : 'lg:order-1'} ${centered ? 'text-center' : 'text-left'}`}>
              {block.eyebrow.trim() && (
                <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] opacity-75 mb-2">
                  {block.eyebrow}
                </p>
              )}
              {block.heading.trim() && (
                <h2 className="font-heading text-2xl sm:text-4xl font-bold text-heading mb-4">
                  {block.heading}
                </h2>
              )}
              {block.bodyHtml.trim() && (
                <div
                  className={proseClass(surface.isDark, centered)}
                  dangerouslySetInnerHTML={{ __html: block.bodyHtml }}
                />
              )}
              {block.ctaLabel.trim() && safeSiteHref(block.ctaHref) && (
                <div className={`mt-6 flex ${centered ? 'justify-center' : 'justify-start'}`}>
                  <SafeActionLink href={block.ctaHref} label={block.ctaLabel} variant="primary" onDark={surface.isDark} />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'gallery') {
    const aspectClass = ASPECT_CLASS[block.aspect];
    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-10 sm:py-16`}>
          {(block.heading.trim() || block.intro.trim()) && (
            <div className={`mb-8 ${centered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}`}>
              {block.heading.trim() && (
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heading">
                  {block.heading}
                </h2>
              )}
              {block.intro.trim() && (
                <p className="mt-2 text-base opacity-80 leading-relaxed">{block.intro}</p>
              )}
            </div>
          )}

          {block.images.length === 0 ? (
            <div className="rounded-card border border-dashed border-current/25 p-8 text-center text-sm opacity-65">
              Add photos in Studio to populate this gallery.
            </div>
          ) : block.layout === 'masonry' ? (
            <div
              className={
                block.columns === 2
                  ? 'columns-1 sm:columns-2 gap-5 space-y-5'
                  : block.columns === 4
                    ? 'columns-1 sm:columns-2 lg:columns-4 gap-5 space-y-5'
                    : 'columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5'
              }
            >
              {block.images.map((image, index) => (
                <figure key={`${image.url}-${index}`} className="break-inside-avoid overflow-hidden rounded-card bg-surface-elevated shadow-sm">
                  <img
                    src={image.url}
                    alt={image.alt || image.caption || `Gallery photo ${index + 1}`}
                    className="w-full h-auto block"
                    loading="lazy"
                  />
                  {image.caption.trim() && (
                    <figcaption className="px-3.5 py-2.5 text-xs sm:text-sm opacity-80">
                      {image.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          ) : block.layout === 'strip' ? (
            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3">
              {block.images.map((image, index) => (
                <figure
                  key={`${image.url}-${index}`}
                  className="snap-start shrink-0 w-72 sm:w-80 overflow-hidden rounded-card bg-surface-elevated shadow-sm"
                >
                  <div className={`overflow-hidden bg-surface-muted ${aspectClass || 'aspect-[4/3]'}`}>
                    <img
                      src={image.url}
                      alt={image.alt || image.caption || `Gallery photo ${index + 1}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  {image.caption.trim() && (
                    <figcaption className="px-3.5 py-2.5 text-xs sm:text-sm opacity-80">
                      {image.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          ) : (
            <div className={`grid ${gridColsClass(block.columns)} gap-5`}>
              {block.images.map((image, index) => (
                <figure key={`${image.url}-${index}`} className="overflow-hidden rounded-card bg-surface-elevated shadow-sm">
                  <div className={`overflow-hidden bg-surface-muted ${aspectClass}`}>
                    <img
                      src={image.url}
                      alt={image.alt || image.caption || `Gallery photo ${index + 1}`}
                      className={`w-full ${aspectClass ? 'h-full object-cover' : 'h-auto'}`}
                      loading="lazy"
                    />
                  </div>
                  {image.caption.trim() && (
                    <figcaption className="px-3.5 py-2.5 text-xs sm:text-sm opacity-80">
                      {image.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'columns') {
    const colClass = block.columns === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3';
    const cardClass = block.cardChrome === 'framed'
      ? surface.isDark
        ? 'rounded-card border border-white/15 bg-white/10 p-6'
        : 'rounded-card border border-theme-border bg-surface-elevated p-6 shadow-sm'
      : block.cardChrome === 'open'
        ? 'p-1'
        : surface.isDark
          ? 'rounded-card border border-white/15 bg-white/10 p-6'
          : 'surface-card p-6';

    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-10 sm:py-16`}>
          {(block.heading.trim() || block.intro.trim()) && (
            <div className={`mb-8 ${centered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}`}>
              {block.heading.trim() && (
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heading">
                  {block.heading}
                </h2>
              )}
              {block.intro.trim() && (
                <p className="mt-2 text-base opacity-80 leading-relaxed">{block.intro}</p>
              )}
            </div>
          )}

          <div className={`grid ${colClass} gap-6`}>
            {block.items.map((item) => {
              const safeHref = safeSiteHref(item.linkHref);
              const external = safeHref ? /^https?:\/\//i.test(safeHref) : false;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col ${cardClass} ${centered ? 'text-center items-center' : 'text-left'}`}
                >
                  {item.image.trim() && (
                    <div className="mb-4 w-full overflow-hidden rounded-lg bg-surface-muted aspect-[4/3]">
                      <img
                        src={item.image}
                        alt={item.imageAlt || item.title || 'Column image'}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}
                  {item.title.trim() && (
                    <h3 className="font-heading text-xl font-semibold text-heading mb-2">
                      {item.title}
                    </h3>
                  )}
                  {item.bodyHtml.trim() && (
                    <div
                      className={`text-sm sm:text-base flex-1 ${proseClass(surface.isDark, centered)}`}
                      dangerouslySetInnerHTML={{ __html: item.bodyHtml }}
                    />
                  )}
                  {item.linkLabel.trim() && safeHref && (
                    <div className="mt-4">
                      {external || safeHref.startsWith('mailto:') ? (
                        <a
                          href={safeHref}
                          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4 hover:opacity-80"
                        >
                          {item.linkLabel} →
                        </a>
                      ) : (
                        <Link
                          href={safeHref}
                          className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4 hover:opacity-80"
                        >
                          {item.linkLabel} →
                        </Link>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'quote') {
    if (!block.quote.trim()) return null;
    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-12 sm:py-18`}>
          <blockquote className={centered ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl border-l-4 border-current/30 pl-6'}>
            <p className="font-heading text-2xl sm:text-3xl leading-snug text-heading">
              “{block.quote}”
            </p>
            {(block.attribution.trim() || block.role.trim()) && (
              <footer className="mt-4 text-sm sm:text-base opacity-80">
                {block.attribution.trim() && (
                  <span className="font-semibold">{block.attribution}</span>
                )}
                {block.attribution.trim() && block.role.trim() && <span> — </span>}
                {block.role.trim() && <span>{block.role}</span>}
              </footer>
            )}
          </blockquote>
        </div>
      </section>
    );
  }

  if (block.type === 'cta') {
    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-12 sm:py-16 ${centered ? 'text-center' : 'text-left'}`}>
          <div className={centered ? 'mx-auto max-w-2xl' : 'max-w-2xl'}>
            {block.heading.trim() && (
              <h2 className="font-heading text-2xl sm:text-4xl font-bold text-heading">
                {block.heading}
              </h2>
            )}
            {block.body.trim() && (
              <p className="mt-3 text-base sm:text-lg opacity-85 leading-relaxed">
                {block.body}
              </p>
            )}
            <div className={`mt-6 flex flex-wrap gap-3 ${centered ? 'justify-center' : 'justify-start'}`}>
              <SafeActionLink href={block.primaryHref} label={block.primaryLabel} variant="primary" onDark={surface.isDark} />
              <SafeActionLink href={block.secondaryHref} label={block.secondaryLabel} variant="secondary" onDark={surface.isDark} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // embed block
  if (block.module === 'divider') {
    if (block.dividerStyle === 'space') {
      return <div key={block.id} className="h-10 sm:h-16" aria-hidden="true" />;
    }
    if (block.dividerStyle === 'wave' || block.dividerStyle === 'scallop') {
      const color = normalizeHexColor(block.dividerColor, '') || 'var(--color-accent)';
      return (
        <div key={block.id} className="w-full" aria-hidden="true">
          <SectionEdgeDivider
            edge={block.dividerStyle}
            topColor={color}
            bottomColor="var(--surface-page)"
            ruleColor={color}
          />
        </div>
      );
    }
    const ruleColor = normalizeHexColor(block.dividerColor, '');
    return (
      <div key={block.id} className={`${containerClass} py-6`} aria-hidden="true">
        <hr
          className={block.dividerStyle === 'bold-rule' ? 'border-0 h-1 rounded-full' : 'border-t border-theme-border'}
          style={
            block.dividerStyle === 'bold-rule'
              ? { backgroundColor: ruleColor || 'var(--color-accent)' }
              : ruleColor
                ? { borderColor: ruleColor }
                : undefined
          }
        />
      </div>
    );
  }

  if (block.module === 'shop-grid') {
    const filter = block.category.trim().toLowerCase();
    const matched = products
      .filter((product) => {
        if (!filter) return true;
        return (
          product.category?.toLowerCase().includes(filter)
          || product.title?.toLowerCase().includes(filter)
        );
      })
      .slice(0, block.limit);

    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-10 sm:py-16`}>
          {(block.heading.trim() || block.intro.trim()) && (
            <div className={`mb-8 ${centered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}`}>
              {block.heading.trim() && (
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heading">
                  {block.heading}
                </h2>
              )}
              {block.intro.trim() && (
                <p className="mt-2 text-base opacity-80 leading-relaxed">{block.intro}</p>
              )}
            </div>
          )}
          {matched.length === 0 ? (
            <div className="rounded-card border border-dashed border-current/25 p-8 text-center text-sm opacity-70">
              No shop pieces match this filter yet.
            </div>
          ) : (
            <div className={`grid ${gridColsClass(block.columns)} gap-6`}>
              {matched.map((product) => (
                <ShopProductCard key={product.id} product={product} layout={shopLayout} />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.module === 'portfolio-grid') {
    const filter = block.category.trim().toLowerCase();
    const matched = artworks
      .filter((artwork) => {
        if (!filter) return true;
        return (
          artwork.category.some((cat) => cat.toLowerCase().includes(filter))
          || artwork.medium.toLowerCase().includes(filter)
          || artwork.title.toLowerCase().includes(filter)
        );
      })
      .slice(0, block.limit);

    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-10 sm:py-16`}>
          {(block.heading.trim() || block.intro.trim()) && (
            <div className={`mb-8 ${centered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}`}>
              {block.heading.trim() && (
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heading">
                  {block.heading}
                </h2>
              )}
              {block.intro.trim() && (
                <p className="mt-2 text-base opacity-80 leading-relaxed">{block.intro}</p>
              )}
            </div>
          )}
          {matched.length === 0 ? (
            <div className="rounded-card border border-dashed border-current/25 p-8 text-center text-sm opacity-70">
              No portfolio artworks match this filter yet.
            </div>
          ) : (
            <div className={`grid ${gridColsClass(block.columns)} gap-6`}>
              {matched.map((artwork) => (
                <Link
                  key={artwork.slug}
                  href={`/portfolio/${artwork.slug}`}
                  className="group surface-card overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-surface-muted">
                    <img
                      src={artwork.images.thumbnail || artwork.images.main}
                      alt={artwork.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="font-heading text-lg font-semibold text-heading group-hover:text-primary transition-colors">
                      {artwork.title}
                    </h3>
                    {(artwork.medium || artwork.year) && (
                      <p className="mt-1 text-xs sm:text-sm text-ink-muted">
                        {[artwork.medium, artwork.year].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.module === 'newsletter') {
    return (
      <section key={block.id} className={surface.className} style={surface.style}>
        <div className={`${containerClass} py-12 sm:py-16`}>
          <div className={centered ? 'mx-auto max-w-xl text-center' : 'max-w-xl'}>
            {block.heading.trim() && (
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heading mb-2">
                {block.heading}
              </h2>
            )}
            {block.intro.trim() && (
              <p className="text-base opacity-80 mb-6">{block.intro}</p>
            )}
            <NewsletterSignup
              buttonLabel={block.buttonLabel.trim() || 'Subscribe'}
              variant={surface.isDark ? 'onDark' : 'onLight'}
            />
          </div>
        </div>
      </section>
    );
  }

  // contact-form embed
  return (
    <section key={block.id} className={surface.className} style={surface.style}>
      <div className={`${containerClass} py-12 sm:py-16`}>
        <div className={centered ? 'mx-auto max-w-2xl' : 'max-w-2xl'}>
          <QuickContactForm
            heading={block.heading.trim() || 'Send a message'}
            intro={block.intro}
            buttonLabel={block.buttonLabel.trim() || 'Send'}
            subject={block.subject.trim() || block.heading.trim() || 'Page inquiry'}
            variant="page"
          />
        </div>
      </div>
    </section>
  );
}

export default function CustomPageRenderer({
  page,
  theme,
  products = [],
  artworks = [],
  shopLayout,
}: CustomPageRendererProps) {
  const customCanvas = normalizeHexColor(page.canvasColor, '');
  const pageWrapperStyle: React.CSSProperties | undefined = customCanvas
    ? ({
      ...surfaceInkVars(customCanvas),
      '--surface-page': customCanvas,
      '--surface-page-rgb': hexToRgbChannels(customCanvas),
    } as React.CSSProperties)
    : undefined;

  const headerSurface = resolveSurface(page.headerSurface, '', theme);

  return (
    <div className="relative group min-h-[60vh]" style={pageWrapperStyle} data-custom-page={page.slug}>
      <CmsEditAnchor targetKey={customNavKey(page.id)} />

      {page.status === 'draft' && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950 text-xs sm:text-sm py-2 px-4 text-center font-medium">
          Draft preview — visitors will see 404 until you publish this page in Studio.
        </div>
      )}

      {page.showHeader && (
        <header className={headerSurface.className} style={headerSurface.style}>
          <div
            className={`${PAGE_WIDTH_CLASS[page.contentWidth]} py-12 sm:py-16 ${
              page.headerAlign === 'center' ? 'text-center' : 'text-left'
            }`}
          >
            <h1 className="font-heading text-4xl sm:text-5xl font-bold tracking-tight text-heading">
              {page.title}
            </h1>
            {page.subtitle.trim() && (
              <p className={`mt-4 text-lg opacity-80 leading-relaxed ${page.headerAlign === 'center' ? 'mx-auto max-w-2xl' : 'max-w-2xl'}`}>
                {page.subtitle}
              </p>
            )}
          </div>
        </header>
      )}

      <div>
        {page.blocks.length === 0 ? (
          <div className={`${PAGE_WIDTH_CLASS[page.contentWidth]} py-16 text-center text-sm opacity-65`}>
            This page has no blocks yet. Add sections in Studio to start designing it.
          </div>
        ) : (
          page.blocks.map((block) => renderBlock(block, theme, products, artworks, shopLayout))
        )}
      </div>
    </div>
  );
}
