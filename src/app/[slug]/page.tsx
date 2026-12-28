import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAllProducts } from '@/lib/commerce-server';
import { InventoryService, type PublicInventoryStatus } from '@/lib/inventory';
import { getAllArtworks } from '@/lib/portfolio';
import { getCustomPageBySlug, getSiteContent } from '@/lib/site-content';
import { isReservedCustomPageSlug } from '@/lib/site-content-shared';
import CustomPageRenderer from '@/components/CustomPageRenderer';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ slug }, resolvedSearch] = await Promise.all([
    params,
    searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>),
  ]);
  if (isReservedCustomPageSlug(slug)) return {};
  const allowAdminDraft = resolvedSearch.cmsPreview === '1';
  const page = await getCustomPageBySlug(slug, { allowAdminDraft });
  if (!page) return {};

  const description = page.seoDescription.trim() || page.subtitle.trim() || undefined;
  return {
    title: page.title,
    description,
    alternates: { canonical: `/${page.slug}` },
    openGraph: {
      title: page.title,
      description,
      url: `/${page.slug}`,
      type: 'website',
    },
    robots: page.status === 'published'
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function CustomSitePage({ params, searchParams }: PageProps) {
  const [{ slug }, resolvedSearch] = await Promise.all([
    params,
    searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>),
  ]);
  if (isReservedCustomPageSlug(slug)) {
    notFound();
  }

  const allowAdminDraft = resolvedSearch.cmsPreview === '1';
  const page = await getCustomPageBySlug(slug, { allowAdminDraft });
  if (!page) {
    notFound();
  }

  const needsShop = page.blocks.some((block) => block.type === 'embed' && block.module === 'shop-grid');
  const needsPortfolio = page.blocks.some((block) => block.type === 'embed' && block.module === 'portfolio-grid');

  const [identity, shop, products, artworks] = await Promise.all([
    getSiteContent('identity'),
    needsShop ? getSiteContent('shop') : Promise.resolve(null),
    needsShop ? getAllProducts() : Promise.resolve([]),
    needsPortfolio ? getAllArtworks() : Promise.resolve([]),
  ]);

  const inventoryByProductId: Record<string, PublicInventoryStatus> | undefined =
    needsShop && products.length > 0
      ? await InventoryService.getBulkPublicInventoryStatus(products.map((product) => product.id))
      : undefined;

  return (
    <CustomPageRenderer
      page={page}
      theme={identity.theme}
      products={products}
      artworks={artworks}
      shopLayout={shop?.layout}
      inventoryByProductId={inventoryByProductId}
    />
  );
}
