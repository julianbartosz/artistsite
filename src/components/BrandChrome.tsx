'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import {
  bestInkForBackground,
  normalizeHexColor,
  resolveThemeCanvas,
  safeSiteHref,
  type SectionEdge,
  type SiteAnnouncementContent,
  type SiteTheme,
} from '@/lib/site-content-shared';

type AnnouncementBarProps = {
  announcement: SiteAnnouncementContent;
  theme: SiteTheme;
  seamlessBottom?: boolean;
};

export function resolveAnnouncementColors(announcement: SiteAnnouncementContent, theme: SiteTheme) {
  const canvas = resolveThemeCanvas(theme);
  const customInk = normalizeHexColor(announcement.textColor, '');
  if (announcement.tone === 'accent') {
    const bg = normalizeHexColor(theme.accentColor, theme.primaryColor);
    return { bg, ink: customInk || bestInkForBackground(bg) };
  }
  if (announcement.tone === 'surface') {
    return { bg: canvas.muted, ink: customInk || canvas.ink };
  }
  if (announcement.tone === 'custom') {
    const bg = normalizeHexColor(announcement.customColor, theme.primaryColor);
    return { bg, ink: customInk || bestInkForBackground(bg) };
  }
  const bg = normalizeHexColor(theme.primaryColor, '#111827');
  return { bg, ink: customInk || bestInkForBackground(bg) };
}

