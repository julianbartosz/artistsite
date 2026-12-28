import type { Metadata } from "next";
import Link from "next/link";
import React from "react";
import { getAllPosts } from "@/lib/markdown";
import { getAllArtworks, resolveFeaturedArtworks } from "@/lib/portfolio";
import { getAllProducts } from "@/lib/commerce-server";
import { InventoryService, type PublicInventoryStatus } from "@/lib/inventory";
import { getSiteContent } from "@/lib/site-content";
import { getPublicSiteShell } from "@/lib/public-site-shell";
import { getSiteUrl } from "@/lib/config";
import { socialHandle } from "@/lib/seo";
import { StructuredData, generateWebSiteSchema } from "@/components/StructuredData";
import {
  buildSurfaceStyleVars,
  homeBlockIdFromOrderKey,
  homeHeroCtas,
  homeHeroHeightClass,
  homeHeroImagePositionClass,
  gridColumnsClass,
  normalizeHexColor,
  photoPresentationAttrs,
  resolveHomeSectionRenderPlan,
  resolvePhotoPresentation,
  splitPlainParagraphs,
  UPDATES_PATH,
  updatesPostPath,
  type HomeOrderItem,
  type HomePageContent,
  type HomeSectionKey,
  type PortfolioPageContent,
  type ShopPageContent,
  type SiteTheme,
} from "@/lib/site-content-shared";
import type { ArtworkPiece } from "@/lib/portfolio";
import type { BlogPost } from "@/lib/markdown";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import CmsEditAnchor from "@/components/admin/CmsEditAnchor";
import ImageCarousel from "@/components/ImageCarousel";
import OptimizedImage from "@/components/OptimizedImage";
import { ShopProductCard } from "@/components/ProductCard";
import { renderCustomPageBlock } from "@/components/CustomPageRenderer";
import { artworkGalleryImages, collectImageGallery, productGalleryImages, type Product } from "@/lib/commerce";

export const dynamic = 'force-dynamic';

function buildHomeMetaDescription(tagline: string, heroSubtitle: string, aboutBody: string): string | undefined {
  const parts = [tagline, heroSubtitle, splitPlainParagraphs(aboutBody)[0] ?? '']
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;

  const unique: string[] = [];
  for (const part of parts) {
    if (!unique.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      unique.push(part);
    }
  }
  const combined = unique.join(' | ');
  return combined.length > 160 ? `${combined.slice(0, 157).trimEnd()}…` : combined;
}

function deriveSiteAlternateNames(siteUrl: string, socialUrls: Record<string, string>): string[] {
  const candidates: string[] = [];
  try {
    const hostname = new URL(siteUrl).hostname.replace(/^www\./, '');
    if (hostname && hostname !== 'localhost') {
      candidates.push(hostname);
    }
  } catch {
    // Ignore invalid siteUrl
  }
  for (const profileUrl of Object.values(socialUrls)) {
    const handle = socialHandle(profileUrl);
    if (handle) {
      const bare = handle.replace(/^@/, '');
      if (bare) candidates.push(bare);
    }
  }
  return candidates;
}

