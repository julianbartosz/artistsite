'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  GalleryHorizontalEnd,
  LayoutGrid,
  Link2,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  buildSketchbookSpreads,
  normalizeHexColor,
  publishableSketchbooks,
  type PortfolioSketchbooksConfig,
  type SketchbookBinding,
  type SketchbookItem,
  type SketchbookSpread,
  type SketchbookViewMode,
} from '@/lib/site-content-shared';
import { pickVariantUrl, type ImageVariantSize } from '@/lib/image-variant-url';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';

function SketchImage({
  src,
  alt,
  variantSize,
  className = '',
  eager = false,
}: {
  src: string;
  alt: string;
  variantSize?: ImageVariantSize;
  className?: string;
  eager?: boolean;
}) {
  const raw = src.trim();
  const preferred = variantSize ? pickVariantUrl(raw, variantSize) : raw;
  const [activeSrc, setActiveSrc] = useState(preferred);

  useEffect(() => {
    setActiveSrc(preferred);
  }, [preferred]);

  if (!raw) return null;

  return (
    <img
      src={activeSrc}
      alt={alt}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => {
        if (activeSrc !== raw) setActiveSrc(raw);
      }}
      className={className}
    />
  );
}

function pageCountSummary(book: SketchbookItem): string {
  const count = book.pages.filter((page) => page.image.trim().length > 0).length;
  if (count === 0) return '';
  if (book.pageFormat === 'spread') {
    return `${count} ${count === 1 ? 'spread' : 'spreads'}`;
  }
  return `${count} ${count === 1 ? 'page' : 'pages'}`;
}

function spreadPreviewImages(spread: SketchbookSpread): string[] {
  if (spread.kind === 'double-spread') {
    return spread.right ? [spread.left.image, spread.right.image] : [spread.left.image];
  }
  return [spread.image];
}

function spreadRightFaceImage(spread: SketchbookSpread | undefined): string {
  if (!spread) return '';
  if (spread.kind === 'cover') return spread.image;
  if (spread.kind === 'double-spread') return spread.right?.image ?? '';
  if (spread.kind === 'full-spread' || spread.kind === 'single-page') return spread.image;
  return '';
}

function spreadLeftFaceImage(spread: SketchbookSpread | undefined): string {
  if (!spread) return '';
  if (spread.kind === 'back-cover') return spread.image;
  if (spread.kind === 'double-spread') return spread.left.image;
  if (spread.kind === 'full-spread' || spread.kind === 'single-page') return spread.image;
  return '';
}

function spreadCaptionLine(spread: SketchbookSpread | undefined): string {
  if (!spread) return '';
  if (spread.kind === 'double-spread') {
    return [spread.left.caption, spread.right?.caption].filter(Boolean).join(' · ');
  }
  return spread.caption;
}

function spineThicknessClass(pageCount: number): string {
  if (pageCount >= 40) return 'w-2.5';
  if (pageCount >= 16) return 'w-2';
  return 'w-1.5';
}