export function AnnouncementBar({ announcement, theme, seamlessBottom = false }: AnnouncementBarProps) {
  const [paused, setPaused] = useState(false);

  const text = announcement.text.trim();
  if (!announcement.enabled || !text) return null;

  const { bg, ink } = resolveAnnouncementColors(announcement, theme);
  const href = safeSiteHref(announcement.linkHref);
  const linkLabel = announcement.linkLabel.trim();
  const separator = announcement.separator.trim() || '✦';
  const isExternal = Boolean(href && /^https?:\/\//i.test(href));
  const isDisplay = announcement.size === 'display';
  const repeatCount = Math.max(4, Math.min(12, Math.ceil((isDisplay ? 90 : 140) / Math.max(text.length + linkLabel.length + 4, 8))));
  const durationSeconds = Math.max(18, Math.min(54, Math.round(repeatCount * (text.length * 0.14 + 2.4))));

  const renderMessage = (keySuffix: string, interactive: boolean) => {
    const content = (
      <span className="inline-flex items-center gap-2.5">
        <span>{text}</span>
        {linkLabel ? (
          <span className="underline underline-offset-4 decoration-current/60 font-semibold">
            {linkLabel}
          </span>
        ) : null}
      </span>
    );

    const itemSpacing = isDisplay ? 'inline-flex items-center gap-8 px-5' : 'inline-flex items-center gap-6 px-4';

    if (!href || !interactive) {
      return (
        <span key={keySuffix} className={itemSpacing}>
          {content}
          <span aria-hidden="true" className="opacity-65">
            {separator}
          </span>
        </span>
      );
    }

    if (isExternal) {
      return (
        <a
          key={keySuffix}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${itemSpacing} hover:opacity-80 focus:outline-none focus-visible:underline`}
        >
          {content}
          <span aria-hidden="true" className="opacity-65">
            {separator}
          </span>
        </a>
      );
    }

    return (
      <Link
        key={keySuffix}
        href={href}
        className={`${itemSpacing} hover:opacity-80 focus:outline-none focus-visible:underline`}
      >
        {content}
        <span aria-hidden="true" className="opacity-65">
          {separator}
        </span>
      </Link>
    );
  };

  if (announcement.style === 'marquee') {
    const repeats = Array.from({ length: repeatCount }, (_, index) => index);
    return (
      <div
        role="region"
        aria-label="Studio announcement"
        className={`brand-marquee-root relative overflow-hidden ${seamlessBottom ? '' : 'border-b border-black/10'} ${
          isDisplay
            ? 'font-heading text-2xl sm:text-4xl tracking-tight'
            : 'text-xs sm:text-sm font-medium tracking-wide'
        }`}
        style={{
          backgroundColor: bg,
          color: ink,
          fontWeight: isDisplay ? 'var(--heading-weight, 600)' : undefined,
        }}
      >
        <div className={`flex items-center ${isDisplay ? 'py-4 sm:py-5' : 'py-2.5'}`}>
          <div
            className="brand-marquee-track"
            data-paused={paused ? 'true' : 'false'}
            style={{ '--marquee-duration': `${durationSeconds}s` } as React.CSSProperties}
          >
            <div className="flex items-center shrink-0">
              {repeats.map((index) => renderMessage(`a-${index}`, index === 0))}
            </div>
            <div className="flex items-center shrink-0" aria-hidden="true">
              {repeats.map((index) => renderMessage(`b-${index}`, false))}
            </div>
          </div>
        </div>
        <div
          className="brand-marquee-controls pointer-events-none absolute inset-y-0 right-0 flex items-center pl-8 pr-2.5"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${bg} 42%, ${bg} 100%)`,
          }}
        >
          <button
            type="button"
            onClick={() => setPaused((prev) => !prev)}
            aria-pressed={paused}
            aria-label={paused ? 'Play scrolling announcement' : 'Pause scrolling announcement'}
            className={`brand-marquee-pause inline-flex items-center justify-center rounded-full border hover:bg-black/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-current transition-colors ${
              isDisplay ? 'w-9 h-9' : 'w-7 h-7'
            }`}
            style={{
              backgroundColor: bg,
              color: ink,
              borderColor: 'color-mix(in srgb, currentColor 35%, transparent)',
            }}
          >
            {paused ? (
              <svg className="w-3.5 h-3.5" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                <path d="M3 2.2v7.6L9.8 6 3 2.2z" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                <rect x="2.5" y="2" width="2.4" height="8" rx="0.6" />
                <rect x="7.1" y="2" width="2.4" height="8" rx="0.6" />
              </svg>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Studio announcement"
      className={`${seamlessBottom ? '' : 'border-b border-black/10'} ${
        isDisplay
          ? 'font-heading text-2xl sm:text-4xl tracking-tight'
          : 'text-xs sm:text-sm font-medium'
      }`}
      style={{
        backgroundColor: bg,
        color: ink,
        fontWeight: isDisplay ? 'var(--heading-weight, 600)' : undefined,
      }}
    >
      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center ${isDisplay ? 'py-4 sm:py-5' : 'py-2.5'}`}>
        {href ? (
          isExternal ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 hover:opacity-80 focus:outline-none focus-visible:underline"
            >
              <span>{text}</span>
              {linkLabel ? (
                <span className="underline underline-offset-4 decoration-current/60 font-semibold">
                  {linkLabel} &rarr;
                </span>
              ) : null}
            </a>
          ) : (
            <Link
              href={href}
              className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 hover:opacity-80 focus:outline-none focus-visible:underline"
            >
              <span>{text}</span>
              {linkLabel ? (
                <span className="underline underline-offset-4 decoration-current/60 font-semibold">
                  {linkLabel} &rarr;
                </span>
              ) : null}
            </Link>
          )
        ) : (
          <span>{text}</span>
        )}
      </div>
    </div>
  );
}

type SectionEdgeProps = {
  edge: SectionEdge;
  /** Fill color of the shape hanging down from above (e.g. header background or primary accent). */
  topColor: string;
  /** Background visible beneath the edge (e.g. page canvas). */
  bottomColor: string;
  /** Optional accent color for bold-rule edge. */
  ruleColor?: string;
  /** Flip vertically when used above the footer. */
  flip?: boolean;
};

/**
 * Decorative edges are tiled in CSS pixels (`patternUnits="userSpaceOnUse"`).
 * The SVG viewport height must match the tile height at every breakpoint; shrinking
 * the SVG without scaling the pattern clips the hanging curve.
 */
const SCALLOP_EDGE_TILE = {
  width: 64,
  height: 32,
  path: 'M0 0 H64 V4 A32 28 0 0 1 0 4 Z',
} as const;

const WAVE_EDGE_TILE = {
  width: 144,
  height: 28,
  path: 'M0 0 H144 V13 C108 28, 72 28, 36 13 C18 5.5, 9 5.5, 0 13 Z',
} as const;

function PatternedSectionEdge({
  patternId,
  tile,
  fill,
  bottomColor,
  flip,
}: {
  patternId: string;
  tile: { width: number; height: number; path: string };
  fill: string;
  bottomColor: string;
  flip: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden leading-none select-none ${flip ? 'rotate-180' : ''}`}
      style={{ backgroundColor: bottomColor, height: tile.height }}
    >
      <svg
        className="block w-full"
        width="100%"
        height={tile.height}
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={patternId}
            x="0"
            y="0"
            width={tile.width}
            height={tile.height}
            patternUnits="userSpaceOnUse"
          >
            <path d={tile.path} fill={fill} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

export function SectionEdgeDivider({
  edge,
  topColor,
  bottomColor,
  ruleColor,
  flip = false,
}: SectionEdgeProps) {
  const patternId = useId().replace(/:/g, '');

  if (edge === 'clean') return null;

  if (edge === 'bold-rule') {
    return (
      <div
        aria-hidden="true"
        className="w-full h-1.5"
        style={{ backgroundColor: ruleColor || topColor }}
      />
    );
  }

  if (edge === 'scallop') {
    return (
      <PatternedSectionEdge
        patternId={`scallop-${patternId}`}
        tile={SCALLOP_EDGE_TILE}
        fill={topColor}
        bottomColor={bottomColor}
        flip={flip}
      />
    );
  }

  return (
    <PatternedSectionEdge
      patternId={`wave-${patternId}`}
      tile={WAVE_EDGE_TILE}
      fill={topColor}
      bottomColor={bottomColor}
      flip={flip}
    />
  );
}
