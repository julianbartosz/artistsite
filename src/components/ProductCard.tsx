'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Product, formatEditionStatus, formatPrice, productGalleryImages } from '@/lib/commerce';
import type { PublicInventoryStatus } from '@/lib/inventory';
import ImageCarousel from '@/components/ImageCarousel';
import StockIndicator from '@/components/StockIndicator';
import { WishlistButton } from '@/components/WishlistButton';
import ProductQuickLook from '@/components/ProductQuickLook';
import { useCart } from '@/components/CartContext';
import type { ShopPageContent } from '@/lib/site-content-shared';

type ShopCardLayout = ShopPageContent['layout'];

const ASPECT_CLASS: Record<ShopCardLayout['thumbAspect'], string> = {
  square: 'aspect-square',
  portrait: 'aspect-[4/5]',
  landscape: 'aspect-[3/2]',
  natural: '',
};

interface ProductCardProps {
  product: Product;
  /** Pre-fetched public inventory from search results to eliminate per-card /api/inventory waterfalls. */
  inventory?: PublicInventoryStatus | null;
  /** Prioritize above-the-fold card imagery for faster LCP. */
  priority?: boolean;
  /** Shop display options configured in Studio → Pages → Shop. */
  layout?: Partial<ShopCardLayout>;
}

export function ShopProductCard({ product, inventory, priority = false, layout }: ProductCardProps) {
  const [quickLookOpen, setQuickLookOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const { addItem, openCart } = useCart();

  const editionStatus = formatEditionStatus(product.edition);
  const isLimitedEdition = Boolean(editionStatus);
  const productHref = `/shop/${product.id}`;
  const galleryImages = productGalleryImages(product);

  const thumbAspect = layout?.thumbAspect ?? 'square';
  const imageFit = layout?.imageFit ?? 'cover';
  const showCardMeta = layout?.showCardMeta ?? true;
  const showCardDescription = layout?.showCardDescription ?? true;
  const showCardQuickActions = layout?.showCardQuickActions ?? true;
  const showAddToCart = layout?.showAddToCart ?? false;
  const addToCartStyle = layout?.addToCartStyle ?? 'below';
  const showStockBadge = layout?.showStockBadge ?? true;
  const showSoldBadge = layout?.showSoldBadge ?? true;
  const featuredBadgeLabel = (layout?.featuredBadgeLabel ?? 'Featured').trim();
  const showHoverAddToCart = showAddToCart && addToCartStyle === 'hover';
  const showBelowAddToCart = showAddToCart && addToCartStyle !== 'hover';
  const showCornerSoldBadge = showSoldBadge && product.availability !== 'available' && !showStockBadge && (!showAddToCart || showHoverAddToCart);

  const isOutOfStock =
    product.availability !== 'available'
    || (inventory?.stockStatus === 'out_of_stock' && !inventory.allowBackorders);
  const requiresSelection = Boolean(
    product.variants?.sizes?.length
    || product.variants?.framing?.length
    || product.variants?.materials?.length
    || product.customizations?.some((field) => field.required),
  );

  function handleAddToCart() {
    if (isOutOfStock) return;
    if (requiresSelection) {
      setQuickLookOpen(true);
      return;
    }
    addItem(product, 1);
    setJustAdded(true);
    openCart();
    window.setTimeout(() => setJustAdded(false), 1800);
  }

  const isNaturalAspect = thumbAspect === 'natural';
  const aspectClass = ASPECT_CLASS[thumbAspect] ?? ASPECT_CLASS.square;
  const fitClass = imageFit === 'contain' ? 'object-contain bg-surface-sunken' : 'object-cover';

  return (
    <>
      <article
        data-testid="product-card"
        className="group motion-card brand-card brand-reveal h-full overflow-hidden flex flex-col"
      >
        <ImageCarousel
          images={galleryImages}
          alt={product.title}
          href={productHref}
          linkTestId="product-card-link"
          variantSize="md"
          priority={priority}
          hoverSwap
          naturalAspect={isNaturalAspect}
          photoShape={layout?.imageShape}
          photoFrame={layout?.photoFrame}
          className={`brand-card-media relative ${aspectClass} bg-surface-sunken flex-shrink-0 overflow-hidden`}
          imageClassName={`${fitClass} motion-media motion-reduce:transform-none`}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        >
          <div
            className="absolute top-3 right-3 z-20 opacity-0 transition-opacity duration-200 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:none)]:opacity-100 focus-within:opacity-100 has-[button[aria-pressed='true']]:opacity-100 has-[button[aria-pressed='true']]:pointer-events-auto pointer-events-none focus-within:pointer-events-auto"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <WishlistButton productId={product.id} size="sm" stopNavigation />
          </div>
          {product.featured && featuredBadgeLabel && (
            <div className="absolute top-3 left-3 z-10 pointer-events-none">
              <span className="inline-flex items-center bg-primary text-primary-ink px-2.5 py-1 text-xs font-semibold rounded-button shadow-sm">
                {featuredBadgeLabel}
              </span>
            </div>
          )}
          {isLimitedEdition && !showHoverAddToCart && (
            <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
              <span className="inline-flex items-center bg-accent text-white px-2.5 py-1 text-xs font-semibold rounded-button shadow-sm">
                Limited Edition
              </span>
            </div>
          )}
          {showCornerSoldBadge && (
            <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
              <span className="inline-flex items-center bg-surface-elevated/95 text-heading border border-current/20 px-3 py-1 text-xs font-semibold rounded-button shadow-sm">
                {product.availability === 'sold'
                  ? 'Sold'
                  : product.availability === 'commissioned'
                    ? 'Commission'
                    : 'Reserved'}
              </span>
            </div>
          )}
          {showHoverAddToCart && (
            <div
              className={`absolute inset-x-3 ${
                galleryImages.length > 1 ? 'bottom-8' : 'bottom-3'
              } z-20 flex justify-center transition-all duration-200 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:translate-y-1 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:none)]:opacity-100 group-focus-within:opacity-100 group-focus-within:translate-y-0 focus-within:opacity-100 focus-within:translate-y-0`}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  handleAddToCart();
                }}
                className={
                  isOutOfStock
                    ? 'rounded-button bg-surface-elevated/95 text-heading border border-current/20 px-4 py-1.5 text-xs sm:text-sm font-medium shadow-sm cursor-not-allowed whitespace-nowrap'
                    : 'btn-primary px-4 py-1.5 text-xs sm:text-sm shadow-md whitespace-nowrap'
                }
              >
                {isOutOfStock
                  ? (product.availability === 'reserved' ? 'Reserved' : 'Sold')
                  : justAdded
                    ? 'Added to Cart'
                    : requiresSelection
                      ? 'Select Options'
                      : 'Add to Cart'}
              </button>
            </div>
          )}
        </ImageCarousel>

        <Link href={productHref} className="brand-card-body flex flex-col flex-1 p-4 sm:p-5 min-h-0">
          <h3 className="brand-card-title text-lg font-semibold text-heading mb-1 group-hover:opacity-80 transition-opacity line-clamp-2">
            {product.title}
          </h3>
          {showCardMeta && product.medium.trim() && (
            <p className="text-sm text-ink-muted">{product.medium}</p>
          )}
          {showCardMeta && product.dimensions.trim() && (
            <p className="text-sm text-ink-subtle mb-1.5">{product.dimensions}</p>
          )}
          {showCardDescription && product.description.trim() && (
            <p className="hidden md:block text-ink-muted text-sm mt-1 mb-2 line-clamp-2 flex-1">
              {product.description}
            </p>
          )}
        </Link>

        <div className="brand-card-footer px-4 sm:px-5 pb-4 sm:pb-5 mt-auto">
          <div className="brand-card-row flex justify-between items-center gap-3">
            <span className="text-base sm:text-lg font-medium text-heading">
              {formatPrice(product.price, product.currency)}
            </span>
            {showCardQuickActions && (
              <div className="flex items-center gap-3">
                <Link
                  href={`/contact?subject=${encodeURIComponent(`Inquiry about ${product.title}`)}&inquiryType=purchase`}
                  className="text-sm font-medium text-ink-muted hover:text-ink transition-colors"
                >
                  Ask
                </Link>
                <button
                  type="button"
                  onClick={() => setQuickLookOpen(true)}
                  className="text-sm font-medium text-primary hover:opacity-80 transition-opacity"
                >
                  Quick look
                </button>
              </div>
            )}
          </div>

          {showBelowAddToCart && (
            <div className="mt-3">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className={
                  isOutOfStock
                    ? 'w-full rounded-button border border-theme-border bg-surface-muted px-4 py-2 text-sm font-medium text-ink-subtle cursor-not-allowed'
                    : 'btn-primary w-full px-4 py-2 text-sm'
                }
              >
                {isOutOfStock
                  ? (product.availability === 'reserved' ? 'Reserved' : 'Sold')
                  : justAdded
                    ? 'Added to Cart'
                    : requiresSelection
                      ? 'Select Options'
                      : 'Add to Cart'}
              </button>
            </div>
          )}

          {showStockBadge && (
            <div className="mt-2.5">
              {product.availability === 'available' ? (
                <StockIndicator productId={product.id} inventory={inventory} missingInventoryLabel="Available" />
              ) : (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    product.availability === 'sold'
                      ? 'bg-red-50 text-red-700'
                      : product.availability === 'commissioned'
                        ? 'bg-blue-50 text-blue-800'
                        : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {product.availability === 'sold'
                    ? 'Sold'
                    : product.availability === 'commissioned'
                      ? 'Commission'
                      : 'Reserved'}
                </span>
              )}
            </div>
          )}

          {editionStatus && (
            <p className="text-xs text-accent font-medium mt-2">
              {editionStatus}
            </p>
          )}
        </div>
      </article>
      <ProductQuickLook product={product} open={quickLookOpen} onClose={() => setQuickLookOpen(false)} />
    </>
  );
}