function SpineOverlay({ binding }: { binding: SketchbookBinding }) {
  if (binding === 'spiral') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-2 left-1/2 z-20 w-5 -translate-x-1/2 sketchbook-spiral-column opacity-90"
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 left-1/2 z-20 -translate-x-1/2 sketchbook-spine-gutter ${
        binding === 'hardcover' ? 'w-10 sm:w-14' : 'w-6 sm:w-9 opacity-75'
      }`}
    />
  );
}

function SketchbookCoverCard({
  book,
  onOpen,
}: {
  book: SketchbookItem;
  onOpen: (book: SketchbookItem) => void;
}) {
  const coverSrc = book.coverImage.trim() || book.pages.find((p) => p.image.trim())?.image.trim() || '';
  const pagesCount = book.pages.filter((p) => p.image.trim()).length;
  const countText = pageCountSummary(book);
  const meta = [book.subtitle.trim(), countText].filter(Boolean).join(' · ');
  const spineHex = book.spineColor.trim() ? normalizeHexColor(book.spineColor, '#1f2937') : '';

  return (
    <button
      type="button"
      onClick={() => onOpen(book)}
      aria-label={`Open sketchbook ${book.title}`}
      data-testid={`sketchbook-card-${book.slug}`}
      className="group flex flex-col items-start text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-surface rounded-md"
    >
      <div className="sketchbook-shelf-perspective relative w-full pb-6 pt-2 px-2">
        <div className="sketchbook-book-3d relative mx-auto aspect-[3/4] w-full max-w-[270px]">
          {/* Grounded surface shadow under physical book */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-4 left-3 right-1 h-5 rounded-full bg-black/25 blur-md transition-all duration-300 group-hover:bg-black/20 group-hover:scale-x-105"
          />

          {/* Main cover face + left spine + right page edge block */}
          <div
            className={`relative flex h-full w-full overflow-hidden shadow-[0_14px_28px_-10px_rgba(0,0,0,0.34)] ${
              book.binding === 'softcover' ? 'rounded-r-[3px] rounded-l-[2px]' : 'rounded-r-[5px] rounded-l-[2px]'
            }`}
          >
            {/* Physical left spine strip */}
            <div
              aria-hidden="true"
              className="relative shrink-0 w-3 sm:w-3.5"
              style={{
                backgroundColor: spineHex || 'var(--color-ink)',
                boxShadow: 'inset -2px 0 4px rgba(0,0,0,0.35), inset 1px 0 2px rgba(255,255,255,0.2)',
              }}
            >
              {book.binding === 'spiral' && (
                <div className="absolute inset-y-2 -left-1 right-0 sketchbook-spiral-column" />
              )}
            </div>

            {/* Front cover image */}
            <div className="relative flex-1 overflow-hidden bg-surface-sunken">
              {coverSrc ? (
                <SketchImage
                  src={coverSrc}
                  alt={book.title}
                  variantSize="md"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-ink-muted">
                  {book.title}
                </div>
              )}
              {/* Subtle book-cloth crease shadow along spine hinge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/25 via-black/5 to-transparent"
              />
              {/* Subtle light sheen along top & outer edge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10"
              />
            </div>

            {/* Layered physical page block along right fore-edge */}
            {pagesCount > 0 && (
              <div
                aria-hidden="true"
                className={`sketchbook-page-edge shrink-0 border-l border-black/15 ${spineThicknessClass(pagesCount)}`}
              />
            )}
          </div>
        </div>
      </div>

      <div className="mt-1 w-full max-w-[270px] mx-auto px-2">
        <h3 className="font-heading text-base font-medium italic text-heading transition-opacity group-hover:opacity-75">
          {book.title}
        </h3>
        {meta && (
          <p className="mt-0.5 text-xs tracking-wide text-ink-muted">
            {meta}
          </p>
        )}
      </div>
    </button>
  );
}

type FlipAnimationState = {
  key: number;
  direction: 'next' | 'prev';
  frontImage: string;
  backImage: string;
  underLeft: { image: string; alt: string } | null;
  underRight: { image: string; alt: string } | null;
};

function SketchbookReaderStage({
  book,
  mode,
  onClose,
  onExpand,
  initialSpreadIndex = 0,
  books = [],
  onSelectBook,
}: {
  book: SketchbookItem;
  mode: 'modal' | 'inline';
  onClose?: () => void;
  onExpand?: (spreadIndex: number) => void;
  initialSpreadIndex?: number;
  books?: readonly SketchbookItem[];
  onSelectBook?: (book: SketchbookItem) => void;
}) {
  const [singlePageViewport, setSinglePageViewport] = useState(false);
  const [viewMode, setViewMode] = useState<SketchbookViewMode>(book.defaultView);
  const [spreadIndex, setSpreadIndex] = useState(initialSpreadIndex);
  const [zoomed, setZoomed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [flip, setFlip] = useState<FlipAnimationState | null>(null);

  const flipTimerRef = useRef<number | null>(null);
  const wheelGateRef = useRef<number>(0);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Adapt to narrow viewports cleanly (single page on mobile, 2-page spread on desktop/tablet).
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const sync = () => setSinglePageViewport(mediaQuery.matches);
    sync();
    mediaQuery.addEventListener('change', sync);
    return () => mediaQuery.removeEventListener('change', sync);
  }, []);

  const spreads = useMemo(
    () => buildSketchbookSpreads(book, { singlePageViewport }),
    [book, singlePageViewport],
  );
  const maxIndex = Math.max(0, spreads.length - 1);
  const safeIndex = Math.min(Math.max(0, spreadIndex), maxIndex);
  const activeSpread = spreads[safeIndex];

  // Reset reader state when switching books.
  useEffect(() => {
    setViewMode(book.defaultView);
    setSpreadIndex(Math.min(Math.max(0, initialSpreadIndex), Math.max(0, spreads.length - 1)));
    setZoomed(false);
    setFlip(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  // Clamp spread index if viewport toggles between desktop and mobile.
  useEffect(() => {
    setSpreadIndex((prev) => Math.min(Math.max(0, prev), maxIndex));
  }, [maxIndex]);

  // Preload adjacent spreads in the background for zero-flash page turns.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targets = [spreads[safeIndex - 1], spreads[safeIndex + 1]].filter(Boolean) as SketchbookSpread[];
    for (const spread of targets) {
      for (const rawUrl of spreadPreviewImages(spread)) {
        const img = new window.Image();
        img.src = pickVariantUrl(rawUrl, 'md');
      }
    }
  }, [safeIndex, spreads]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  const shouldAnimateTurn = useCallback(() => {
    if (typeof window === 'undefined') return false;
    if (singlePageViewport || book.pageFormat === 'spread') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    if (document.documentElement.dataset.motion === 'still') return false;
    return true;
  }, [singlePageViewport, book.pageFormat]);

  const goToSpread = useCallback(
    (nextIndex: number, animateDirection?: 'next' | 'prev') => {
      const clamped = Math.min(Math.max(0, nextIndex), maxIndex);
      if (clamped === safeIndex) return;

      const direction = animateDirection ?? (clamped > safeIndex ? 'next' : 'prev');
      if (shouldAnimateTurn() && Math.abs(clamped - safeIndex) === 1) {
        const currentSpread = spreads[safeIndex];
        const targetSpread = spreads[clamped];
        const frontImage = direction === 'next'
          ? spreadRightFaceImage(currentSpread)
          : spreadLeftFaceImage(currentSpread);
        const backImage = direction === 'next'
          ? spreadLeftFaceImage(targetSpread)
          : spreadRightFaceImage(targetSpread);
        const leftUrl = direction === 'next'
          ? spreadLeftFaceImage(currentSpread)
          : spreadLeftFaceImage(targetSpread);
        const rightUrl = direction === 'next'
          ? spreadRightFaceImage(targetSpread)
          : spreadRightFaceImage(currentSpread);

        if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
        setFlip({
          key: Date.now(),
          direction,
          frontImage,
          backImage,
          underLeft: leftUrl ? { image: leftUrl, alt: `${book.title}` } : null,
          underRight: rightUrl ? { image: rightUrl, alt: `${book.title}` } : null,
        });
        flipTimerRef.current = window.setTimeout(() => {
          setFlip(null);
        }, 430);
      } else {
        setFlip(null);
      }

      setSpreadIndex(clamped);
      setZoomed(false);
    },
    [book.title, maxIndex, safeIndex, shouldAnimateTurn, spreads],
  );

  const goNext = useCallback(() => goToSpread(safeIndex + 1, 'next'), [goToSpread, safeIndex]);
  const goPrev = useCallback(() => goToSpread(safeIndex - 1, 'prev'), [goToSpread, safeIndex]);

  // Keyboard navigation in modal mode (and when inline reader has focus).
  useEffect(() => {
    if (mode !== 'modal') return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (zoomed) {
          setZoomed(false);
        } else {
          onClose?.();
        }
        return;
      }
      if (viewMode !== 'flipbook') return;
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.key === 'Home') {
        event.preventDefault();
        goToSpread(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        goToSpread(maxIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, viewMode, zoomed, onClose, goNext, goPrev, goToSpread, maxIndex]);

  // Lock page scrolling while full-screen modal is open.
  useEffect(() => {
    if (mode !== 'modal') return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mode]);

  // Wheel / trackpad scroll-through handler.
  const handleStageWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      if (zoomed) return;

      if (viewMode === 'strip' && stripRef.current && mode === 'modal') {
        if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
          stripRef.current.scrollLeft += event.deltaY;
        }
        return;
      }

      if (viewMode !== 'flipbook') return;

      // In inline mode, only respond to horizontal trackpad swipes so we never hijack vertical page scroll.
      const primaryDelta = mode === 'modal'
        ? (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY)
        : (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0);

      if (Math.abs(primaryDelta) < 18) return;
      const now = Date.now();
      if (now - wheelGateRef.current < 320) return;

      wheelGateRef.current = now;
      if (primaryDelta > 0) {
        goNext();
      } else {
        goPrev();
      }
    },
    [zoomed, viewMode, mode, goNext, goPrev],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (zoomed) return;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (zoomed || !pointerStartRef.current) return;
    const dx = event.clientX - pointerStartRef.current.x;
    const dy = event.clientY - pointerStartRef.current.y;
    pointerStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const copyDirectLink = async () => {
    if (typeof window === 'undefined') return;
    const url = new URL('/portfolio', window.location.origin);
    url.searchParams.set('sketchbook', book.slug);
    if (safeIndex > 0) url.searchParams.set('page', String(safeIndex));
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts; ignore silently.
    }
  };

  const captionLine = spreadCaptionLine(activeSpread);
  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < maxIndex;

  const isClosedCover = activeSpread?.kind === 'cover' && !singlePageViewport;
  const isClosedBackCover = activeSpread?.kind === 'back-cover' && !singlePageViewport;

  const renderPaperHalf = (
    page: { image: string; caption?: string; alt: string } | null,
    side: 'left' | 'right',
    clickable: boolean,
  ) => {
    const onClick = clickable ? (side === 'right' ? goNext : goPrev) : undefined;
    const label = side === 'right' ? 'Next page' : 'Previous page';
    const isInteractive = clickable && ((side === 'right' && canGoNext) || (side === 'left' && canGoPrev));

    return (
      <div
        onClick={isInteractive ? onClick : undefined}
        onDoubleClick={() => page?.image && setZoomed((z) => !z)}
        role={isInteractive ? 'button' : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        aria-label={isInteractive ? label : undefined}
        onKeyDown={
          isInteractive
            ? (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onClick?.();
                }
              }
            : undefined
        }
        className={`group/page relative flex h-full w-1/2 items-center justify-center overflow-hidden bg-[#faf8f4] select-none ${
          isInteractive ? 'cursor-pointer' : ''
        }`}
      >
        {page?.image ? (
          <SketchImage
            src={page.image}
            alt={page.alt}
            variantSize={zoomed ? undefined : 'md'}
            eager
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="h-full w-full bg-[#f5f2eb]" aria-hidden="true" />
        )}

        {/* Quiet page-edge hover cue */}
        {isInteractive && !zoomed && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity duration-200 group-hover/page:opacity-100 ${
              side === 'right' ? 'right-3' : 'left-3'
            }`}
          >
            {side === 'right' ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </span>
        )}
      </div>
    );
  };

  const viewButtonClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-button px-2.5 py-1 text-xs font-medium transition-colors ${
      active
        ? 'bg-primary text-primary-ink shadow-sm'
        : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
    }`;

  return (
    <div
      ref={stageRef}
      onWheel={handleStageWheel}
      className={
        mode === 'modal'
          ? 'flex h-full w-full flex-col bg-surface text-ink'
          : 'flex w-full flex-col overflow-hidden rounded-card border border-theme-border bg-surface-muted/45 text-ink'
      }
    >
      {/* Top reader bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme-border px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {mode === 'inline' && books.length > 1 && onSelectBook ? (
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Choose sketchbook">
              {books.map((candidate) => (
                <button
                  key={candidate.id}
                  type="button"
                  role="tab"
                  aria-selected={candidate.id === book.id}
                  onClick={() => onSelectBook(candidate)}
                  className={`rounded-button px-2.5 py-1 text-xs sm:text-sm font-medium transition-colors ${
                    candidate.id === book.id
                      ? 'bg-surface-elevated font-heading italic text-heading border border-theme-border shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {candidate.title}
                </button>
              ))}
            </div>
          ) : (
            <span className="font-heading text-sm sm:text-base font-medium italic text-heading truncate">
              {book.title}
            </span>
          )}
          {book.subtitle.trim() && (
            <span className="text-xs sm:text-sm text-ink-muted">
              · {book.subtitle.trim()}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">

          {/* View mode switcher: Book / Strip / Grid */}
          <div
            className="inline-flex items-center rounded-button border border-theme-border bg-surface-elevated p-0.5"
            role="group"
            aria-label="Sketchbook viewing mode"
          >
            <button
              type="button"
              onClick={() => {
                setViewMode('flipbook');
                setZoomed(false);
              }}
              aria-pressed={viewMode === 'flipbook'}
              className={viewButtonClass(viewMode === 'flipbook')}
              title="Flip through book"
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Book</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('strip');
                setZoomed(false);
              }}
              aria-pressed={viewMode === 'strip'}
              className={viewButtonClass(viewMode === 'strip')}
              title="Horizontal desk scroll"
            >
              <GalleryHorizontalEnd className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Scroll</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('grid');
                setZoomed(false);
              }}
              aria-pressed={viewMode === 'grid'}
              className={viewButtonClass(viewMode === 'grid')}
              title="Contact sheet overview"
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>

          {viewMode === 'flipbook' && (
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-pressed={zoomed}
              aria-label={zoomed ? 'Reset zoom' : 'Zoom in on page'}
              title={zoomed ? 'Reset zoom' : 'Inspect details'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-button border border-theme-border bg-surface-elevated text-ink-muted hover:text-ink transition-colors"
            >
              {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={copyDirectLink}
            aria-label="Copy direct link to sketchbook"
            title={copiedLink ? 'Link copied' : 'Copy direct link'}
            className="inline-flex h-8 items-center gap-1 rounded-button border border-theme-border bg-surface-elevated px-2.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-primary" /> : <Link2 className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{copiedLink ? 'Copied' : 'Share'}</span>
          </button>

          {mode === 'inline' && onExpand && (
            <button
              type="button"
              onClick={() => onExpand(safeIndex)}
              aria-label="Open full-screen sketchbook reader"
              title="Full screen"
              className="inline-flex h-8 items-center gap-1 rounded-button border border-theme-border bg-surface-elevated px-2.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Full screen</span>
            </button>
          )}

          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sketchbook"
              className="inline-flex h-8 items-center gap-1 rounded-button px-2.5 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
            >
              <span>Close</span>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main viewing stage */}
      {spreads.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-12 text-center text-sm text-ink-muted">
          No pages uploaded for this sketchbook yet.
        </div>
      ) : viewMode === 'flipbook' ? (
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className={`relative flex flex-1 flex-col items-center justify-center overflow-hidden px-3 py-4 sm:px-8 sm:py-6 ${
            mode === 'inline' ? 'min-h-[420px] sm:min-h-[540px]' : 'min-h-0'
          }`}
        >
          <div
            className={`sketchbook-flip-stage relative flex w-full items-center justify-center ${
              zoomed ? 'overflow-auto max-h-full' : 'h-full'
            }`}
          >
            {/* Physical open book or single page */}
            <div
              className={`relative transition-transform duration-300 ease-out ${
                zoomed ? 'scale-[1.7] origin-center cursor-zoom-out' : ''
              } ${
                singlePageViewport
                  ? 'w-full max-w-[440px] aspect-[3/4]'
                  : mode === 'modal'
                    ? 'w-full max-w-[min(1080px,calc((100dvh-215px)*1.5))] aspect-[3/2]'
                    : 'w-full max-w-[920px] aspect-[3/2]'
              }`}
              onClick={zoomed ? () => setZoomed(false) : undefined}
            >
              {flip && !singlePageViewport ? (
                <div className="relative flex h-full w-full overflow-hidden rounded-[4px] bg-[#faf8f4] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] ring-1 ring-black/10">
                  {renderPaperHalf(flip.underLeft, 'left', false)}
                  {renderPaperHalf(flip.underRight, 'right', false)}
                  <SpineOverlay binding={book.binding} />
                </div>
              ) : activeSpread.kind === 'double-spread' ? (
                <div className="relative flex h-full w-full overflow-hidden rounded-[4px] bg-[#faf8f4] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] ring-1 ring-black/10">
                  {renderPaperHalf(
                    {
                      image: activeSpread.left.image,
                      caption: activeSpread.left.caption,
                      alt: `${book.title}, page ${activeSpread.left.pageNumber}`,
                    },
                    'left',
                    true,
                  )}
                  {renderPaperHalf(
                    activeSpread.right
                      ? {
                          image: activeSpread.right.image,
                          caption: activeSpread.right.caption,
                          alt: `${book.title}, page ${activeSpread.right.pageNumber}`,
                        }
                      : null,
                    'right',
                    true,
                  )}
                  <SpineOverlay binding={book.binding} />
                </div>
              ) : activeSpread.kind === 'full-spread' ? (
                <div className="relative flex h-full w-full overflow-hidden rounded-[4px] bg-[#faf8f4] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] ring-1 ring-black/10">
                  <SketchImage
                    src={activeSpread.image}
                    alt={`${book.title}, spread ${activeSpread.spreadNumber}`}
                    variantSize={zoomed ? undefined : 'md'}
                    eager
                    className="h-full w-full object-contain"
                  />
                  <SpineOverlay binding={book.binding} />
                  {!zoomed && canGoPrev && (
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Previous spread"
                      className="group/edge absolute inset-y-0 left-0 w-1/3 flex items-center justify-start pl-3 cursor-pointer"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover/edge:opacity-100">
                        <ChevronLeft className="h-5 w-5" />
                      </span>
                    </button>
                  )}
                  {!zoomed && canGoNext && (
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Next spread"
                      className="group/edge absolute inset-y-0 right-0 w-1/3 flex items-center justify-end pr-3 cursor-pointer"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover/edge:opacity-100">
                        <ChevronRight className="h-5 w-5" />
                      </span>
                    </button>
                  )}
                </div>
              ) : isClosedCover ? (
                /* Closed front cover resting on the right half — authentic Ruben Tönnis opening */
                <div className="relative flex h-full w-full">
                  <div className="h-full w-1/2" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={canGoNext ? goNext : undefined}
                    aria-label={canGoNext ? 'Open sketchbook to first spread' : book.title}
                    className="group/cover relative flex h-full w-1/2 overflow-hidden rounded-r-[6px] rounded-l-[2px] bg-[#faf8f4] shadow-[0_24px_56px_-16px_rgba(0,0,0,0.38)] ring-1 ring-black/10 cursor-pointer"
                  >
                    <div
                      aria-hidden="true"
                      className="w-3 shrink-0"
                      style={{
                        backgroundColor: book.spineColor.trim()
                          ? normalizeHexColor(book.spineColor, '#1f2937')
                          : 'var(--color-ink)',
                      }}
                    />
                    <div className="relative flex-1 overflow-hidden">
                      <SketchImage
                        src={activeSpread.image}
                        alt={`${book.title} cover`}
                        variantSize={zoomed ? undefined : 'md'}
                        eager
                        className="h-full w-full object-cover"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-black/20 to-transparent"
                      />
                    </div>
                    {canGoNext && (
                      <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-transform group-hover/cover:translate-x-0.5">
                        Open book
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                </div>
              ) : isClosedBackCover ? (
                /* Closed back cover resting on the left half */
                <div className="relative flex h-full w-full">
                  <button
                    type="button"
                    onClick={canGoPrev ? goPrev : undefined}
                    aria-label="Turn back to previous spread"
                    className="group/cover relative flex h-full w-1/2 overflow-hidden rounded-l-[6px] rounded-r-[2px] bg-[#faf8f4] shadow-[0_24px_56px_-16px_rgba(0,0,0,0.38)] ring-1 ring-black/10 cursor-pointer"
                  >
                    <div className="relative flex-1 overflow-hidden">
                      <SketchImage
                        src={activeSpread.image}
                        alt={`${book.title} back cover`}
                        variantSize={zoomed ? undefined : 'md'}
                        eager
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="w-3 shrink-0"
                      style={{
                        backgroundColor: book.spineColor.trim()
                          ? normalizeHexColor(book.spineColor, '#1f2937')
                          : 'var(--color-ink)',
                      }}
                    />
                  </button>
                  <div className="h-full w-1/2" aria-hidden="true" />
                </div>
              ) : (
                /* Single-page viewport (mobile cover, page, or back cover) */
                <div className="relative flex h-full w-full overflow-hidden rounded-[6px] bg-[#faf8f4] shadow-[0_20px_48px_-16px_rgba(0,0,0,0.34)] ring-1 ring-black/10">
                  <SketchImage
                    src={activeSpread.image}
                    alt={`${book.title}, ${activeSpread.label}`}
                    variantSize={zoomed ? undefined : 'md'}
                    eager
                    className={`h-full w-full ${
                      activeSpread.kind === 'cover' || activeSpread.kind === 'back-cover'
                        ? 'object-cover'
                        : 'object-contain'
                    }`}
                  />
                  {!zoomed && canGoPrev && (
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Previous page"
                      className="absolute inset-y-0 left-0 w-1/3"
                    />
                  )}
                  {!zoomed && canGoNext && (
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Next page"
                      className="absolute inset-y-0 right-0 w-1/3"
                    />
                  )}
                </div>
              )}

              {/* Tactile 3D page-turning overlay sheet (desktop spreads) */}
              {flip && !singlePageViewport && (
                <div
                  key={flip.key}
                  aria-hidden="true"
                  className={`sketchbook-flip-leaf ${
                    flip.direction === 'next' ? 'sketchbook-flip-leaf-next' : 'sketchbook-flip-leaf-prev'
                  }`}
                >
                  <div className="sketchbook-flip-face bg-[#faf8f4]">
                    {flip.frontImage && (
                      <SketchImage
                        src={flip.frontImage}
                        alt=""
                        variantSize="md"
                        eager
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <div className="sketchbook-flip-face sketchbook-flip-face-back bg-[#faf8f4]">
                    {flip.backImage && (
                      <SketchImage
                        src={flip.backImage}
                        alt=""
                        variantSize="md"
                        eager
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {captionLine && (
            <p className="mt-3 max-w-2xl text-center text-xs sm:text-sm text-ink-muted">
              {captionLine}
            </p>
          )}
        </div>
      ) : viewMode === 'strip' ? (
        /* Horizontal continuous studio-desk scroll-through */
        <div
          ref={stripRef}
          className={`flex flex-1 items-center gap-6 overflow-x-auto snap-x snap-mandatory px-6 py-8 sm:px-12 ${
            mode === 'inline' ? 'min-h-[380px] sm:min-h-[460px]' : 'min-h-0'
          }`}
        >
          {spreads.map((spread, index) => (
            <button
              key={`${spread.kind}-${index}`}
              type="button"
              onClick={() => {
                setSpreadIndex(index);
                setViewMode('flipbook');
              }}
              className="group/tile snap-center shrink-0 flex flex-col items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
            >
              <div
                className={`relative overflow-hidden rounded-[4px] bg-[#faf8f4] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.3)] ring-1 ring-black/10 transition-transform duration-200 group-hover/tile:-translate-y-1 ${
                  spread.kind === 'double-spread' || spread.kind === 'full-spread'
                    ? 'h-[300px] sm:h-[420px] aspect-[3/2] flex'
                    : 'h-[300px] sm:h-[420px] aspect-[3/4]'
                }`}
              >
                {spread.kind === 'double-spread' ? (
                  <>
                    <div className="h-full w-1/2 overflow-hidden">
                      <SketchImage
                        src={spread.left.image}
                        alt={`${book.title}, page ${spread.left.pageNumber}`}
                        variantSize="md"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="h-full w-1/2 overflow-hidden bg-[#f5f2eb]">
                      {spread.right && (
                        <SketchImage
                          src={spread.right.image}
                          alt={`${book.title}, page ${spread.right.pageNumber}`}
                          variantSize="md"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <SpineOverlay binding={book.binding} />
                  </>
                ) : (
                  <SketchImage
                    src={spread.image}
                    alt={`${book.title}, ${spread.label}`}
                    variantSize="md"
                    className={`h-full w-full ${
                      spread.kind === 'cover' || spread.kind === 'back-cover' ? 'object-cover' : 'object-contain'
                    }`}
                  />
                )}
              </div>
              <span className="text-xs font-medium text-ink-muted group-hover/tile:text-ink">
                {spread.label}
              </span>
            </button>
          ))}
        </div>
      ) : (
        /* Museum Contact Sheet overview */
        <div
          className={`flex-1 overflow-y-auto px-4 py-6 sm:px-8 ${
            mode === 'inline' ? 'max-h-[560px]' : 'min-h-0'
          }`}
        >
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {spreads.map((spread, index) => {
              const isCurrent = index === safeIndex;
              const note = spreadCaptionLine(spread);
              return (
                <button
                  key={`${spread.kind}-${index}`}
                  type="button"
                  onClick={() => {
                    setSpreadIndex(index);
                    setViewMode('flipbook');
                  }}
                  className={`group/cell flex flex-col overflow-hidden rounded-card border text-left transition-all ${
                    isCurrent
                      ? 'border-primary ring-2 ring-primary/30 bg-surface-elevated'
                      : 'border-theme-border bg-surface-elevated hover:border-primary/60'
                  }`}
                >
                  <div className="relative flex aspect-[3/2] w-full items-center justify-center overflow-hidden bg-[#faf8f4]">
                    {spread.kind === 'double-spread' ? (
                      <>
                        <div className="h-full w-1/2 overflow-hidden">
                          <SketchImage
                            src={spread.left.image}
                            alt={`${book.title}, page ${spread.left.pageNumber}`}
                            variantSize="thumb"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="h-full w-1/2 overflow-hidden bg-[#f5f2eb]">
                          {spread.right && (
                            <SketchImage
                              src={spread.right.image}
                              alt={`${book.title}, page ${spread.right.pageNumber}`}
                              variantSize="thumb"
                              className="h-full w-full object-contain"
                            />
                          )}
                        </div>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 sketchbook-spine-gutter"
                        />
                      </>
                    ) : (
                      <SketchImage
                        src={spread.image}
                        alt={`${book.title}, ${spread.label}`}
                        variantSize="thumb"
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <div className="px-3 py-2">
                    <p className="text-xs font-medium text-ink">{spread.label}</p>
                    {note && <p className="mt-0.5 truncate text-[11px] text-ink-muted">{note}</p>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quiet bottom footer bar for flipbook mode */}
      {viewMode === 'flipbook' && spreads.length > 0 && (
        <div className="flex flex-col items-center gap-2 border-t border-theme-border px-4 py-3 sm:px-6">
          <div className="flex w-full max-w-md items-center justify-between gap-4">
            <button
              type="button"
              onClick={goPrev}
              disabled={!canGoPrev}
              aria-label="Previous page"
              className="inline-flex h-9 w-9 items-center justify-center rounded-button text-ink hover:bg-surface-muted disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-xs font-medium tracking-wide text-ink-muted" aria-live="polite">
                {activeSpread?.label ?? ''}
              </span>
              {spreads.length > 2 && (
                <input
                  type="range"
                  min={0}
                  max={maxIndex}
                  value={safeIndex}
                  onChange={(event) => goToSpread(Number(event.target.value))}
                  aria-label="Scrub through sketchbook pages"
                  className="h-1.5 w-full max-w-[220px] cursor-pointer accent-primary"
                />
              )}
            </div>

            <button
              type="button"
              onClick={goNext}
              disabled={!canGoNext}
              aria-label="Next page"
              className="inline-flex h-9 w-9 items-center justify-center rounded-button text-ink hover:bg-surface-muted disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <p className="hidden text-[11px] text-ink-subtle sm:block">
            {mode === 'modal'
              ? 'Scroll, click pages, swipe, or use ← → keys to flip'
              : 'Click pages, swipe horizontally, or open full screen to scroll through'}
          </p>
        </div>
      )}
    </div>
  );
}

type PortfolioSketchbooksProps = {
  config: PortfolioSketchbooksConfig;
  initialSlug?: string;
  initialPage?: number;
  headerAlign?: 'center' | 'left';
  embeddedInTab?: boolean;
};

export function PortfolioSketchbooks({
  config,
  initialSlug = '',
  initialPage = 0,
  headerAlign = 'center',
  embeddedInTab = false,
}: PortfolioSketchbooksProps) {
  const books = useMemo(() => publishableSketchbooks(config.items), [config.items]);
  const [modalBookId, setModalBookId] = useState<string | null>(() => {
    if (!initialSlug) return null;
    const match = books.find((b) => b.slug.toLowerCase() === initialSlug.trim().toLowerCase());
    return match ? match.id : null;
  });
  const [modalStartSpread, setModalStartSpread] = useState<number>(initialPage);
  const [inlineBookId, setInlineBookId] = useState<string>(() => {
    if (initialSlug) {
      const match = books.find((b) => b.slug.toLowerCase() === initialSlug.trim().toLowerCase());
      if (match) return match.id;
    }
    return books[0]?.id ?? '';
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep inlineBookId valid if items change (e.g. live preview).
  useEffect(() => {
    if (books.length > 0 && !books.some((b) => b.id === inlineBookId)) {
      setInlineBookId(books[0].id);
    }
  }, [books, inlineBookId]);

  const syncUrlSketchbook = useCallback((slug: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (slug) {
      url.searchParams.set('sketchbook', slug);
    } else {
      url.searchParams.delete('sketchbook');
      url.searchParams.delete('page');
    }
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, []);

  const openModalBook = useCallback(
    (book: SketchbookItem, startSpread = 0) => {
      setModalStartSpread(startSpread);
      setModalBookId(book.id);
      syncUrlSketchbook(book.slug);
    },
    [syncUrlSketchbook],
  );

  const closeModal = useCallback(() => {
    setModalBookId(null);
    syncUrlSketchbook(null);
  }, [syncUrlSketchbook]);

  if (books.length === 0) return null;

  const activeModalBook = modalBookId ? books.find((b) => b.id === modalBookId) ?? null : null;
  const activeInlineBook = books.find((b) => b.id === inlineBookId) ?? books[0];
  const heading = config.heading.trim() || 'Sketchbooks';
  const subtitle = config.subtitle.trim();

  return (
    <section
      aria-label={heading}
      data-testid="portfolio-sketchbooks"
      className={`relative group ${embeddedInTab ? '' : 'py-6 md:py-8'}`}
    >
      <CmsEditAnchor targetKey="portfolio:sketchbooks" />

      {(!embeddedInTab || subtitle) && (
        <div className={`mb-8 ${headerAlign === 'left' ? 'text-left' : 'text-center'}`}>
          {!embeddedInTab && (
            <div className={`inline-flex items-center gap-2 ${headerAlign === 'left' ? '' : 'justify-center'}`}>
              <BookOpen className="h-5 w-5 text-primary/80" aria-hidden="true" />
              <h2 className="text-2xl md:text-3xl font-bold text-heading">{heading}</h2>
            </div>
          )}
          {subtitle && (
            <p className={`mt-2 text-sm sm:text-base text-ink-muted max-w-2xl ${headerAlign === 'left' ? '' : 'mx-auto'}`}>
              {subtitle}
            </p>
          )}
        </div>
      )}

      {config.display === 'inline' && activeInlineBook ? (
        <SketchbookReaderStage
          book={activeInlineBook}
          mode="inline"
          books={books}
          onSelectBook={(next) => setInlineBookId(next.id)}
          onExpand={(currentIndex) => openModalBook(activeInlineBook, currentIndex)}
          initialSpreadIndex={initialPage}
        />
      ) : (
        <div
          className={`grid gap-8 sm:gap-10 ${
            books.length === 1
              ? 'grid-cols-1 max-w-xs mx-auto'
              : books.length === 2
                ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {books.map((book) => (
            <SketchbookCoverCard key={book.id} book={book} onOpen={(selected) => openModalBook(selected, 0)} />
          ))}
        </div>
      )}

      {mounted && activeModalBook && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeModalBook.title}${activeModalBook.subtitle ? `, ${activeModalBook.subtitle}` : ''}`}
          data-testid="sketchbook-reader-dialog"
          className="fixed inset-0 z-[70] flex flex-col bg-surface"
        >
          <SketchbookReaderStage
            book={activeModalBook}
            mode="modal"
            onClose={closeModal}
            initialSpreadIndex={modalStartSpread}
          />
        </div>,
        document.body,
      )}
    </section>
  );
}

export default PortfolioSketchbooks;
