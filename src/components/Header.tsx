'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { useCart } from '@/components/CartContext';
import { CartDrawer } from '@/components/CartDrawer';
import { VariantImg } from '@/components/OptimizedImage';
import type { CustomPageNavItem, SiteIdentityContent } from '@/lib/site-content-shared';
import { DEFAULT_SITE_IDENTITY, headerDisplayName, navItemIsActive, normalizeHexColor, visibleNavItems } from '@/lib/site-content-shared';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';
import { AnnouncementBar, resolveAnnouncementColors, SectionEdgeDivider } from '@/components/BrandChrome';

const SiteFeedbackModal = dynamic(() => import('@/components/SiteFeedbackModal'), { ssr: false });

type HeaderProps = {
  siteIdentity?: SiteIdentityContent;
  customPages?: CustomPageNavItem[];
  includeDraftNav?: boolean;
};

export function Header({
  siteIdentity = DEFAULT_SITE_IDENTITY,
  customPages = [],
  includeDraftNav = false,
}: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const siteName = headerDisplayName(siteIdentity);
  const fullSiteName = siteIdentity.siteName;
  const theme = siteIdentity.theme ?? DEFAULT_SITE_IDENTITY.theme;
  const announcement = siteIdentity.announcement ?? DEFAULT_SITE_IDENTITY.announcement;
  const isCentered = theme.headerLayout === 'centered';
  const isBalanced = theme.headerLayout === 'balanced';
  const isSticky = theme.stickyHeader !== false;
  const showTagline = theme.showHeaderTagline && Boolean(siteIdentity.tagline?.trim());
  const hasDecorativeEdge = theme.sectionEdge !== 'clean' && theme.sectionEdgePlacement !== 'footer';
  const hasBelowHeaderBanner = Boolean(
    announcement.enabled && announcement.placement === 'below-header' && announcement.text.trim(),
  );
  const belowHeaderBannerBg = hasBelowHeaderBanner
    ? resolveAnnouncementColors(announcement, theme).bg
    : undefined;
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { state, toggleCart } = useCart();

  const navigation = visibleNavItems(siteIdentity, customPages, { includeDrafts: includeDraftNav });
  const isAuthLoading = status === 'loading';

  const isActive = (href: string) => navItemIsActive(pathname, href);

  const handleSignOut = () => {
    signOut({ callbackUrl: '/' });
    setIsUserMenuOpen(false);
  };

  useEffect(() => {
    setIsUserMenuOpen(false);
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isUserMenuOpen) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isMenuOpen]);

  const userInitial = (
    session?.user?.name?.trim().charAt(0)
    || session?.user?.email?.trim().charAt(0)
    || 'U'
  ).toUpperCase();

  const isSurfaceHeader = theme.headerTone === 'surface';
  const headerActiveColor = normalizeHexColor(theme.headerActiveColor, '');
  const navActiveClass = headerActiveColor
    ? 'font-semibold'
    : isSurfaceHeader
      ? 'text-primary border-b-2 border-primary'
      : 'text-header-ink border-b-2 border-header-ink font-semibold';
  const navInactiveClass = 'text-header-ink/75 hover:text-header-ink hover:border-b-2 hover:border-header-ink/40';
  const iconButtonClass = 'tap-target rounded-lg text-header-ink/80 hover:text-header-ink hover:bg-header-ink/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-current';
  const showLogoWithName = Boolean(siteIdentity.logoImage) && siteIdentity.logoDisplay === 'logo-with-name';

  const brandBlock = (centered: boolean) => (
    <Link
      href="/"
      className={`inline-flex max-w-full min-w-0 ${centered ? 'flex-col items-center text-center' : 'flex-col items-start'}`}
    >
      {siteIdentity.logoImage && !showLogoWithName ? (
        <VariantImg
          src={siteIdentity.logoImage}
          alt={fullSiteName}
          variantSize="thumb"
          priority
          className={`${centered ? 'h-10 sm:h-12 object-center' : 'h-9 sm:h-11 object-left'} w-auto max-w-[min(16rem,64vw)] object-contain`}
        />
      ) : (
        <span className={`inline-flex max-w-full items-center gap-2 ${centered ? 'flex-col sm:flex-row' : 'flex-row'}`}>
          <span
            className={`truncate max-w-full font-heading font-bold text-header-ink ${
              centered ? 'text-2xl sm:text-3xl leading-tight' : 'text-lg sm:text-2xl'
            }`}
            title={fullSiteName}
          >
            {siteName}
          </span>
          {showLogoWithName && (
            <VariantImg
              src={siteIdentity.logoImage}
              alt=""
              variantSize="thumb"
              priority
              aria-hidden="true"
              className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 object-contain"
            />
          )}
        </span>
      )}
      {showTagline && (
        <span className={`text-xs sm:text-sm text-header-ink/75 truncate max-w-full ${centered ? 'mt-0.5' : ''}`}>
          {siteIdentity.tagline}
        </span>
      )}
    </Link>
  );

  const utilityActions = (
    <div className="flex flex-shrink-0 items-center gap-1 sm:gap-1.5">
      {session?.user?.isAdmin && (
        <Link
          href="/admin"
          className="hidden lg:inline-flex items-center rounded-full border border-header-ink/25 bg-header-ink/10 px-3 py-1 text-xs font-medium text-header-ink transition-colors hover:bg-header-ink/15 mr-1"
        >
          Studio
        </Link>
      )}

      {/* Account action (desktop): direct link to Sign in when signed out; menu when signed in */}
      <div className="hidden lg:block relative" ref={userMenuRef}>
        {session ? (
          <>
            <button
              type="button"
              disabled={isAuthLoading}
              onClick={() => setIsUserMenuOpen((open) => !open)}
              aria-label="Open user menu"
              aria-expanded={isUserMenuOpen}
              aria-haspopup="menu"
              data-testid="account-menu-button"
              className={`${iconButtonClass} disabled:opacity-40`}
            >
              <span className="h-7 w-7 rounded-full bg-primary flex items-center justify-center text-xs font-semibold text-primary-ink">
                {userInitial}
              </span>
            </button>

            {isUserMenuOpen && !isAuthLoading && (
              <div
                role="menu"
                aria-label="Account menu"
                className="origin-top-right absolute right-0 mt-2 w-52 rounded-lg shadow-lg bg-white text-gray-900 border border-gray-200 py-1.5 z-50"
              >
                <div className="px-4 py-2 border-b border-gray-100">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {session.user?.name || session.user?.email}
                  </p>
                  {session.user?.name && session.user?.email && (
                    <p className="text-xs text-gray-500 truncate mt-0.5">
                      {session.user.email}
                    </p>
                  )}
                </div>
                {session.user?.isAdmin ? (
                  <Link
                    href="/admin"
                    role="menuitem"
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                    onClick={() => setIsUserMenuOpen(false)}
                  >
                    Studio
                  </Link>
                ) : (
                  <Link
                    href="/account"
                    role="menuitem"
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                    onClick={() => setIsUserMenuOpen(false)}
                  >
                    My Account
                  </Link>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                >
                  {session.user?.isAdmin ? 'Report a site issue' : 'Report a problem'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                >
                  Sign out
                </button>
              </div>
            )}
          </>
        ) : isAuthLoading ? (
          <button
            type="button"
            disabled
            aria-label="Account"
            data-testid="account-menu-button"
            className="tap-target rounded-lg text-header-ink/70 transition-colors disabled:opacity-40"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.118a7.5 7.5 0 0115 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.5-1.632z"
              />
            </svg>
          </button>
        ) : (
          <Link
            href="/auth/signin"
            aria-label="Sign in"
            title="Sign in"
            data-testid="account-menu-button"
            className={iconButtonClass}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.118a7.5 7.5 0 0115 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.5-1.632z"
              />
            </svg>
          </Link>
        )}
      </div>

      {/* Cart Icon */}
      <button
        type="button"
        onClick={toggleCart}
        data-testid="cart-icon"
        className={`${iconButtonClass} relative`}
        aria-label="Open shopping cart"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l-1 7H6L5 9z" />
        </svg>
        {state.itemCount > 0 && (
          <span data-testid="cart-count" className="absolute -top-0.5 -right-0.5 bg-primary text-primary-ink text-[11px] font-bold rounded-full h-5 w-5 flex items-center justify-center">
            {state.itemCount}
          </span>
        )}
      </button>

      {/* Mobile menu button */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label={isMenuOpen ? 'Close main menu' : 'Open main menu'}
          data-testid="mobile-menu-toggle"
          className={iconButtonClass}
          aria-expanded={isMenuOpen}
        >
          <span className="sr-only">{isMenuOpen ? 'Close main menu' : 'Open main menu'}</span>
          {!isMenuOpen ? (
            <svg
              className="block h-6 w-6"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          ) : (
            <svg
              className="block h-6 w-6"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {announcement.enabled && announcement.placement === 'top' && (
        <AnnouncementBar announcement={announcement} theme={theme} />
      )}

      <header
        className={`relative group bg-header-bg text-header-ink ${isSticky ? 'sticky top-0 z-50' : 'z-40'} ${
          hasDecorativeEdge ? '' : 'border-b border-header-ink/15 shadow-sm'
        }`}
      >
        <CmsEditAnchor targetKey="identity:navigation" />
        <CmsEditAnchor targetKey="identity:branding" fixed />
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {isBalanced ? (
            <div className="grid grid-cols-[1fr_auto] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 min-h-16 py-3 min-w-0">
              <div className="hidden lg:flex items-center flex-wrap gap-x-3 xl:gap-x-5 gap-y-1 min-w-0">
                {navigation.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      data-nav-link="true"
                      style={active && headerActiveColor ? { color: headerActiveColor } : undefined}
                      className={`px-0.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        active ? navActiveClass : navInactiveClass
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
              <div className="flex justify-start lg:justify-center px-1 min-w-0">
                {brandBlock(true)}
              </div>
              <div className="flex justify-end">
                {utilityActions}
              </div>
            </div>
          ) : isCentered ? (
            <div className="py-3 sm:py-4">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 min-w-0">
                <div className="hidden lg:block" aria-hidden="true" />
                <div className="col-span-2 lg:col-span-1 flex justify-start lg:justify-center min-w-0">
                  {brandBlock(true)}
                </div>
                <div className="flex justify-end">
                  {utilityActions}
                </div>
              </div>
              <div className="hidden lg:flex items-center justify-center gap-7 pt-2.5 mt-2 border-t border-header-ink/15">
                {navigation.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      data-nav-link="true"
                      style={active && headerActiveColor ? { color: headerActiveColor } : undefined}
                      className={`px-1 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        active ? navActiveClass : navInactiveClass
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4 min-h-16 py-2 min-w-0">
              {/* Logo/Brand */}
              <div className="min-w-0 flex-1">
                {brandBlock(false)}
              </div>

              {/* Desktop Navigation */}
              <div className="hidden lg:block flex-shrink-0">
                <div className="flex items-center gap-6">
                  {navigation.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        data-nav-link="true"
                        style={active && headerActiveColor ? { color: headerActiveColor } : undefined}
                        className={`px-1 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                          active ? navActiveClass : navInactiveClass
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Right side utility actions */}
              {utilityActions}
            </div>
          )}

          {/* Mobile Navigation Menu */}
          {isMenuOpen && (
            <div className="lg:hidden" data-testid="mobile-menu">
              <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 border-t border-header-ink/15">
                {navigation.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`block tap-target-inline w-full text-left text-base font-medium transition-colors rounded-md ${
                      isActive(item.href)
                        ? 'text-header-ink bg-header-ink/10 font-semibold'
                        : 'text-header-ink/80 hover:text-header-ink hover:bg-header-ink/10'
                    }`}
                    onClick={() => setIsMenuOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}

                {/* Mobile Auth Section */}
                {!isAuthLoading && (
                  <div className="border-t border-header-ink/15 pt-2 mt-2 space-y-1">
                    {session ? (
                      <>
                        <div className="px-3 py-1.5 text-xs text-header-ink/70 truncate">
                          {session.user?.name || session.user?.email}
                        </div>
                        {session.user?.isAdmin ? (
                          <Link
                            href="/admin"
                            className="block rounded-md px-3 py-2 text-base font-medium text-header-ink/90 hover:text-header-ink hover:bg-header-ink/10"
                            onClick={() => setIsMenuOpen(false)}
                          >
                            Studio
                          </Link>
                        ) : (
                          <Link
                            href="/account"
                            className="block rounded-md px-3 py-2 text-base font-medium text-header-ink/90 hover:text-header-ink hover:bg-header-ink/10"
                            onClick={() => setIsMenuOpen(false)}
                          >
                            My Account
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            handleSignOut();
                            setIsMenuOpen(false);
                          }}
                          className="block w-full rounded-md text-left px-3 py-2 text-base font-medium text-header-ink/80 hover:text-header-ink hover:bg-header-ink/10"
                        >
                          Sign out
                        </button>
                      </>
                    ) : (
                      <Link
                        href="/auth/signin"
                        className="block rounded-md px-3 py-2 text-base font-medium text-header-ink/90 hover:text-header-ink hover:bg-header-ink/10"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        Sign in
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </nav>
      </header>

      {hasDecorativeEdge && (
        <SectionEdgeDivider
          edge={theme.sectionEdge}
          topColor={theme.sectionEdgeColor || 'var(--header-bg)'}
          bottomColor={belowHeaderBannerBg || 'var(--surface-page)'}
          ruleColor={theme.sectionEdgeColor || 'var(--color-accent)'}
        />
      )}

      {announcement.enabled && announcement.placement === 'below-header' && (
        <AnnouncementBar announcement={announcement} theme={theme} />
      )}

      {/* Cart Drawer */}
      <CartDrawer />
      {feedbackOpen && <SiteFeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />}
    </>
  );
}
