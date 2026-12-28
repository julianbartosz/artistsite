import type React from 'react';
import type { Metadata } from 'next';
import { getAllArtworks, getUniqueCategories } from '@/lib/portfolio';
import { getSiteContent, listingHeroPaddingClass } from '@/lib/site-content';
import {
  buildSurfaceStyleVars,
  publishableSketchbooks,
  resolvePortfolioFilterCategories,
} from '@/lib/site-content-shared';
import PortfolioGallery from '@/components/PortfolioGallery';
import PortfolioSketchbooks from '@/components/PortfolioSketchbooks';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [portfolio, identity] = await Promise.all([
    getSiteContent('portfolio'),
    getSiteContent('identity'),
  ]);
  const description = portfolio.subtitle.trim()
    || identity.tagline.trim()
    || 'Selected artworks and portfolio archive.';
  return {
    title: portfolio.title || 'Portfolio',
    description,
    openGraph: {
      title: portfolio.title || 'Portfolio',
      description,
      type: 'website',
    },
    alternates: { canonical: '/portfolio' },
  };
}

type PortfolioSearch = {
  category?: string | string[];
  sketchbook?: string | string[];
  page?: string | string[];
};

function firstParam(value?: string | string[]): string {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<PortfolioSearch>;
}) {
  const params = await searchParams;
  const [artworks, pageContent] = await Promise.all([
    getAllArtworks(),
    getSiteContent('portfolio'),
  ]);
  const categories = resolvePortfolioFilterCategories(
    getUniqueCategories(artworks),
    pageContent.categories,
    { includeUnlisted: pageContent.layout.includeUnlistedCategories },
  );
  const activeSketchbooks = publishableSketchbooks(pageContent.sketchbooks.items);
  const hasSketchbooks = activeSketchbooks.length > 0;
  const sketchbooksPlacement = pageContent.sketchbooks.placement;
  const requestedCategory = firstParam(params.category);
  const requestedSketchbook = firstParam(params.sketchbook);
  const parsedPage = Number.parseInt(firstParam(params.page), 10);
  const initialSketchbookPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 0;

  const isSketchbooksTabSelected =
    hasSketchbooks
    && sketchbooksPlacement === 'tab'
    && (requestedCategory.toLowerCase() === 'sketchbooks' || (!requestedCategory && Boolean(requestedSketchbook)));

  const selectedCategory = isSketchbooksTabSelected
    ? 'sketchbooks'
    : categories.some((category) => category.key.toLowerCase() === requestedCategory.toLowerCase())
      ? (categories.find((category) => category.key.toLowerCase() === requestedCategory.toLowerCase())?.key
        ?? requestedCategory)
      : 'all';

  const heroPadding = listingHeroPaddingClass(pageContent.hero.height);
  const title = pageContent.title.trim();
  const subtitle = pageContent.subtitle.trim();
  const headerAlign = pageContent.layout.headerAlign ?? 'center';
  const pageCanvasStyle = buildSurfaceStyleVars(pageContent.canvasColor, { includePageSurface: true }) as React.CSSProperties | undefined;

  return (
    <div className="min-h-screen bg-surface text-ink" style={pageCanvasStyle}>
      {(title || subtitle) && (
        <section className="relative group bg-surface border-b border-theme-border">
          <CmsEditAnchor targetKey="portfolio:listing" />
          <div className={`max-w-7xl mx-auto page-x ${heroPadding}`}>
            <div className={headerAlign === 'left' ? 'text-left' : 'text-center'}>
              {title && (
                <h1 className={`text-3xl md:text-5xl font-bold text-heading ${subtitle ? 'mb-4' : ''}`}>{title}</h1>
              )}
              {subtitle ? (
                <p className={`text-lg text-ink-muted max-w-2xl ${headerAlign === 'left' ? '' : 'mx-auto'}`}>{subtitle}</p>
              ) : null}
            </div>
          </div>
        </section>
      )}

      <div className="max-w-7xl mx-auto page-x py-10 md:py-12">
        {hasSketchbooks && sketchbooksPlacement === 'top' && (
          <div className={artworks.length > 0 ? 'mb-12 border-b border-theme-border pb-10' : ''}>
            <PortfolioSketchbooks
              config={pageContent.sketchbooks}
              initialSlug={requestedSketchbook}
              initialPage={initialSketchbookPage}
              headerAlign={headerAlign}
            />
          </div>
        )}

        <PortfolioGallery
          artworks={artworks}
          categories={categories}
          selectedCategory={selectedCategory}
          layout={pageContent.layout}
          sketchbooksTab={
            hasSketchbooks && sketchbooksPlacement === 'tab'
              ? {
                  label: pageContent.sketchbooks.heading.trim() || 'Sketchbooks',
                  content: (
                    <PortfolioSketchbooks
                      config={pageContent.sketchbooks}
                      initialSlug={requestedSketchbook}
                      initialPage={initialSketchbookPage}
                      headerAlign={headerAlign}
                      embeddedInTab
                    />
                  ),
                }
              : undefined
          }
        />

        {hasSketchbooks && sketchbooksPlacement === 'bottom' && (
          <div className={artworks.length > 0 ? 'mt-14 border-t border-theme-border pt-10' : ''}>
            <PortfolioSketchbooks
              config={pageContent.sketchbooks}
              initialSlug={requestedSketchbook}
              initialPage={initialSketchbookPage}
              headerAlign={headerAlign}
            />
          </div>
        )}
      </div>
    </div>
  );
}
