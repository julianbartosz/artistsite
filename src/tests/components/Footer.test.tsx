import { render, screen } from '@testing-library/react';
import { Footer } from '@/components/Footer';
import {
  DEFAULT_HOME_PAGE,
  DEFAULT_NAVIGATION,
  DEFAULT_SITE_IDENTITY,
  LEGAL_PAGES,
  buildSurfaceStyleVars,
  createCustomPageBlock,
  homeBlockOrderKey,
  instagramProfileHref,
  isMeaningfulSiteText,
  normalizeHomeSectionOrder,
  normalizeNavigation,
  resolveHomeSectionRenderPlan,
  safeExternalHref,
} from '@/lib/site-content-shared';
import { cmsEditHref } from '@/lib/cms-edit-map';
import { createCollectorFeedToken, verifyCollectorFeedToken } from '@/lib/collector-feed-token';

describe('Footer Component', () => {
  it('renders footer content correctly', () => {
    render(<Footer />);

    expect(screen.getByText(new RegExp(`© ${new Date().getFullYear()} ${DEFAULT_SITE_IDENTITY.copyrightName}`))).toBeInTheDocument();
    expect(screen.getByText(/All rights reserved\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Report a problem' })).toBeInTheDocument();
  });

  it('renders visual extra callout image, CTA, styled quick contact card, and hides middle columns when disabled', () => {
    render(
      <Footer
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          footer: {
            ...DEFAULT_SITE_IDENTITY.footer,
            showBrandBlock: false,
            showQuickLinks: false,
            showLegal: true,
            quickContact: {
              show: true,
              heading: "Let's chat!",
              buttonLabel: 'Send',
              cardColor: '#3d5a3e',
            },
            extraColumn: {
              show: true,
              heading: 'Join my Print Club!',
              bodyHtml: '<p>Monthly mail prints.</p>',
              image: 'https://example.com/club.jpg',
              imageShape: 'circle',
              ctaLabel: 'Join now',
              ctaHref: '/shop',
            },
          },
        }}
      />,
    );

    expect(screen.getByRole('heading', { name: "Let's chat!" })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Join my Print Club!' })).toHaveClass('rounded-full');
    expect(screen.getByRole('link', { name: 'Join now' })).toHaveAttribute('href', '/shop');
    expect(screen.queryByRole('heading', { name: 'Quick Links' })).not.toBeInTheDocument();
    // Legal links fold cleanly into the bottom bar when middle columns are hidden
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  });

  it('renders social media links', () => {
    render(<Footer />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toBeInTheDocument();
  });

  it('links to contact when no studio email is configured', () => {
    render(<Footer contactEmail="" />);
    const socialContact = screen.getAllByRole('link', { name: 'Contact' }).find((link) => link.getAttribute('href') === '/contact' && link.querySelector('svg'));
    expect(socialContact).toBeTruthy();
  });

  it('uses mailto when a studio email is configured', () => {
    render(<Footer contactEmail="studio@example.com" />);
    expect(screen.getByRole('link', { name: 'Email' })).toHaveAttribute('href', 'mailto:studio@example.com');
  });

  it('has correct styling classes', () => {
    render(<Footer />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveClass('bg-footer-bg', 'text-footer-ink');
  });

  it('uses artist-configured footer links and visibility', () => {
    render(
      <Footer
        siteIdentity={{
          ...DEFAULT_SITE_IDENTITY,
          navigation: DEFAULT_NAVIGATION.map((item) => {
            if (item.key === 'shop') return { ...item, visible: true, showInFooter: true, label: 'Store' };
            if (item.key === 'blog') return { ...item, visible: true, showInFooter: false };
            return { ...item, showInFooter: false };
          }),
        }}
      />
    );

    expect(screen.getByRole('link', { name: 'Store' })).toHaveAttribute('href', '/shop');
    expect(screen.queryByRole('link', { name: 'Updates' })).not.toBeInTheDocument();
  });

  it('migrates legacy Blog nav label to Updates', () => {
    const navigation = normalizeNavigation(
      DEFAULT_NAVIGATION.map((item) => item.key === 'blog' ? { ...item, label: 'Blog' } : item),
    );
    const blogItem = navigation.find((item) => item.key === 'blog');
    expect(blogItem?.label).toBe('Updates');
    expect(blogItem?.href).toBe('/updates');
  });

  it('renders only safe external social links with noopener noreferrer', () => {
    render(
      <Footer
        socialUrls={{
          instagram: 'https://instagram.com/studio',
          facebook: 'javascript:alert(1)',
          twitter: 'https://x.com/studio',
          pinterest: 'data:text/html,evil',
        }}
      />
    );

    const instagram = screen.getByRole('link', { name: 'Instagram' });
    expect(instagram).toHaveAttribute('href', 'https://instagram.com/studio');
    expect(instagram).toHaveAttribute('target', '_blank');
    expect(instagram).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('link', { name: 'Facebook' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Pinterest' })).not.toBeInTheDocument();
  });

  it('validates short CMS values and external URLs safely', () => {
    expect(isMeaningfulSiteText('2')).toBe(true);
    expect(isMeaningfulSiteText('4')).toBe(true);
    expect(isMeaningfulSiteText('ME')).toBe(true);
    expect(isMeaningfulSiteText('Untitled')).toBe(false);
    expect(isMeaningfulSiteText('placeholder')).toBe(false);
    expect(isMeaningfulSiteText('   ')).toBe(false);

    expect(safeExternalHref('https://example.com/art')).toBe('https://example.com/art');
    expect(safeExternalHref('javascript:alert(1)')).toBeNull();
    expect(instagramProfileHref('@michalelenaart')).toBe('https://www.instagram.com/michalelenaart/');
    expect(instagramProfileHref('https://www.instagram.com/michalelenaart/')).toBe('https://www.instagram.com/michalelenaart/');
    expect(instagramProfileHref('javascript:alert(1)')).toBeNull();
  });

  it('places Quick Links and Legal side-by-side on mobile to keep the footer compact', () => {
    render(<Footer />);

    const quickLinksHeading = screen.getByRole('heading', { name: 'Quick Links' });
    const legalHeading = screen.getByRole('heading', { name: 'Legal' });
    const linkGrid = quickLinksHeading.parentElement?.parentElement;
    expect(linkGrid).toBe(legalHeading.parentElement?.parentElement);
    expect(linkGrid).toHaveClass('grid', 'grid-cols-2');
  });

  it.each(['columns', 'centered'] as const)(
    'renders all legal links including Shipping, Returns & Refunds in %s footer layout',
    (footerLayout) => {
      render(
        <Footer
          siteIdentity={{
            ...DEFAULT_SITE_IDENTITY,
            theme: { ...DEFAULT_SITE_IDENTITY.theme, footerLayout },
          }}
        />,
      );

      for (const page of LEGAL_PAGES) {
        expect(screen.getByRole('link', { name: page.title })).toHaveAttribute('href', page.href);
      }
      expect(screen.getByRole('link', { name: 'Shipping, Returns & Refunds' })).toHaveAttribute('href', '/shipping-returns');
    },
  );

  it('creates and verifies collector feed tokens', async () => {
    const previous = process.env.NEXTAUTH_SECRET;
    process.env.NEXTAUTH_SECRET = 'test-feed-secret';
    try {
      const token = await createCollectorFeedToken('user-123');
      const userId = await verifyCollectorFeedToken(token);
      expect(userId).toBe('user-123');
      expect(await verifyCollectorFeedToken('invalid.token')).toBeNull();
      expect(await verifyCollectorFeedToken(await createCollectorFeedToken('user-123', Date.now() - 1000))).toBeNull();
    } finally {
      if (previous === undefined) delete process.env.NEXTAUTH_SECRET;
      else process.env.NEXTAUTH_SECRET = previous;
    }
  });

  it('fails closed when collector feed secret is missing', async () => {
    const previousAuth = process.env.NEXTAUTH_SECRET;
    const previousAlt = process.env.AUTH_SECRET;
    delete process.env.NEXTAUTH_SECRET;
    delete process.env.AUTH_SECRET;
    try {
      await expect(createCollectorFeedToken('user-123')).rejects.toThrow(/NEXTAUTH_SECRET|AUTH_SECRET/);
      expect(await verifyCollectorFeedToken('anything.here')).toBeNull();
    } finally {
      if (previousAuth === undefined) delete process.env.NEXTAUTH_SECRET;
      else process.env.NEXTAUTH_SECRET = previousAuth;
      if (previousAlt === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = previousAlt;
    }
  });

  it('interleaves custom homepage blocks cleanly and starts blocks without template filler copy', () => {
    const marquee = createCustomPageBlock('embed');
    const split = createCustomPageBlock('split');
    expect(split.type).toBe('split');
    if (split.type === 'split') {
      expect(split.heading).toBe('');
      expect(split.bodyHtml).toBe('');
    }

    const order = normalizeHomeSectionOrder(
      ['hero', homeBlockOrderKey(marquee.id), 'featured', homeBlockOrderKey('removed-id')],
      [marquee.id, split.id],
    );
    expect(order[0]).toBe('hero');
    expect(order[1]).toBe(homeBlockOrderKey(marquee.id));
    expect(order).not.toContain(homeBlockOrderKey('removed-id'));
    expect(order).toContain(homeBlockOrderKey(split.id));

    const plan = resolveHomeSectionRenderPlan({
      ...DEFAULT_HOME_PAGE,
      blocks: [marquee, split],
      sectionOrder: [homeBlockOrderKey(marquee.id), 'hero', homeBlockOrderKey(split.id)],
    });
    expect(plan.beforeHero).toEqual([homeBlockOrderKey(marquee.id)]);
    expect(plan.afterHero[0]).toBe(homeBlockOrderKey(split.id));

    const surface = buildSurfaceStyleVars('#ffb3c1', { textColor: '#1a2e1a', includePageSurface: true });
    expect(surface).toMatchObject({
      backgroundColor: '#ffb3c1',
      color: '#1a2e1a',
      '--surface-page': '#ffb3c1',
    });
    expect(cmsEditHref('portfolio:sketchbooks')).toBe('/admin?tab=portfolio&view=sketchbooks');
  });
});
