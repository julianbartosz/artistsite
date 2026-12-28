'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { VariantImg } from '@/components/OptimizedImage';
import type { CustomPageNavItem, SiteFooterContent, SiteIdentityContent } from '@/lib/site-content-shared';
import {
  buildSurfaceStyleVars,
  DEFAULT_SITE_IDENTITY,
  footerNavItems,
  LEGAL_PAGES,
  safeExternalHref,
  safeSiteHref,
} from '@/lib/site-content-shared';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';
import { AnnouncementBar, resolveAnnouncementColors, SectionEdgeDivider } from '@/components/BrandChrome';

const SiteFeedbackModal = dynamic(() => import('@/components/SiteFeedbackModal'), { ssr: false });

const DEFAULT_FOOTER = DEFAULT_SITE_IDENTITY.footer;

type FooterProps = {
  siteIdentity?: SiteIdentityContent;
  customPages?: CustomPageNavItem[];
  includeDraftNav?: boolean;
  footerContent?: SiteFooterContent;
  contactEmail?: string;
  studioLocation?: string;
  instagramHandle?: string;
  socialUrls?: {
    instagram: string;
    facebook: string;
    twitter: string;
    pinterest: string;
  };
};

export function QuickContactForm({
  heading,
  intro,
  buttonLabel,
  subject,
  variant = 'footer',
  cardColor,
}: {
  heading: string;
  intro?: string;
  buttonLabel: string;
  subject?: string;
  variant?: 'footer' | 'page';
  cardColor?: string;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus('error');
      setFeedback('Please fill in your name, email, and message.');
      return;
    }
    setStatus('sending');
    setFeedback('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject?.trim() || heading.trim() || 'Studio inquiry',
          message: message.trim(),
          inquiryType: 'general',
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(json?.error || 'Could not send your message right now.');
      }
      setStatus('sent');
      setFeedback('Message sent! Thanks for reaching out.');
      setName('');
      setEmail('');
      setMessage('');
    } catch (error) {
      setStatus('error');
      setFeedback(error instanceof Error ? error.message : 'Could not send your message right now.');
    }
  }

  const isFooter = variant === 'footer';
  const customCardVars = buildSurfaceStyleVars(cardColor);
  const containerClass = customCardVars
    ? 'rounded-card border border-current/15 p-5 sm:p-6 space-y-3 text-left shadow-sm'
    : isFooter
      ? 'rounded-card border border-footer-ink/15 bg-footer-ink/5 p-5 sm:p-6 space-y-3 text-left'
      : 'rounded-card border border-current/15 bg-current/[0.04] p-6 sm:p-8 space-y-4 text-left';
  const inputClass = isFooter
    ? 'w-full rounded-input border border-footer-ink/20 bg-white/95 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary'
    : 'w-full rounded-input border border-current/20 bg-white/95 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary';

  return (
    <form
      onSubmit={handleSubmit}
      className={containerClass}
      style={customCardVars as React.CSSProperties | undefined}
    >
      {heading.trim() && (
        <h4 className={`font-heading ${isFooter ? `text-xl sm:text-2xl ${customCardVars ? 'text-heading' : 'text-footer-ink'}` : 'text-2xl sm:text-3xl'}`}>
          {heading}
        </h4>
      )}
      {intro?.trim() && (
        <p className="text-sm sm:text-base opacity-80">{intro}</p>
      )}
      {status === 'sent' ? (
        <p className={`text-sm py-3 ${isFooter && !customCardVars ? 'text-footer-ink/90' : 'opacity-90'}`}>{feedback}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Name"
              aria-label="Your name"
              required
              className={inputClass}
            />
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              aria-label="Your email"
              required
              className={inputClass}
            />
          </div>
          <textarea
            rows={isFooter ? 3 : 4}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Message"
            aria-label="Your message"
            required
            className={inputClass}
          />
          {status === 'error' && feedback && (
            <p className={`text-xs ${isFooter && !customCardVars ? 'text-footer-ink/90' : 'opacity-90'}`}>{feedback}</p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={status === 'sending'}
              className="btn-primary px-5 py-2 text-sm disabled:opacity-60"
            >
              {status === 'sending' ? 'Sending…' : (buttonLabel.trim() || 'Send')}
            </button>
          </div>
        </>
      )}
    </form>
  );
}

export function Footer({
  siteIdentity = DEFAULT_SITE_IDENTITY,
  customPages = [],
  includeDraftNav = false,
  footerContent = siteIdentity.footer ?? DEFAULT_FOOTER,
  contactEmail = '',
  studioLocation = '',
  instagramHandle = '',
  socialUrls = { instagram: '', facebook: '', twitter: '', pinterest: '' },
}: FooterProps) {
  const currentYear = new Date().getFullYear();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const footerLinks = {
    main: footerNavItems(siteIdentity, customPages, { includeDrafts: includeDraftNav }),
    legal: LEGAL_PAGES.map((page) => ({ name: page.title, href: page.href })),
    social: [
      safeExternalHref(socialUrls.instagram) ? { name: 'Instagram', href: safeExternalHref(socialUrls.instagram)!, icon: 'instagram', external: true } : null,
      safeExternalHref(socialUrls.facebook) ? { name: 'Facebook', href: safeExternalHref(socialUrls.facebook)!, icon: 'facebook', external: true } : null,
      safeExternalHref(socialUrls.twitter) ? { name: 'X', href: safeExternalHref(socialUrls.twitter)!, icon: 'twitter', external: true } : null,
      safeExternalHref(socialUrls.pinterest) ? { name: 'Pinterest', href: safeExternalHref(socialUrls.pinterest)!, icon: 'pinterest', external: true } : null,
      contactEmail
        ? { name: 'Email', href: `mailto:${contactEmail}`, icon: 'email', external: false }
        : { name: 'Contact', href: '/contact', icon: 'email', external: false },
    ].filter(Boolean) as Array<{ name: string; href: string; icon: string; external: boolean }>,
  };

  const extraColumn = footerContent.extraColumn;
  const extraCtaHref = safeSiteHref(extraColumn.ctaHref);
  const extraCtaExternal = Boolean(extraCtaHref && /^https?:\/\//i.test(extraCtaHref));
  const extraImageShapeClass = extraColumn.imageShape === 'circle'
    ? 'rounded-full aspect-square w-24 h-24 sm:w-28 sm:h-28'
    : extraColumn.imageShape === 'square'
      ? 'rounded-none aspect-square w-24 h-24 sm:w-28 sm:h-28'
      : 'rounded-card aspect-[4/3] w-32 sm:w-36';
  const showExtraColumn = Boolean(
    extraColumn.show && (
      extraColumn.heading.trim()
      || extraColumn.bodyHtml.trim()
      || extraColumn.image?.trim()
      || (extraColumn.ctaLabel?.trim() && extraCtaHref)
    ),
  );
  const showQuickContact = Boolean(footerContent.quickContact?.show);
  const showBrandBlock = footerContent.showBrandBlock !== false;
  const showQuickLinks = footerContent.showQuickLinks !== false;
  const showExtraColumnInLinks = showExtraColumn && !showQuickContact;
  const showMiddleColumns = showBrandBlock || (showQuickLinks && footerLinks.main.length > 0) || showExtraColumnInLinks;
  const linkColumnCount = [
    showQuickLinks && footerLinks.main.length > 0,
    showMiddleColumns && footerContent.showLegal,
    showExtraColumnInLinks,
  ].filter(Boolean).length;
  const copyrightLabel = (siteIdentity.copyrightName || siteIdentity.siteName || 'Studio').trim();

  const renderExtraCallout = (centered = false) => (
    <div className={centered ? 'flex flex-col items-center text-center gap-3' : 'flex flex-col sm:flex-row items-start gap-4'}>
      {extraColumn.image?.trim() && (
        <VariantImg
          src={extraColumn.image}
          alt={extraColumn.heading.trim() || 'Featured callout'}
          variantSize="thumb"
          className={`${extraImageShapeClass} shrink-0 object-cover shadow-sm`}
        />
      )}
      <div className="min-w-0 flex-1 space-y-2">
        {extraColumn.heading.trim() && (
          <h4 className="font-heading text-lg sm:text-xl">{extraColumn.heading}</h4>
        )}
        {extraColumn.bodyHtml.trim() && (
          <div
            className={`prose prose-sm max-w-none text-footer-ink/85 [&_a]:text-footer-ink [&_strong]:text-footer-ink ${centered ? 'mx-auto' : ''}`}
            dangerouslySetInnerHTML={{ __html: extraColumn.bodyHtml }}
          />
        )}
        {extraColumn.ctaLabel?.trim() && extraCtaHref && (
          <div className="pt-1">
            {extraCtaExternal || extraCtaHref.startsWith('mailto:') ? (
              <a
                href={extraCtaHref}
                {...(extraCtaExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="btn-primary px-5 py-2 text-sm inline-flex"
              >
                {extraColumn.ctaLabel}
              </a>
            ) : (
              <Link href={extraCtaHref} className="btn-primary px-5 py-2 text-sm inline-flex">
                {extraColumn.ctaLabel}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const SocialIcon = ({ icon }: { icon: string }) => {
    switch (icon) {
      case 'instagram':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="3.5" strokeWidth={2} />
            <circle cx="16.4" cy="7.6" r="0.9" fill="currentColor" stroke="none" />
          </svg>
        );
      case 'twitter':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
          </svg>
        );
      case 'facebook':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22 12.06C22 6.48 17.52 2 11.94 2S2 6.48 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.5-3.91 3.79-3.91 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.9h2.77l-.44 2.91h-2.33V22c4.78-.76 8.42-4.92 8.42-9.94z" />
          </svg>
        );
      case 'pinterest':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12.02 2C6.49 2 3 5.72 3 9.77c0 1.88 1.05 4.23 2.73 4.97.25.11.38.06.44-.18.04-.18.26-1.05.36-1.45.03-.13.02-.25-.09-.38-.55-.67-.99-1.91-.99-3.06 0-2.84 2.15-5.59 5.82-5.59 3.17 0 5.39 2.16 5.39 5.25 0 3.49-1.76 5.91-4.05 5.91-1.26 0-2.2-1.04-1.9-2.32.36-1.52 1.06-3.16 1.06-4.25 0-.98-.53-1.8-1.62-1.8-1.28 0-2.31 1.33-2.31 3.11 0 1.13.38 1.9.38 1.9s-1.27 5.39-1.5 6.39c-.26 1.12-.16 2.69-.05 3.72.03.31.41.42.58.16.27-.38 1.16-1.7 1.45-2.78.1-.39.56-2.14.56-2.14.3.57 1.17 1.05 2.1 1.05 2.76 0 4.75-2.54 4.75-5.7 0-3.03-2.47-5.3-5.64-5.3z" />
          </svg>
        );
      case 'email':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        );
      default:
        return null;
    }
  };

  const linkGridClass = linkColumnCount >= 3
    ? 'grid grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-6'
    : linkColumnCount === 2
      ? 'grid grid-cols-2 gap-x-6 gap-y-6'
      : 'grid grid-cols-1 gap-y-6';

  const theme = siteIdentity.theme ?? DEFAULT_SITE_IDENTITY.theme;
  const announcement = siteIdentity.announcement ?? DEFAULT_SITE_IDENTITY.announcement;
  const footerBanner = siteIdentity.footerBanner ?? DEFAULT_SITE_IDENTITY.footerBanner;
  const isCenteredFooter = theme.footerLayout === 'centered';
  const activeAboveFooterBanner =
    footerBanner?.enabled && footerBanner.text.trim()
      ? footerBanner
      : announcement.enabled && announcement.placement === 'above-footer' && announcement.text.trim()
        ? announcement
        : null;
  const aboveFooterBannerBg = activeAboveFooterBanner
    ? resolveAnnouncementColors(activeAboveFooterBanner, theme).bg
    : undefined;
  const showFooterEdge = theme.sectionEdge !== 'clean' && theme.sectionEdgePlacement !== 'header';
  const showContactDetails = Boolean(
    footerContent.showContactDetails && (contactEmail || instagramHandle || studioLocation),
  );
  const normalizedInstagramHandle = instagramHandle
    ? (instagramHandle.startsWith('@') ? instagramHandle : `@${instagramHandle}`)
    : '';
  const instagramHref = safeExternalHref(socialUrls.instagram);

  return (
    <>
      {activeAboveFooterBanner && (
        <AnnouncementBar announcement={activeAboveFooterBanner} theme={theme} seamlessBottom />
      )}
      {showFooterEdge && (
        <SectionEdgeDivider
          edge={theme.sectionEdge}
          topColor={theme.sectionEdgeColor || 'var(--footer-bg)'}
          bottomColor={aboveFooterBannerBg || 'var(--surface-page)'}
          ruleColor={theme.sectionEdgeColor || 'var(--color-accent)'}
          flip
        />
      )}
      <footer className="relative group bg-footer-bg text-footer-ink border-t border-footer-ink/10" role="contentinfo">
        <CmsEditAnchor targetKey="identity:footer" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          {showQuickContact && (
            <div className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-start ${showMiddleColumns || isCenteredFooter ? 'mb-10 pb-8 border-b border-footer-ink/15' : ''}`}>
              <div className={showContactDetails || showExtraColumn ? 'lg:col-span-7' : 'lg:col-span-8 lg:col-start-3'}>
                <QuickContactForm
                  heading={footerContent.quickContact?.heading || "Let's chat!"}
                  buttonLabel={footerContent.quickContact?.buttonLabel || 'Send'}
                  cardColor={footerContent.quickContact?.cardColor}
                  variant="footer"
                />
              </div>
              {(showContactDetails || showExtraColumn) && (
                <div className="lg:col-span-5 space-y-5">
                  {showContactDetails && (
                    <div className="space-y-1.5 text-sm sm:text-base text-footer-ink/90">
                      {contactEmail && (
                        <p>
                          <a href={`mailto:${contactEmail}`} className="hover:underline underline-offset-4">
                            {contactEmail}
                          </a>
                        </p>
                      )}
                      {normalizedInstagramHandle && (
                        <p>
                          {instagramHref ? (
                            <a
                              href={instagramHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline underline-offset-4"
                            >
                              {normalizedInstagramHandle} on Instagram
                            </a>
                          ) : (
                            <span>{normalizedInstagramHandle} on Instagram</span>
                          )}
                        </p>
                      )}
                      {studioLocation && <p className="text-footer-ink/80">{studioLocation}</p>}
                    </div>
                  )}
                  {showExtraColumn && renderExtraCallout(false)}
                </div>
              )}
            </div>
          )}
          {isCenteredFooter ? (
            <div className="flex flex-col items-center text-center space-y-6">
              {showBrandBlock && (
                <div className="max-w-xl">
                  <h3 className="font-heading text-2xl sm:text-3xl mb-2">{siteIdentity.siteName}</h3>
                  {siteIdentity.tagline && (
                    <p className="text-footer-ink/80 text-sm sm:text-base leading-relaxed">
                      {siteIdentity.tagline}
                    </p>
                  )}
                </div>
              )}

              {!showQuickContact && showContactDetails && (
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-sm text-footer-ink/85">
                  {contactEmail && (
                    <a href={`mailto:${contactEmail}`} className="hover:underline underline-offset-4">
                      {contactEmail}
                    </a>
                  )}
                  {normalizedInstagramHandle && (
                    instagramHref ? (
                      <a href={instagramHref} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-4">
                        {normalizedInstagramHandle}
                      </a>
                    ) : (
                      <span>{normalizedInstagramHandle}</span>
                    )
                  )}
                  {studioLocation && <span>{studioLocation}</span>}
                </div>
              )}

              {showQuickLinks && footerLinks.main.length > 0 && (
                <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                  {footerLinks.main.map((item) => (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        className="text-sm sm:text-base font-medium text-footer-ink/85 hover:text-footer-ink transition-colors"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              {showBrandBlock && (
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {footerLinks.social.map((item) => (
                    <a
                      key={item.name}
                      href={item.href}
                      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="tap-target rounded-md text-footer-ink/80 hover:text-footer-ink transition-colors"
                      aria-label={item.name}
                    >
                      <SocialIcon icon={item.icon} />
                    </a>
                  ))}
                </div>
              )}

              {!showQuickContact && showExtraColumn && (
                <div className="max-w-lg pt-2 border-t border-footer-ink/15 w-full">
                  {renderExtraCallout(true)}
                </div>
              )}

              <div className="border-t border-footer-ink/15 pt-5 w-full flex flex-col items-center gap-2 text-xs sm:text-sm text-footer-ink/75">
                {siteIdentity.footerTagline && (
                  <p className="max-w-md leading-relaxed">{siteIdentity.footerTagline}</p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                  <p>{`© ${currentYear} ${copyrightLabel}. All rights reserved.`}</p>
                  {footerContent.showLegal && footerLinks.legal.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      className="hover:text-footer-ink transition-colors"
                    >
                      {item.name}
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFeedbackOpen(true)}
                    className="underline decoration-footer-ink/35 underline-offset-4 hover:text-footer-ink hover:decoration-footer-ink transition-colors"
                  >
                    Report a problem
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {showMiddleColumns && (
                <div className="space-y-6 md:space-y-0 md:grid md:grid-cols-12 md:gap-8">
                  {showBrandBlock && (
                    <div className={linkColumnCount > 0 ? 'md:col-span-5' : 'md:col-span-12'}>
                      <h3 className="font-heading text-xl sm:text-2xl mb-2 sm:mb-4">{siteIdentity.siteName}</h3>
                      {siteIdentity.tagline && (
                        <p className="text-footer-ink/80 mb-4 sm:mb-6 text-sm sm:text-base leading-relaxed">
                          {siteIdentity.tagline}
                        </p>
                      )}
                      {!showQuickContact && showContactDetails && (
                        <div className="space-y-1 text-sm text-footer-ink/85 mb-4">
                          {contactEmail && (
                            <p>
                              <a href={`mailto:${contactEmail}`} className="hover:underline underline-offset-4">
                                {contactEmail}
                              </a>
                            </p>
                          )}
                          {normalizedInstagramHandle && (
                            <p>
                              {instagramHref ? (
                                <a href={instagramHref} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-4">
                                  {normalizedInstagramHandle} on Instagram
                                </a>
                              ) : (
                                <span>{normalizedInstagramHandle} on Instagram</span>
                              )}
                            </p>
                          )}
                          {studioLocation && <p className="text-footer-ink/75">{studioLocation}</p>}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1 -ml-3">
                        {footerLinks.social.map((item) => (
                          <a
                            key={item.name}
                            href={item.href}
                            {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                            className="tap-target rounded-md text-footer-ink/80 hover:text-footer-ink transition-colors"
                            aria-label={item.name}
                          >
                            <SocialIcon icon={item.icon} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {linkColumnCount > 0 && (
                    <div className={`${showBrandBlock ? 'md:col-span-7' : 'md:col-span-12'} ${linkGridClass}`}>
                      {showQuickLinks && footerLinks.main.length > 0 && (
                        <div className="min-w-0">
                          {footerContent.quickLinksHeading.trim() && (
                            <h4 className="text-base sm:text-lg font-semibold mb-1.5 sm:mb-3">{footerContent.quickLinksHeading}</h4>
                          )}
                          <ul className="space-y-0.5 -ml-3">
                            {footerLinks.main.map((item) => (
                              <li key={item.key}>
                                <Link
                                  href={item.href}
                                  className="tap-target-inline text-sm sm:text-base text-footer-ink/80 hover:text-footer-ink transition-colors rounded-md"
                                >
                                  {item.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {footerContent.showLegal && (
                        <div className="min-w-0">
                          {footerContent.legalHeading.trim() && (
                            <h4 className="text-base sm:text-lg font-semibold mb-1.5 sm:mb-3">{footerContent.legalHeading}</h4>
                          )}
                          <ul className="space-y-0.5 -ml-3">
                            {footerLinks.legal.map((item) => (
                              <li key={item.name}>
                                <Link
                                  href={item.href}
                                  className="tap-target-inline text-sm sm:text-base text-footer-ink/80 hover:text-footer-ink transition-colors rounded-md"
                                >
                                  {item.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {showExtraColumnInLinks && (
                        <div className={`min-w-0 ${linkColumnCount >= 3 ? 'col-span-2 lg:col-span-1' : ''}`}>
                          {renderExtraCallout(false)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="border-t border-footer-ink/15 mt-6 pt-5 md:mt-8 md:pt-6 flex flex-row flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-footer-ink/75">
                  <p>{`© ${currentYear} ${copyrightLabel}. All rights reserved.`}</p>
                  {!showMiddleColumns && footerContent.showLegal && footerLinks.legal.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      className="hover:text-footer-ink transition-colors"
                    >
                      {item.name}
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFeedbackOpen(true)}
                    className="underline decoration-footer-ink/35 underline-offset-4 hover:text-footer-ink hover:decoration-footer-ink transition-colors"
                  >
                    Report a problem
                  </button>
                </div>
                {siteIdentity.footerTagline.trim() && (
                  <p className="text-footer-ink/75 text-sm max-w-md text-left sm:text-right leading-relaxed">
                    {siteIdentity.footerTagline}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </footer>
      {feedbackOpen && <SiteFeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />}
    </>
  );
}