export async function generateMetadata(): Promise<Metadata> {
  const [{ identity, socialUrls }, home] = await Promise.all([
    getPublicSiteShell(),
    getSiteContent('home'),
  ]);
  const siteName = identity.siteName.trim();
  const tagline = identity.tagline.trim();
  const titleText = tagline ? `${siteName} | ${tagline}` : `${siteName} | Original Art & Portfolio`;
  const description = buildHomeMetaDescription(tagline, home.hero.subtitle, home.about.paragraph1);
  const twitterHandle = socialHandle(socialUrls.twitter);

  return {
    title: { absolute: titleText },
    description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      locale: 'en_US',
      url: '/',
      siteName,
      title: titleText,
      description,
      images: [
        {
          url: '/api/og',
          width: 1200,
          height: 630,
          alt: siteName,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      site: twitterHandle,
      creator: twitterHandle,
      title: titleText,
      description,
      images: ['/api/og'],
    },
  };
}

/** Natural-width gallery CTA row: full-width tap targets on phones, balanced inline buttons on tablet/desktop. */
function heroCtaLayoutClass(leftAligned: boolean): string {
  return leftAligned
    ? 'flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3'
    : 'flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center sm:justify-center gap-3';
}

const primaryCtaClass = "btn-primary w-full sm:w-auto sm:min-w-[10rem] px-6 py-3 text-sm sm:text-base text-center whitespace-nowrap";
const secondaryCtaClass = "btn-primary-outline w-full sm:w-auto sm:min-w-[10rem] px-6 py-3 text-sm sm:text-base text-center whitespace-nowrap";
const backgroundSecondaryCtaClass = "inline-flex w-full sm:w-auto sm:min-w-[10rem] items-center justify-center border-2 border-white text-white px-6 py-3 rounded-button hover:bg-white hover:text-primary transition-colors font-medium text-sm sm:text-base text-center whitespace-nowrap";
const brandPrimaryCtaClass = "inline-flex w-full sm:w-auto sm:min-w-[10rem] items-center justify-center border-2 border-transparent bg-primary-ink text-primary px-6 py-3 rounded-button hover:opacity-90 transition-opacity font-medium text-sm sm:text-base text-center whitespace-nowrap";
const brandSecondaryCtaClass = "inline-flex w-full sm:w-auto sm:min-w-[10rem] items-center justify-center border-2 border-primary-ink text-primary-ink px-6 py-3 rounded-button hover:bg-primary-ink hover:text-primary transition-colors font-medium text-sm sm:text-base text-center whitespace-nowrap";

const FEATURED_ASPECT_CLASS: Record<PortfolioPageContent['layout']['thumbAspect'], string> = {
  square: 'aspect-square',
  portrait: 'aspect-[4/5]',
  landscape: 'aspect-[3/2]',
  natural: '',
};

type HomeSectionContext = {
  home: HomePageContent;
  theme: SiteTheme;
  allArtworks: ArtworkPiece[];
  allProducts: Product[];
  featuredArtworks: ArtworkPiece[];
  featuredProducts: Product[];
  inventoryByProductId: Record<string, PublicInventoryStatus>;
  recentPosts: BlogPost[];
  portfolioLayout: PortfolioPageContent['layout'];
  shopLayout: ShopPageContent['layout'];
};

const HOME_EDIT_TARGETS: Partial<Record<HomeSectionKey, string>> = {
  featured: 'home:featured',
  about: 'home:about',
  blog: 'home:blog',
  newsletter: 'home:newsletter',
};

function wrapHomeSection(sectionKey: HomeOrderItem, node: React.ReactNode) {
  if (!node) return null;
  const editTarget = sectionKey in HOME_EDIT_TARGETS
    ? HOME_EDIT_TARGETS[sectionKey as HomeSectionKey]
    : undefined;
  if (!editTarget) return node;
  return (
    <div className="relative group">
      <CmsEditAnchor targetKey={editTarget} />
      {node}
    </div>
  );
}

function renderHomeSection(key: HomeOrderItem, ctx: HomeSectionContext) {
  const { home, theme, allArtworks, allProducts, featuredArtworks, featuredProducts, inventoryByProductId, recentPosts, portfolioLayout, shopLayout } = ctx;
  const blockId = homeBlockIdFromOrderKey(key);
  if (blockId) {
    const block = (home.blocks ?? []).find((entry) => entry.id === blockId);
    if (!block) return null;
    return renderCustomPageBlock(block, theme, allProducts, allArtworks, shopLayout, {
      inventoryByProductId,
    });
  }

  const resolvedFeaturedFit = home.featured.imageFit && home.featured.imageFit !== 'inherit'
    ? home.featured.imageFit
    : portfolioLayout.imageFit;
  const resolvedFeaturedAspect = home.featured.thumbAspect && home.featured.thumbAspect !== 'inherit'
    ? home.featured.thumbAspect
    : portfolioLayout.thumbAspect;
  const featuredFitClass = resolvedFeaturedFit === 'contain' ? 'object-contain' : 'object-cover';
  const featuredAspectClass = FEATURED_ASPECT_CLASS[resolvedFeaturedAspect] ?? FEATURED_ASPECT_CLASS.square;
  const isNaturalAspect = resolvedFeaturedAspect === 'natural';
  const featuredPhoto = resolvePhotoPresentation(theme, home.featured);
  const featuredShopLayout: ShopPageContent['layout'] = {
    ...shopLayout,
    thumbAspect: home.featured.thumbAspect && home.featured.thumbAspect !== 'inherit'
      ? home.featured.thumbAspect
      : shopLayout.thumbAspect,
    imageFit: home.featured.imageFit && home.featured.imageFit !== 'inherit'
      ? home.featured.imageFit
      : shopLayout.imageFit,
    imageShape: home.featured.imageShape && home.featured.imageShape !== 'inherit'
      ? home.featured.imageShape
      : shopLayout.imageShape,
    photoFrame: home.featured.photoFrame && home.featured.photoFrame !== 'inherit'
      ? home.featured.photoFrame
      : shopLayout.photoFrame,
  };

  switch (key) {
    case 'featured': {
      if (!home.featured.showSection) return null;
      const featuredStyle = buildSurfaceStyleVars(home.featured.backgroundColor, { textColor: home.featured.textColor }) as React.CSSProperties | undefined;
      const isShopSource = home.featured.source === 'shop';
      if (isShopSource) {
        if (featuredProducts.length === 0) return null;
        return (
          <section key="featured" className={`section-space-tight ${featuredStyle ? '' : 'bg-surface'}`} style={featuredStyle}>
            <div className="max-w-7xl mx-auto px-6">
              {(home.featured.title.trim() || home.featured.description.trim()) && (
                <div className="text-center mb-10 md:mb-12">
                  {home.featured.title.trim() && (
                    <h2 className="text-3xl md:text-4xl font-bold text-heading mb-4">{home.featured.title}</h2>
                  )}
                  {home.featured.description.trim() && (
                    <p className="text-lg text-ink-muted max-w-2xl mx-auto">{home.featured.description}</p>
                  )}
                </div>
              )}

              <div className={`${gridColumnsClass(home.featured.columns)} ${home.featured.cta.trim() ? 'mb-10' : ''}`}>
                {featuredProducts.map((product, index) => (
                  <ShopProductCard
                    key={product.id}
                    product={product}
                    priority={index < 3}
                    layout={featuredShopLayout}
                    inventory={inventoryByProductId[product.id]}
                  />
                ))}
              </div>

              {home.featured.cta.trim() && (
                <div className="text-center">
                  <Link href="/shop" className="inline-flex items-center text-primary hover:opacity-80 font-medium text-lg">
                    {home.featured.cta}
                  </Link>
                </div>
              )}
            </div>
          </section>
        );
      }

      if (featuredArtworks.length === 0) return null;
      return (
        <section key="featured" className={`section-space-tight ${featuredStyle ? '' : 'bg-surface'}`} style={featuredStyle}>
          <div className="max-w-7xl mx-auto px-6">
            {(home.featured.title.trim() || home.featured.description.trim()) && (
              <div className="text-center mb-10 md:mb-12">
                {home.featured.title.trim() && (
                  <h2 className="text-3xl md:text-4xl font-bold text-heading mb-4">{home.featured.title}</h2>
                )}
                {home.featured.description.trim() && (
                  <p className="text-lg text-ink-muted max-w-2xl mx-auto">{home.featured.description}</p>
                )}
              </div>
            )}

            <div className={`${gridColumnsClass(home.featured.columns)} ${home.featured.cta.trim() ? 'mb-10' : ''}`}>
              {featuredArtworks.map((artwork) => {
                const artworkHref = `/portfolio/${artwork.slug}`;
                return (
                  <article key={artwork.slug} className="group motion-card brand-card brand-reveal overflow-hidden flex flex-col">
                    <ImageCarousel
                      images={artworkGalleryImages(artwork.images)}
                      alt={artwork.title}
                      href={artworkHref}
                      variantSize="md"
                      hoverSwap
                      naturalAspect={isNaturalAspect}
                      photoShape={featuredPhoto.shape}
                      photoFrame={featuredPhoto.frame}
                      className={`brand-card-media relative ${featuredAspectClass} overflow-hidden bg-surface-sunken`}
                      imageClassName={`${featuredFitClass} motion-media motion-reduce:transform-none`}
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    >
                      {portfolioLayout.showSoldBadge && !artwork.available && (
                        <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-button bg-surface-elevated/95 px-2.5 py-1 text-xs font-medium text-ink shadow-sm">
                          Not available
                        </span>
                      )}
                    </ImageCarousel>
                    <Link href={artworkHref} className="brand-card-body flex flex-col p-4">
                      <h3 className="brand-card-title text-xl font-semibold text-heading transition-opacity group-hover:opacity-80">
                        {artwork.title}
                      </h3>
                      <p className="mt-1 text-sm text-ink-muted">
                        {[artwork.medium, artwork.year].filter(Boolean).join(' · ')}
                      </p>
                      {home.featured.showDescriptions && (
                        <p className="mt-2 text-ink-muted line-clamp-2">{artwork.description}</p>
                      )}
                    </Link>
                  </article>
                );
              })}
            </div>

            {home.featured.cta.trim() && (
              <div className="text-center">
                <Link href="/portfolio" className="inline-flex items-center text-primary hover:opacity-80 font-medium text-lg">
                  {home.featured.cta}
                </Link>
              </div>
            )}
          </div>
        </section>
      );
    }

    case 'about': {
      if (!home.about.showSection) return null;
      const aboutStyle = buildSurfaceStyleVars(home.about.backgroundColor, { textColor: home.about.textColor }) as React.CSSProperties | undefined;
      const aboutParagraphs = [home.about.paragraph1, home.about.paragraph2]
        .flatMap((block) => splitPlainParagraphs(block));
      const hasStudioImage = Boolean(home.about.studioImage);
      return (
        <section key="about" className={`section-space-tight ${aboutStyle ? '' : 'bg-surface-muted'}`} style={aboutStyle}>
          <div className={`${hasStudioImage ? 'max-w-6xl' : 'max-w-2xl text-center'} mx-auto px-6`}>
            <div className={hasStudioImage ? 'grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center' : ''}>
              <div>
                {home.about.title.trim() && (
                  <h2 className="text-2xl md:text-3xl font-bold text-heading mb-6">{home.about.title}</h2>
                )}
                {aboutParagraphs.length > 0 && (
                  <div className="space-y-4 mb-8 text-base text-ink-muted leading-relaxed">
                    {aboutParagraphs.map((paragraph, index) => (
                      <p key={index} className="whitespace-pre-line">{paragraph}</p>
                    ))}
                  </div>
                )}
                {home.about.cta.trim() && (
                  <Link href="/contact" className="btn-primary px-6 py-3 inline-block">
                    {home.about.cta}
                  </Link>
                )}
              </div>
              {home.about.studioImage && (() => {
                const aboutPhoto = resolvePhotoPresentation(theme, home.about);
                const aboutPhotoAttrs = photoPresentationAttrs(aboutPhoto.shape, aboutPhoto.frame);
                return (
                  <div className="brand-photo relative aspect-square overflow-hidden bg-surface-sunken" {...aboutPhotoAttrs}>
                    <div className="relative h-full w-full overflow-hidden">
                      <OptimizedImage
                        src={home.about.studioImage}
                        alt="Artist studio"
                        variantSize="md"
                        fill
                        className="object-cover"
                        sizes="(max-width: 1024px) 100vw, 50vw"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </section>
      );
    }

    case 'blog': {
      if (!home.blog.showSection || recentPosts.length === 0) return null;
      const blogStyle = buildSurfaceStyleVars(home.blog.backgroundColor, { textColor: home.blog.textColor }) as React.CSSProperties | undefined;
      return (
        <section key="blog" className={`section-space-tight ${blogStyle ? '' : 'bg-surface'}`} style={blogStyle}>
          <div className="max-w-7xl mx-auto px-6">
            {(home.blog.title.trim() || home.blog.description.trim()) && (
              <div className="text-center mb-10 md:mb-12">
                {home.blog.title.trim() && (
                  <h2 className="text-3xl md:text-4xl font-bold text-heading mb-4">{home.blog.title}</h2>
                )}
                {home.blog.description.trim() && (
                  <p className="text-lg text-ink-muted max-w-2xl mx-auto">{home.blog.description}</p>
                )}
              </div>
            )}

            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 ${home.blog.cta.trim() ? 'mb-10' : ''}`}>
              {recentPosts.map((post) => {
                const postImages = post.media
                  .filter((item) => item.type === 'image')
                  .map((item) => item.url);
                const rawGallery = [post.coverImage, ...postImages].filter(
                  (src): src is string => Boolean(src && src.trim()),
                );
                const gallery = rawGallery.length > 0 ? collectImageGallery(rawGallery) : [];
                const firstVideo = !post.coverImage && post.media[0]?.type === 'video' ? post.media[0] : null;
                const postHref = updatesPostPath(post.slug);

                return (
                  <article key={post.slug} className="group motion-card brand-card overflow-hidden h-full flex flex-col">
                    {firstVideo ? (
                      <Link href={postHref} className="brand-card-media block aspect-[4/3] overflow-hidden bg-surface-sunken">
                        <video src={firstVideo.url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                      </Link>
                    ) : gallery.length > 0 ? (
                      <ImageCarousel
                        images={gallery}
                        alt={post.title}
                        href={postHref}
                        variantSize="md"
                        hoverSwap
                        className="brand-card-media relative aspect-[4/3] overflow-hidden bg-surface-sunken"
                        imageClassName="object-cover motion-media motion-reduce:transform-none"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                    ) : null}
                    <Link href={postHref} className="brand-card-body p-6 flex flex-col flex-1">
                      <time className="text-sm text-ink-subtle">
                        {new Date(post.publishedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </time>
                      <h3 className="text-xl font-semibold text-heading mb-3 mt-4 group-hover:opacity-80 transition-opacity">
                        {post.format === 'short' ? (post.excerpt || post.title) : post.title}
                      </h3>
                      {post.format !== 'short' && <p className="text-ink-muted leading-relaxed">{post.excerpt}</p>}
                    </Link>
                  </article>
                );
              })}
            </div>

            {home.blog.cta.trim() && (
              <div className="text-center">
                <Link href={UPDATES_PATH} className="inline-flex items-center text-primary hover:opacity-80 font-medium text-lg">
                  {home.blog.cta}
                </Link>
              </div>
            )}
          </div>
        </section>
      );
    }

    case 'newsletter': {
      if (!home.newsletter.showSection) return null;
      const newsletterStyle = buildSurfaceStyleVars(home.newsletter.backgroundColor, { textColor: home.newsletter.textColor }) as React.CSSProperties | undefined;
      return (
        <section key="newsletter" className={`section-space-tight ${newsletterStyle ? '' : 'bg-surface border-t border-theme-border'}`} style={newsletterStyle}>
          <div className="max-w-4xl mx-auto px-6 text-center">
            {home.newsletter.title.trim() && (
              <h2 className="text-3xl md:text-4xl font-bold text-heading mb-4">{home.newsletter.title}</h2>
            )}
            {home.newsletter.description.trim() && (
              <p className="text-lg md:text-xl text-ink-muted mb-8 max-w-2xl mx-auto">
                {home.newsletter.description}
              </p>
            )}
            <NewsletterSignup
              variant="onLight"
              placeholder={home.newsletter.placeholder}
              buttonLabel={home.newsletter.buttonLabel}
              disclaimer={home.newsletter.disclaimer}
            />
          </div>
        </section>
      );
    }

    default:
      return null;
  }
}

export default async function Home() {
  const [home, portfolio, shop, siteShell, siteUrl] = await Promise.all([
    getSiteContent('home'),
    getSiteContent('portfolio'),
    getSiteContent('shop'),
    getPublicSiteShell(),
    getSiteUrl(),
  ]);
  const hasShopBlock = (home.blocks ?? []).some((block) => block.type === 'embed' && block.module === 'shop-grid');
  const hasPortfolioBlock = (home.blocks ?? []).some((block) => block.type === 'embed' && block.module === 'portfolio-grid');
  const needsAutoStrip = home.hero.surface === 'photo-strip'
    && !(home.hero.stripImages ?? []).some((src) => src.trim().length > 0);
  const needsFeaturedArtworks = (home.featured.showSection && home.featured.source !== 'shop') || needsAutoStrip;
  const needsProducts = (home.featured.showSection && home.featured.source === 'shop') || needsAutoStrip || hasShopBlock;
  const needsShopInventory = (home.featured.showSection && home.featured.source === 'shop') || hasShopBlock;

  const [recentPosts, featuredArtworks, allProducts, allArtworks] = await Promise.all([
    home.blog.showSection ? getAllPosts().then((posts) => posts.slice(0, 3)) : Promise.resolve([] as BlogPost[]),
    needsFeaturedArtworks ? resolveFeaturedArtworks(home.featured) : Promise.resolve([] as ArtworkPiece[]),
    needsProducts ? getAllProducts() : Promise.resolve([] as Product[]),
    hasPortfolioBlock ? getAllArtworks() : Promise.resolve([] as ArtworkPiece[]),
  ]);

  const inventoryByProductId: Record<string, PublicInventoryStatus> =
    needsShopInventory && allProducts.length > 0
      ? await InventoryService.getBulkPublicInventoryStatus(allProducts.map((product) => product.id))
      : {};

  const featuredProducts = (() => {
    if (allProducts.length === 0) return [];
    const flagged = allProducts.filter((product) => product.featured);
    const pool = home.featured.selectionMode === 'latest' || flagged.length === 0 ? allProducts : flagged;
    return pool.slice(0, home.featured.limit);
  })();

  const photoStripItems: Array<{ src: string; alt: string; href: string }> = [];
  if (home.hero.surface === 'photo-strip') {
    const customStrip = (home.hero.stripImages ?? [])
      .map((src) => src.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (customStrip.length > 0) {
      customStrip.forEach((src, index) => {
        photoStripItems.push({
          src,
          alt: `${siteShell.identity.siteName} showcase ${index + 1}`,
          href: '/shop',
        });
      });
    } else {
      const productStrip = allProducts
        .map((product) => ({
          src: productGalleryImages(product)[0] ?? '',
          alt: product.title,
          href: `/shop/${product.id}`,
        }))
        .filter((entry) => Boolean(entry.src));
      const artworkStrip = featuredArtworks
        .map((artwork) => ({
          src: artworkGalleryImages(artwork.images)[0] ?? '',
          alt: artwork.title,
          href: `/portfolio/${artwork.slug}`,
        }))
        .filter((entry) => Boolean(entry.src));
      const sourceStrip = home.featured.source === 'shop'
        ? [...productStrip, ...artworkStrip]
        : [...artworkStrip, ...productStrip];
      const seen = new Set<string>();
      for (const item of sourceStrip) {
        if (seen.has(item.src)) continue;
        seen.add(item.src);
        photoStripItems.push(item);
        if (photoStripItems.length === 4) break;
      }
    }
  }

  const webSiteSchema = generateWebSiteSchema({
    name: siteShell.identity.siteName,
    alternateNames: deriveSiteAlternateNames(siteUrl, siteShell.socialUrls),
    description: buildHomeMetaDescription(siteShell.identity.tagline, home.hero.subtitle, home.about.paragraph1),
    siteUrl,
  });

  const ctas = homeHeroCtas(home);
  const portraitImage = home.hero.portraitImage;
  const heroSurface = home.hero.surface ?? 'tinted';
  const heroAlign = home.hero.align ?? 'center';
  const isPhotoStripHero = heroSurface === 'photo-strip' && photoStripItems.length > 0;
  const isBrandHero = heroSurface === 'brand';
  const isBackgroundHero = !isPhotoStripHero && home.hero.imagePlacement === 'background' && Boolean(portraitImage);
  const isInlineHero = !isPhotoStripHero && home.hero.imagePlacement === 'inline' && Boolean(portraitImage);
  const isBadgeHero = !isPhotoStripHero && home.hero.imagePlacement === 'badge' && Boolean(portraitImage);
  const isLeftAligned = isInlineHero || heroAlign === 'left';
  const heroHeightClass = homeHeroHeightClass(home.hero.height, { isBackground: isBackgroundHero });
  const heroSectionSurfaceClass = isBackgroundHero || isBrandHero
    ? 'bg-primary'
    : heroSurface === 'canvas' || isPhotoStripHero
      ? 'bg-surface'
      : 'bg-gradient-to-br from-surface-muted to-surface-sunken';
  const heroTextClass = isBackgroundHero
    ? 'text-white'
    : isBrandHero
      ? 'text-primary-ink'
      : 'text-heading';
  const heroSubtitleClass = isBackgroundHero
    ? 'text-gray-100'
    : isBrandHero
      ? 'text-primary-ink/85'
      : 'text-ink-muted';
  const heroAccentClass = isBackgroundHero
    ? 'text-gray-200'
    : isBrandHero
      ? 'text-primary-ink/90'
      : 'text-accent';
  const { beforeHero, afterHero } = resolveHomeSectionRenderPlan(home);
  const homeCanvasStyle = buildSurfaceStyleVars(home.canvasColor, { includePageSurface: true }) as React.CSSProperties | undefined;
  const heroCustomStyle = buildSurfaceStyleVars(home.hero.backgroundColor, { textColor: home.hero.textColor }) as React.CSSProperties | undefined;
  const stripGapColor = normalizeHexColor(home.hero.stripGapColor, '');
  const hasHeroPhotoOverride =
    (home.hero.imageShape && home.hero.imageShape !== 'inherit')
    || (home.hero.photoFrame && home.hero.photoFrame !== 'inherit');
  const heroPhotoAttrs = photoPresentationAttrs(
    home.hero.imageShape && home.hero.imageShape !== 'inherit' ? home.hero.imageShape : undefined,
    home.hero.photoFrame && home.hero.photoFrame !== 'inherit' ? home.hero.photoFrame : undefined,
  );
  const sectionContext: HomeSectionContext = {
    home,
    theme: siteShell.identity.theme,
    allArtworks: allArtworks.length > 0 ? allArtworks : featuredArtworks,
    allProducts,
    featuredArtworks,
    featuredProducts,
    inventoryByProductId,
    recentPosts,
    portfolioLayout: portfolio.layout,
    shopLayout: shop.layout,
  };

  return (
    <div className="min-h-screen bg-surface text-ink" style={homeCanvasStyle}>
      <StructuredData data={webSiteSchema} />
      {beforeHero.map((sectionKey) => (
        <React.Fragment key={sectionKey}>
          {wrapHomeSection(sectionKey, renderHomeSection(sectionKey, sectionContext))}
        </React.Fragment>
      ))}

      {home.hero.showSection !== false && (
        isPhotoStripHero ? (
          <section className={`relative group overflow-hidden ${heroCustomStyle ? '' : 'bg-surface'}`} style={heroCustomStyle}>
            <CmsEditAnchor targetKey="home:hero" />
            <div
              className={`grid grid-cols-2 lg:grid-cols-4 ${stripGapColor ? 'gap-1.5' : 'gap-0'}`}
              style={stripGapColor ? { backgroundColor: stripGapColor } : undefined}
            >
              {photoStripItems.map((item, index) => (
                <Link
                  key={`${item.src}-${index}`}
                  href={item.href}
                  className={`${hasHeroPhotoOverride ? 'brand-photo ' : ''}group/tile relative aspect-[4/5] sm:aspect-[3/4] overflow-hidden bg-surface-sunken`}
                  {...heroPhotoAttrs}
                >
                  <div className="relative h-full w-full overflow-hidden">
                    <OptimizedImage
                      src={item.src}
                      alt={item.alt}
                      variantSize="md"
                      fill
                      className="object-cover motion-media motion-reduce:transform-none group-hover/tile:scale-105"
                      sizes="(max-width: 1024px) 50vw, 25vw"
                      priority
                    />
                  </div>
                </Link>
              ))}
            </div>
            {(home.hero.titleLine1.trim() || home.hero.titleLine2.trim() || home.hero.subtitle.trim()) && (
              <div className={`max-w-5xl mx-auto px-6 section-space-tight ${isLeftAligned ? 'text-left' : 'text-center'}`}>
                {(home.hero.titleLine1.trim() || home.hero.titleLine2.trim()) && (
                  <h1 className="text-4xl md:text-6xl font-bold mb-4 text-heading">
                    {home.hero.titleLine1}
                    {home.hero.titleLine2.trim() ? (
                      <>
                        <br />
                        <span className="text-accent">{home.hero.titleLine2}</span>
                      </>
                    ) : null}
                  </h1>
                )}
                {home.hero.subtitle && (
                  <p className={`text-lg md:text-2xl mb-7 max-w-2xl text-ink-muted ${isLeftAligned ? '' : 'mx-auto'}`}>
                    {home.hero.subtitle}
                  </p>
                )}
                {ctas.length > 0 && (
                  <div className={heroCtaLayoutClass(isLeftAligned)}>
                    {ctas.map((cta) => (
                      <Link
                        key={cta.key}
                        href={cta.href}
                        className={cta.variant === 'primary' ? primaryCtaClass : secondaryCtaClass}
                      >
                        {cta.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        ) : (
          <section
            className={`relative group flex items-center justify-center overflow-hidden ${heroCustomStyle ? '' : heroSectionSurfaceClass} ${heroHeightClass}`}
            style={heroCustomStyle}
          >
            <CmsEditAnchor targetKey="home:hero" />
            {isBackgroundHero && portraitImage && (
              <>
                <OptimizedImage src={portraitImage} alt="" variantSize="lg" fill className={`object-cover ${homeHeroImagePositionClass(home.hero.imageFocus)}`} sizes="100vw" priority />
                <div className="absolute inset-0 bg-black/50" />
              </>
            )}
            <div className={`relative z-10 w-full max-w-5xl mx-auto px-6 ${isInlineHero ? 'grid grid-cols-1 md:grid-cols-2 gap-10 items-center' : isLeftAligned ? 'text-left' : 'text-center'}`}>
              {isInlineHero && portraitImage && (
                <div
                  className="brand-card-media relative mx-auto w-40 h-40 md:w-full md:h-auto md:aspect-[4/5] rounded-full md:rounded-card overflow-hidden shadow-xl"
                  {...heroPhotoAttrs}
                >
                  <div className="relative h-full w-full overflow-hidden">
                    <OptimizedImage
                      src={portraitImage}
                      alt="Artist portrait"
                      variantSize="lg"
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 160px, 50vw"
                      priority
                    />
                  </div>
                </div>
              )}
              <div>
                {(home.hero.titleLine1.trim() || home.hero.titleLine2.trim()) && (
                  <h1 className={`text-4xl md:text-7xl font-bold mb-6 ${heroTextClass}`}>
                    {home.hero.titleLine1}
                    {home.hero.titleLine2.trim() ? (
                      <>
                        <br />
                        <span className={heroAccentClass}>{home.hero.titleLine2}</span>
                      </>
                    ) : null}
                  </h1>
                )}
                {home.hero.subtitle && (
                  <p className={`text-lg md:text-2xl mb-8 max-w-2xl ${isLeftAligned ? '' : 'mx-auto'} ${heroSubtitleClass}`}>
                    {home.hero.subtitle}
                  </p>
                )}
                {ctas.length > 0 && (
                  <div className={heroCtaLayoutClass(isLeftAligned)}>
                    {ctas.map((cta) => (
                      <Link
                        key={cta.key}
                        href={cta.href}
                        className={
                          isBrandHero && !isBackgroundHero
                            ? (cta.variant === 'primary' ? brandPrimaryCtaClass : brandSecondaryCtaClass)
                            : cta.variant === 'primary'
                              ? primaryCtaClass
                              : (isBackgroundHero ? backgroundSecondaryCtaClass : secondaryCtaClass)
                        }
                      >
                        {cta.label}
                      </Link>
                    ))}
                  </div>
                )}
                {isBadgeHero && portraitImage && (
                  <div className={`relative mt-8 ${isLeftAligned ? '' : 'mx-auto'} w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-xl`}>
                    <OptimizedImage src={portraitImage} alt="Artist portrait" variantSize="thumb" fill className="object-cover" sizes="96px" priority />
                  </div>
                )}
              </div>
            </div>
          </section>
        )
      )}

      {afterHero.map((sectionKey) => (
        <React.Fragment key={sectionKey}>
          {wrapHomeSection(sectionKey, renderHomeSection(sectionKey, sectionContext))}
        </React.Fragment>
      ))}
    </div>
  );
}
